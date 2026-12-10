-- =====================================================================
--  SUSHI HÖUZE · SALÃO NO SUPABASE (antes era Firebase)
--  Tudo com prefixo hz_. Não mexe em nenhuma outra tabela do projeto,
--  só cria gatilhos que conversam com as tabelas pd_ do delivery.
--
--  Como o código do salão foi feito para o Firebase (uma "árvore" de dados),
--  a tabela hz_no guarda cada galho de 2 níveis como uma linha:
--    loja = 'sushihouse', caminho = 'pedidos/abc123', valor = { ...o pedido... }
--  O navegador só LÊ hz_no. Toda escrita passa por hz_gravar(), que confere as regras.
-- =====================================================================

create table if not exists hz_no (
  loja text not null,
  caminho text not null,
  colecao text generated always as (split_part(caminho, '/', 1)) stored,
  valor jsonb not null,
  atualizado bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint,
  primary key (loja, caminho)
);
create index if not exists hz_no_colecao on hz_no (loja, colecao);
alter table hz_no enable row level security;
alter table hz_no replica identity full;
drop policy if exists hz_no_ler on hz_no;
-- todos leem a operação do salão (como era no Firebase), menos os cartões fidelidade
create policy hz_no_ler on hz_no for select to anon, authenticated using (colecao <> 'cartoes');

-- PIN de cada pessoa da equipe: ninguém lê, só as funções conferem
create table if not exists hz_segredo (
  loja text not null, uid text not null, pin text, papel text not null, t bigint,
  primary key (loja, uid)
);
alter table hz_segredo enable row level security;

-- aparelhos que ligaram as notificações (endereço do push): ninguém lê, só o servidor
create table if not exists hz_aviso (
  loja text not null, id text not null, valor jsonb not null,
  primary key (loja, id)
);
alter table hz_aviso enable row level security;

-- ligação entre o item do cardápio do salão (ex.: c07) e o produto do delivery
create table if not exists hz_vinculo (
  item text primary key,
  produto_id uuid not null unique references pd_produtos(id) on delete cascade
);
alter table hz_vinculo enable row level security;

-- lojas que podem usar o salão (a de teste serve para os testes automáticos)
create table if not exists hz_loja (
  loja text primary key,
  loja_delivery uuid references pd_lojas(id) on delete set null
);
alter table hz_loja add column if not exists mesas int not null default 12;
alter table hz_loja add column if not exists site text;
alter table hz_loja enable row level security;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'hz_no') then
    alter publication supabase_realtime add table hz_no;
  end if;
end $$;

create extension if not exists pg_net;

-- ---------- utilidades ----------
-- grava val dentro de obj no caminho path, criando os níveis que faltarem
create or replace function hz_jset(obj jsonb, path text[], val jsonb) returns jsonb
language plpgsql immutable as $$
declare filho jsonb;
begin
  obj := case when jsonb_typeof(obj) = 'object' then obj else '{}'::jsonb end;
  if cardinality(path) = 1 then
    if val is null or val = 'null'::jsonb then return obj - path[1]; end if;
    return obj || jsonb_build_object(path[1], val);
  end if;
  filho := hz_jset(obj -> path[1], path[2:], val);
  if filho = '{}'::jsonb then return obj - path[1]; end if;
  return obj || jsonb_build_object(path[1], filho);
end $$;

