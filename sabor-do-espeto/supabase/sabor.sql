-- =====================================================================
--  SABOR DO ESPETO · SALÃO NO SUPABASE
--  Mesmo banco do Sushi Höuze (hz.sql), com prefixo se_ e sem a parte de delivery.
--  Roda dentro do projeto da padaria SEM tocar em nada dela: só cria tabelas e funções se_*.
-- =====================================================================
-- =====================================================================
--  SUSHI HÖUZE · SALÃO NO SUPABASE (antes era Firebase)
--  Tudo com prefixo se_. Não mexe em nenhuma outra tabela do projeto,
--  (a parte de delivery do Sushi Höuze ficou de fora).
--
--  Como o código do salão foi feito para o Firebase (uma "árvore" de dados),
--  a tabela se_no guarda cada galho de 2 níveis como uma linha:
--    loja = 'sushihouse', caminho = 'pedidos/abc123', valor = { ...o pedido... }
--  O navegador só LÊ se_no. Toda escrita passa por se_gravar(), que confere as regras.
-- =====================================================================

create table if not exists se_no (
  loja text not null,
  caminho text not null,
  colecao text generated always as (split_part(caminho, '/', 1)) stored,
  valor jsonb not null,
  atualizado bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint,
  primary key (loja, caminho)
);
create index if not exists se_no_colecao on se_no (loja, colecao);
alter table se_no enable row level security;
alter table se_no replica identity full;
drop policy if exists se_no_ler on se_no;
-- todos leem a operação do salão (como era no Firebase), menos os cartões fidelidade
create policy se_no_ler on se_no for select to anon, authenticated using (colecao <> 'cartoes');

-- PIN de cada pessoa da equipe: ninguém lê, só as funções conferem
create table if not exists se_segredo (
  loja text not null, uid text not null, pin text, papel text not null, t bigint,
  primary key (loja, uid)
);
alter table se_segredo enable row level security;

-- aparelhos que ligaram as notificações (endereço do push): ninguém lê, só o servidor
create table if not exists se_aviso (
  loja text not null, id text not null, valor jsonb not null,
  primary key (loja, id)
);
alter table se_aviso enable row level security;

-- lojas que podem usar o salão (a de teste serve para os testes automáticos)
create table if not exists se_loja (
  loja text primary key
);
alter table se_loja add column if not exists mesas int not null default 12;
alter table se_loja add column if not exists site text;
alter table se_loja enable row level security;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'se_no') then
    alter publication supabase_realtime add table se_no;
  end if;
end $$;


-- ---------- utilidades ----------
-- grava val dentro de obj no caminho path, criando os níveis que faltarem
create or replace function se_jset(obj jsonb, path text[], val jsonb) returns jsonb
language plpgsql immutable as $$
declare filho jsonb;
begin
  obj := case when jsonb_typeof(obj) = 'object' then obj else '{}'::jsonb end;
  if cardinality(path) = 1 then
    if val is null or val = 'null'::jsonb then return obj - path[1]; end if;
    return obj || jsonb_build_object(path[1], val);
  end if;
  filho := se_jset(obj -> path[1], path[2:], val);
  if filho = '{}'::jsonb then return obj - path[1]; end if;
  return obj || jsonb_build_object(path[1], filho);
end $$;

-- ---------- escrita geral do salão ----------
-- p_ops = [{ "c": "pedidos/abc", "v": {...} | null }, ...]  (null = apagar)
-- c com 1 nível troca a coleção inteira; com 2 níveis troca a linha; com mais, só aquele pedaço
create or replace function se_gravar(p_loja text, p_ops jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  op jsonb; c text; v jsonb; segs text[]; linha text; atual jsonb; k text; x jsonb;
  pode text[] := array['pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','cartoes'];
begin
  if not exists (select 1 from se_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 400 then raise exception 'pedido inválido'; end if;
  for op in select * from jsonb_array_elements(p_ops) loop
    c := op ->> 'c'; v := op -> 'v';
    if v = 'null'::jsonb then v := null; end if;
    if c is null or c !~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_ -]+)*$' then raise exception 'caminho inválido: %', c; end if;
    if v is not null and length(v::text) > 20000 then raise exception 'valor grande demais'; end if;
    segs := string_to_array(c, '/');
    if not segs[1] = any(pode) then raise exception 'sem permissão: %', segs[1]; end if;

    if cardinality(segs) = 1 then
      delete from se_no where loja = p_loja and colecao = segs[1];
      if jsonb_typeof(v) = 'object' then
        for k, x in select * from jsonb_each(v) loop
          insert into se_no (loja, caminho, valor) values (p_loja, segs[1] || '/' || k, x);
        end loop;
      end if;
    elsif cardinality(segs) = 2 then
      if v is null then
        delete from se_no where loja = p_loja and caminho = c;
      else
        insert into se_no (loja, caminho, valor) values (p_loja, c, v)
        on conflict (loja, caminho) do update set valor = excluded.valor,
          atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
      end if;
    else
      linha := segs[1] || '/' || segs[2];
      select valor into atual from se_no where loja = p_loja and caminho = linha for update;
      atual := se_jset(coalesce(atual, '{}'::jsonb), segs[3:], v);
      if atual = '{}'::jsonb then
        delete from se_no where loja = p_loja and caminho = linha;
      else
        insert into se_no (loja, caminho, valor) values (p_loja, linha, atual)
        on conflict (loja, caminho) do update set valor = excluded.valor,
          atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
      end if;
    end if;
  end loop;