-- ---------- escrita geral do salão ----------
-- p_ops = [{ "c": "pedidos/abc", "v": {...} | null }, ...]  (null = apagar)
-- c com 1 nível troca a coleção inteira; com 2 níveis troca a linha; com mais, só aquele pedaço
create or replace function hz_gravar(p_loja text, p_ops jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  op jsonb; c text; v jsonb; segs text[]; linha text; atual jsonb; k text; x jsonb;
  pode text[] := array['pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','cartoes'];
begin
  if not exists (select 1 from hz_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 400 then raise exception 'pedido inválido'; end if;
  for op in select * from jsonb_array_elements(p_ops) loop
    c := op ->> 'c'; v := op -> 'v';
    if v = 'null'::jsonb then v := null; end if;
    if c is null or c !~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_ -]+)*$' then raise exception 'caminho inválido: %', c; end if;
    if v is not null and length(v::text) > 20000 then raise exception 'valor grande demais'; end if;
    segs := string_to_array(c, '/');
    if not segs[1] = any(pode) then raise exception 'sem permissão: %', segs[1]; end if;

    if cardinality(segs) = 1 then
      delete from hz_no where loja = p_loja and colecao = segs[1];
      if jsonb_typeof(v) = 'object' then
        for k, x in select * from jsonb_each(v) loop
          insert into hz_no (loja, caminho, valor) values (p_loja, segs[1] || '/' || k, x);
        end loop;
      end if;
    elsif cardinality(segs) = 2 then
      if v is null then
        delete from hz_no where loja = p_loja and caminho = c;
      else
        insert into hz_no (loja, caminho, valor) values (p_loja, c, v)
        on conflict (loja, caminho) do update set valor = excluded.valor,
          atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
      end if;
    else
      linha := segs[1] || '/' || segs[2];
      select valor into atual from hz_no where loja = p_loja and caminho = linha for update;
      atual := hz_jset(coalesce(atual, '{}'::jsonb), segs[3:], v);
      if atual = '{}'::jsonb then
        delete from hz_no where loja = p_loja and caminho = linha;
      else
        insert into hz_no (loja, caminho, valor) values (p_loja, linha, atual)
        on conflict (loja, caminho) do update set valor = excluded.valor,
          atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
      end if;
    end if;
  end loop;
end $$;

-- cartão fidelidade: só lê quem sabe a chave do cartão (não dá para listar todos)
create or replace function hz_ler_cartao(p_loja text, p_k text) returns jsonb
language sql security definer set search_path = public stable as $$
  select valor from hz_no where loja = p_loja and caminho = 'cartoes/' || p_k;
$$;

-- ---------- equipe ----------
create or replace function hz_conferir_pin(p_loja text, p_uid text, p_papel text, p_pin text) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from hz_segredo where loja = p_loja and uid = p_uid and papel = p_papel and pin is not null and pin = p_pin);
$$;

-- salvar ou tirar pessoa: só com o PIN do dono como "prova"
create or replace function hz_salvar_pessoa(p_loja text, p_uid text, p_seg jsonb, p_pub jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare pin_dono text;
begin
  if not exists (select 1 from hz_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then raise exception 'pessoa inválida'; end if;
  select pin into pin_dono from hz_segredo where loja = p_loja and uid = 'dono';
  if pin_dono is not null and coalesce(p_seg ->> 'prova', '') <> pin_dono then raise exception 'PIN do dono errado'; end if;
  if (p_seg ->> 'papel') not in ('dono','gerente','garcom','cozinha','fora') then raise exception 'cargo inválido'; end if;
  if p_seg ? 'pin' and (p_seg ->> 'pin') !~ '^[0-9]{4}$' then raise exception 'PIN precisa ter 4 números'; end if;
  insert into hz_segredo (loja, uid, pin, papel, t)
  values (p_loja, p_uid, p_seg ->> 'pin', p_seg ->> 'papel', (p_seg ->> 't')::bigint)
  on conflict (loja, uid) do update set
    pin = case when p_seg ->> 'papel' = 'fora' then null else coalesce(excluded.pin, hz_segredo.pin) end,
    papel = excluded.papel, t = excluded.t;
  if p_pub is null or p_pub = 'null'::jsonb then
    delete from hz_no where loja = p_loja and caminho = 'equipe/' || p_uid;
  else
    insert into hz_no (loja, caminho, valor) values (p_loja, 'equipe/' || p_uid, p_pub)
    on conflict (loja, caminho) do update set valor = excluded.valor,
      atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
  end if;
end $$;

-- ---------- notificações ----------
create or replace function hz_aviso_gravar(p_loja text, p_id text, p_valor jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from hz_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if p_id !~ '^[A-Za-z0-9_-]{4,80}$' or length(coalesce(p_valor::text, '')) > 4000 then raise exception 'aviso inválido'; end if;
  if p_valor is null or p_valor = 'null'::jsonb then delete from hz_aviso where loja = p_loja and id = p_id;
  else insert into hz_aviso values (p_loja, p_id, p_valor) on conflict (loja, id) do update set valor = excluded.valor; end if;
end $$;

grant select on public.hz_no to anon, authenticated;
grant all on public.hz_no, public.hz_segredo, public.hz_aviso, public.hz_vinculo, public.hz_loja to service_role;
grant execute on function hz_gravar(text, jsonb), hz_ler_cartao(text, text), hz_conferir_pin(text, text, text, text),
  hz_salvar_pessoa(text, text, jsonb, jsonb), hz_aviso_gravar(text, text, jsonb) to anon, authenticated;
revoke execute on function hz_jset(jsonb, text[], jsonb) from anon, authenticated;

-- =====================================================================
--  INTEGRAÇÃO COM O DELIVERY (Pede Direto), no mesmo banco
-- =====================================================================

-- status: cozinha do salão → acompanhamento do delivery
--   preparando → 'preparo' · entregue (passou para o motoboy) → 'saiu'
create or replace function hz_status_para_delivery() returns trigger
language plpgsql security definer set search_path = public as $$
declare novo text; atual text; ordem text[] := array['novo','preparo','saiu','entregue'];
begin
 begin
  if new.colecao <> 'pedidos' or new.valor ->> 'origem' is distinct from 'delivery' then return new; end if;
  if tg_op = 'UPDATE' and old.valor ->> 'status' is not distinct from new.valor ->> 'status' then return new; end if;
  novo := case new.valor ->> 'status' when 'preparando' then 'preparo' when 'pronto' then 'preparo' when 'entregue' then 'saiu' end;
  if novo is null then return new; end if;
  select status into atual from pd_pedidos where id = (new.valor ->> 'pdId')::uuid;
  if atual is null or atual = 'cancelado' then return new; end if;
  -- só anda para a frente
  if array_position(ordem, novo) > array_position(ordem, atual) then
    update pd_pedidos set status = novo, atualizado_em = now() where id = (new.valor ->> 'pdId')::uuid;
  end if;
 exception when others then raise warning 'hz_status_para_delivery: %', sqlerrm;
 end;
 return new;
end $$;
drop trigger if exists hz_status_para_delivery on hz_no;
create trigger hz_status_para_delivery after update on hz_no
  for each row execute function hz_status_para_delivery();

-- esgotado no salão → esgotado no delivery
create or replace function hz_esgotado_para_delivery() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  r := coalesce(new, old);
  if r.colecao <> 'esgotados' then return null; end if;
  update pd_produtos set esgotado = (tg_op <> 'DELETE')
  where id = (select produto_id from hz_vinculo where item = split_part(r.caminho, '/', 2))
    and loja_id = (select loja_delivery from hz_loja where loja = r.loja)
    and esgotado is distinct from (tg_op <> 'DELETE');
  return null;
end $$;
drop trigger if exists hz_esgotado_para_delivery on hz_no;
create trigger hz_esgotado_para_delivery after insert or delete on hz_no
  for each row execute function hz_esgotado_para_delivery();

-- esgotado marcado no painel do delivery → salão também (só muda se estiver diferente: sem vaivém)
create or replace function hz_esgotado_do_delivery() returns trigger
language plpgsql security definer set search_path = public as $$
declare hz text; it text; cam text;
begin
 begin
  select l.loja, v.item into hz, it from hz_loja l join hz_vinculo v on v.produto_id = new.id
   where l.loja_delivery = new.loja_id;
  if hz is null then return null; end if;
  cam := 'esgotados/' || it;
  if new.esgotado and not exists (select 1 from hz_no where loja = hz and caminho = cam) then
    insert into hz_no (loja, caminho, valor, atualizado) values (hz, cam, 'true'::jsonb, (extract(epoch from now()) * 1000)::bigint);
  elsif not new.esgotado then
    delete from hz_no where loja = hz and caminho = cam;
  end if;
 exception when others then null;
 end;
  return null;
end $$;
drop trigger if exists hz_esgotado_do_delivery on pd_produtos;
create trigger hz_esgotado_do_delivery after update of esgotado on pd_produtos
  for each row when (old.esgotado is distinct from new.esgotado) execute function hz_esgotado_do_delivery();

-- pedido do delivery → fila da cozinha do salão (e cancelado/saiu/entregue acompanham)
create or replace function hz_pedido_do_delivery() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  hz text; cam text; itens jsonb;
begin
 begin
  select loja into hz from hz_loja where loja_delivery = new.loja_id;
  if hz is null then return null; end if;
  cam := 'pedidos/d' || replace(new.id::text, '-', '');

  if tg_op = 'INSERT' then
    -- pedido antigo (histórico importado ou de demonstração) não vai para a cozinha nem avisa ninguém
    if new.criado_em < now() - interval '2 hours' then return null; end if;
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
             'id', coalesce(v.item, 'delivery'),
             'nome', i ->> 'nome',
             'preco', (i ->> 'preco_unit')::numeric,
             'qtd', (i ->> 'qtd')::int,
             'obs', nullif(concat_ws(' · ',
                      (select string_agg(e ->> 'g' || ': ' || (select string_agg(o, ', ') from jsonb_array_elements_text(e -> 'o') o), ' · ')
                         from jsonb_array_elements(coalesce(i -> 'escolhas', '[]'::jsonb)) e),
                      nullif(i ->> 'obs', '')), ''),
             'sug', case when (i ->> 'sug')::boolean then true end
           )) order by n), '[]'::jsonb)
      into itens
      from jsonb_array_elements(new.itens) with ordinality as t(i, n)
      left join hz_vinculo v on v.produto_id = (i ->> 'produto_id')::uuid;
    -- observação geral do pedido vai no primeiro item
    if new.observacao is not null and new.observacao <> '' and jsonb_array_length(itens) > 0 then
      itens := jsonb_set(itens, '{0,obs}', to_jsonb(concat_ws(' · ', itens -> 0 ->> 'obs', 'Pedido: ' || new.observacao)));
    end if;
    insert into hz_no (loja, caminho, valor) values (hz, cam, jsonb_build_object(
      'mesa', case when new.tipo = 'retirada' then 'Retirada ' else '🛵 ' end || new.numero,
      'itens', itens, 'status', 'novo',
      'criado', (extract(epoch from new.criado_em) * 1000)::bigint,
      'pago', true, 'origem', 'delivery', 'pdId', new.id, 'numero', new.numero,
      'total', new.total, 'pagamento', new.pagamento, 'bairro', new.bairro, 'tipo', new.tipo
    )) on conflict do nothing;
    -- avisa os celulares da cozinha (mesma função do salão)
    begin
      perform net.http_post(url := 'https://sushi-houze.vercel.app/api/avisar',
        body := jsonb_build_object('loja', hz, 'tipo', 'pedidos', 'id', split_part(cam, '/', 2)),
        headers := '{"Content-Type":"application/json"}'::jsonb);
    exception when others then null; -- sem pg_net, o pedido chega mesmo assim (só sem o push)
    end;
  elsif new.status is distinct from old.status then
    if new.status = 'cancelado' then
      delete from hz_no where loja = hz and caminho = cam;
    elsif new.status in ('saiu', 'entregue') then
      update hz_no set valor = valor || jsonb_build_object('status', 'entregue', 'tEntregue', (extract(epoch from now()) * 1000)::bigint),
        atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint
      where loja = hz and caminho = cam and valor ->> 'status' <> 'entregue';
    end if;
  end if;
 exception when others then raise warning 'hz_pedido_do_delivery: %', sqlerrm;
 end;
 return null;
end $$;
drop trigger if exists hz_pedido_do_delivery on pd_pedidos;
create trigger hz_pedido_do_delivery after insert or update of status on pd_pedidos
  for each row execute function hz_pedido_do_delivery();

-- ---------- entrada do dono no painel pelo PIN: tentativas erradas (trava chute) ----------
create table if not exists hz_tentativa (
  id bigserial primary key, loja text not null, ip text not null, em timestamptz not null default now()
);
create index if not exists hz_tentativa_busca on hz_tentativa (loja, em);
alter table hz_tentativa enable row level security;
grant all on public.hz_tentativa to service_role;
grant usage, select on sequence hz_tentativa_id_seq to service_role;