end $$;

-- cartão fidelidade: só lê quem sabe a chave do cartão (não dá para listar todos)
create or replace function se_ler_cartao(p_loja text, p_k text) returns jsonb
language sql security definer set search_path = public stable as $$
  select valor from se_no where loja = p_loja and caminho = 'cartoes/' || p_k;
$$;

-- ---------- equipe ----------
create or replace function se_conferir_pin(p_loja text, p_uid text, p_papel text, p_pin text) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from se_segredo where loja = p_loja and uid = p_uid and papel = p_papel and pin is not null and pin = p_pin);
$$;

-- salvar ou tirar pessoa: só com o PIN do dono como "prova"
create or replace function se_salvar_pessoa(p_loja text, p_uid text, p_seg jsonb, p_pub jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare pin_dono text;
begin
  if not exists (select 1 from se_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then raise exception 'pessoa inválida'; end if;
  select pin into pin_dono from se_segredo where loja = p_loja and uid = 'dono';
  if pin_dono is not null and coalesce(p_seg ->> 'prova', '') <> pin_dono then raise exception 'PIN do dono errado'; end if;
  if (p_seg ->> 'papel') not in ('dono','gerente','garcom','cozinha','fora') then raise exception 'cargo inválido'; end if;
  if p_seg ? 'pin' and (p_seg ->> 'pin') !~ '^[0-9]{4}$' then raise exception 'PIN precisa ter 4 números'; end if;
  insert into se_segredo (loja, uid, pin, papel, t)
  values (p_loja, p_uid, p_seg ->> 'pin', p_seg ->> 'papel', (p_seg ->> 't')::bigint)
  on conflict (loja, uid) do update set
    pin = case when p_seg ->> 'papel' = 'fora' then null else coalesce(excluded.pin, se_segredo.pin) end,
    papel = excluded.papel, t = excluded.t;
  if p_pub is null or p_pub = 'null'::jsonb then
    delete from se_no where loja = p_loja and caminho = 'equipe/' || p_uid;
  else
    insert into se_no (loja, caminho, valor) values (p_loja, 'equipe/' || p_uid, p_pub)
    on conflict (loja, caminho) do update set valor = excluded.valor,
      atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
  end if;
end $$;

-- ---------- notificações ----------
create or replace function se_aviso_gravar(p_loja text, p_id text, p_valor jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from se_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if p_id !~ '^[A-Za-z0-9_-]{4,80}$' or length(coalesce(p_valor::text, '')) > 4000 then raise exception 'aviso inválido'; end if;
  if p_valor is null or p_valor = 'null'::jsonb then delete from se_aviso where loja = p_loja and id = p_id;
  else insert into se_aviso values (p_loja, p_id, p_valor) on conflict (loja, id) do update set valor = excluded.valor; end if;
end $$;

grant select on public.se_no to anon, authenticated;
grant all on public.se_no, public.se_segredo, public.se_aviso, public.se_loja to service_role;
grant execute on function se_gravar(text, jsonb), se_ler_cartao(text, text), se_conferir_pin(text, text, text, text),
  se_salvar_pessoa(text, text, jsonb, jsonb), se_aviso_gravar(text, text, jsonb) to anon, authenticated;
revoke execute on function se_jset(jsonb, text[], jsonb) from anon, authenticated, public;


-- loja do Sabor do Espeto e PINs iniciais da equipe (o dono troca no painel, em Ajustes → Equipe)
insert into se_loja (loja, mesas) values ('saborespeto', 20) on conflict (loja) do nothing;
insert into se_segredo (loja, uid, pin, papel, t) values
  ('saborespeto', 'dono', '1234', 'dono', 1),
  ('saborespeto', 'g1', '1111', 'garcom', 1),
  ('saborespeto', 'c1', '2222', 'cozinha', 1)
on conflict (loja, uid) do nothing;
insert into se_no (loja, caminho, valor) values
  ('saborespeto', 'equipe/dono', '{"nome":"Dono","papel":"dono","t":1}'),
  ('saborespeto', 'equipe/g1', '{"nome":"Garçom","papel":"garcom","t":1}'),
  ('saborespeto', 'equipe/c1', '{"nome":"Cozinha","papel":"cozinha","t":1}')
on conflict (loja, caminho) do nothing;
