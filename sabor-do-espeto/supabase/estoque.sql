-- =====================================================================
--  SABOR DO ESPETO · ESTOQUE (23/12/2026)
--  Só cria coisas se_* . Não toca em nenhuma tabela, função ou dado da padaria.
--
--  * se_estoque: cada item do estoque (ex.: "Espeto de carne", "Coca-Cola lata"),
--    com o saldo, a partir de quanto avisa que está acabando e quais pratos do
--    cardápio gastam ele (ex.: {"e-carne": 1}).
--  * se_estoque_mov: tudo que entrou, saiu (venda), contagem e perda.
--  * A baixa é automática: quando um pedido entra em se_no, um gatilho desconta
--    do estoque. Funciona com o pedido feito na mesa, pelo garçom ou prêmio.
--  * O aviso de "acabando" fica guardado em se_no (estoque/baixo), fora da leitura
--    pública; as telas da equipe pegam por se_estoque_baixo. Nada de nome ou
--    celular de cliente vai para o estoque.
--  * Ler e mexer no estoque: só dono ou gerente com a sessão da equipe (token).
--    Nada do estoque é gravável ou legível direto pelo cliente: tabelas fechadas,
--    só as funções abaixo. O aviso de "acabando" só sai para quem tem sessão.
-- =====================================================================

create table if not exists se_estoque (
  loja text not null references se_loja(loja) on delete cascade,
  id text not null,
  nome text not null,
  unidade text not null default 'un',
  saldo numeric not null default 0,
  minimo numeric not null default 0,
  itens jsonb not null default '{}'::jsonb,     -- { idDoPrato: quanto gasta por unidade vendida }
  esgotar boolean not null default false,       -- tirar os pratos do cardápio quando zerar
  contado_em bigint,                            -- última contagem
  atualizado bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint,
  primary key (loja, id)
);
create table if not exists se_estoque_mov (
  id bigserial primary key,
  loja text not null references se_loja(loja) on delete cascade,
  item text not null,
  tipo text not null check (tipo in ('entrada', 'venda', 'devolucao', 'contagem', 'perda', 'inicio')),
  qtd numeric not null,          -- quanto mudou o saldo (+ entrou, - saiu)
  saldo numeric not null,        -- saldo depois
  ref text,                      -- pedido que gerou a venda
  obs text,
  quando bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint
);
create index if not exists se_estoque_mov_item on se_estoque_mov (loja, item, quando desc);
create index if not exists se_estoque_mov_quando on se_estoque_mov (loja, quando desc);
alter table se_estoque enable row level security;
alter table se_estoque_mov enable row level security;
revoke all on se_estoque, se_estoque_mov from anon, authenticated;
grant all on se_estoque, se_estoque_mov to service_role;

-- quem pode: dono ou gerente. Com a atualização de segurança, basta a sessão da equipe (token)
-- de dono ou gerente; o PIN só vale no modelo antigo (sem sessões). Escolhe sozinho conforme o banco.
create or replace function se_estoque_pode(p_loja text, p_pin text, p_token text) returns boolean
language plpgsql security definer set search_path = public volatile as $$
declare ok boolean;
begin
  if to_regclass('public.se_sessao') is not null and to_regprocedure('se_priv.sessao(text,text)') is not null then
    execute $q$ select exists (select 1 from se_priv.sessao($1, $2) s where s.papel in ('dono', 'gerente')) $q$
      into ok using p_loja, p_token;
    return coalesce(ok, false);
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then return false; end if;
  execute $q$ select exists (select 1 from public.se_segredo where loja = $1 and papel in ('dono', 'gerente') and pin is not null and pin = $2) $q$
    into ok using p_loja, p_pin;
  return coalesce(ok, false);
end $$;
revoke all on function se_estoque_pode(text, text, text) from public, anon, authenticated;

-- aviso de "acabando" (estoque/baixo em se_no) e pratos esgotados sozinhos
create or replace function se_estoque_avisar(p_loja text) returns void
language plpgsql security definer set search_path = public as $$
declare baixo jsonb; atual jsonb; r record; agora bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  select coalesce(jsonb_object_agg(id, jsonb_build_object('n', nome, 's', saldo, 'm', minimo, 'u', unidade)), '{}'::jsonb) into baixo
    from se_estoque where loja = p_loja and saldo <= minimo;
  select valor into atual from se_no where loja = p_loja and caminho = 'estoque/baixo';
  if atual is distinct from baixo then
    insert into se_no (loja, caminho, valor, atualizado) values (p_loja, 'estoque/baixo', baixo, agora)
      on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = excluded.atualizado;
  end if;
  -- pratos ligados a itens com "esgotar quando zerar": some do cardápio no zero e volta quando entra mercadoria
  for r in select distinct k.prato, bool_or(e.saldo <= 0) zerado
      from se_estoque e, jsonb_object_keys(e.itens) as k(prato)
      where e.loja = p_loja and e.esgotar group by k.prato loop
    if r.zerado and not exists (select 1 from se_no where loja = p_loja and caminho = 'esgotados/' || r.prato) then
      insert into se_no (loja, caminho, valor, atualizado) values (p_loja, 'esgotados/' || r.prato, 'true'::jsonb, agora)
        on conflict (loja, caminho) do nothing;
      insert into se_no (loja, caminho, valor, atualizado) values (p_loja, 'estoque/auto-' || r.prato, 'true'::jsonb, agora)
        on conflict (loja, caminho) do nothing;
    elsif not r.zerado and exists (select 1 from se_no where loja = p_loja and caminho = 'estoque/auto-' || r.prato) then
      delete from se_no where loja = p_loja and caminho in ('esgotados/' || r.prato, 'estoque/auto-' || r.prato);
    end if;
  end loop;
  -- prato que não está mais ligado a item com "esgotar quando zerar": volta ao cardápio
  with soltos as (
    delete from se_no n where n.loja = p_loja and n.caminho like 'estoque/auto-%'
      and not exists (select 1 from se_estoque e where e.loja = p_loja and e.esgotar and e.itens ? substr(n.caminho, 14))
    returning substr(n.caminho, 14) prato)
  delete from se_no where loja = p_loja and caminho in (select 'esgotados/' || prato from soltos);
end $$;
revoke all on function se_estoque_avisar(text) from public, anon, authenticated;

-- baixa automática: pedido novo desconta; pedido apagado antes de entregar devolve
create or replace function se_estoque_gatilho() returns trigger
language plpgsql security definer set search_path = public as $$
declare v jsonb; sinal int; tipo text; i jsonb; e record; q numeric; mexeu boolean := false; lj text; rf text;
begin
  if tg_op = 'INSERT' then v := new.valor; sinal := -1; tipo := 'venda'; lj := new.loja; rf := split_part(new.caminho, '/', 2);
  else
    v := old.valor; lj := old.loja; rf := split_part(old.caminho, '/', 2);
    if (v ->> 'pago') = 'true' or (v ->> 'status') = 'entregue' then return null; end if;
    sinal := 1; tipo := 'devolucao';
  end if;
  if jsonb_typeof(v -> 'itens') is distinct from 'array' or not exists (select 1 from se_estoque where loja = lj) then return null; end if;
  for i in select * from jsonb_array_elements(v -> 'itens') loop
    q := case when jsonb_typeof(i -> 'qtd') = 'number' then greatest(0, least((i ->> 'qtd')::numeric, 100)) else 1 end;
    if q = 0 or (i ->> 'id') is null then continue; end if;
    for e in select id, (itens ->> (i ->> 'id'))::numeric mult from se_estoque
        where loja = lj and itens ? (i ->> 'id') for update loop
      if e.mult is null or e.mult <= 0 then continue; end if;
      update se_estoque set saldo = saldo + sinal * q * e.mult, atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint
        where loja = lj and id = e.id;
      insert into se_estoque_mov (loja, item, tipo, qtd, saldo, ref)
        select lj, e.id, tipo, sinal * q * e.mult, saldo, rf from se_estoque where loja = lj and id = e.id;
      mexeu := true;
    end loop;
  end loop;
  if mexeu then perform se_estoque_avisar(lj); end if;
  return null;
end $$;
revoke all on function se_estoque_gatilho() from public, anon, authenticated;
create or replace trigger se_estoque_baixa_ins after insert on se_no
  for each row when (split_part(new.caminho, '/', 1) = 'pedidos') execute function se_estoque_gatilho();
create or replace trigger se_estoque_baixa_del after delete on se_no
  for each row when (split_part(old.caminho, '/', 1) = 'pedidos') execute function se_estoque_gatilho();

-- aviso de "acabando" para as telas da equipe (cozinha, garçom, dono): precisa de sessão da equipe.
-- Fica fora da leitura pública de se_no, então quem está de fora não vê o estoque.
create or replace function se_estoque_baixo(p_loja text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public stable as $$
declare ok boolean := true;
begin
  if to_regprocedure('se_priv.sessao(text,text)') is not null then
    execute $q$ select exists (select 1 from se_priv.sessao($1, $2)) $q$ into ok using p_loja, p_token;
  end if;
  if not ok then raise exception 'entre de novo'; end if;
  return coalesce((select valor from se_no where loja = p_loja and caminho = 'estoque/baixo'), '{}'::jsonb);
end $$;

-- ---------- funções do painel (dono ou gerente) ----------
create or replace function se_estoque_ler(p_loja text, p_pin text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare desde bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint - 35 * 86400000::bigint;
begin
  if not se_estoque_pode(p_loja, p_pin, p_token) then raise exception 'PIN errado'; end if;
  return jsonb_build_object(
    'itens', coalesce((select jsonb_agg(to_jsonb(e) - 'loja' order by e.nome) from se_estoque e where loja = p_loja), '[]'::jsonb),
    'movs', coalesce((select jsonb_agg(jsonb_build_object('i', m.item, 't', m.tipo, 'q', m.qtd, 's', m.saldo, 'o', m.obs, 'w', m.quando) order by m.quando desc)
      from (select * from se_estoque_mov where loja = p_loja and quando >= desde order by quando desc limit 3000) m), '[]'::jsonb));
end $$;

-- criar ou mudar um item: { id?, nome, unidade, minimo, itens, esgotar, saldo? (só na criação) }
create or replace function se_estoque_salvar(p_loja text, p_pin text, p_item jsonb, p_token text default null) returns text
language plpgsql security definer set search_path = public as $$
declare iid text := nullif(p_item ->> 'id', ''); nm text := left(btrim(coalesce(p_item ->> 'nome', '')), 60);
  un text := left(btrim(coalesce(p_item ->> 'unidade', 'un')), 12); mn numeric; its jsonb := '{}'::jsonb; k text; v jsonb; ini numeric;
begin
  if not se_estoque_pode(p_loja, p_pin, p_token) then raise exception 'PIN errado'; end if;
  if length(nm) < 2 then raise exception 'nome do item'; end if;
  mn := case when jsonb_typeof(p_item -> 'minimo') = 'number' then greatest(0, least((p_item ->> 'minimo')::numeric, 100000)) else 0 end;
  if jsonb_typeof(p_item -> 'itens') = 'object' then
    for k, v in select * from jsonb_each(p_item -> 'itens') loop
      if k ~ '^[a-z0-9-]{1,40}$' and jsonb_typeof(v) = 'number' and v::text::numeric > 0 and v::text::numeric <= 1000 then
        its := its || jsonb_build_object(k, v::text::numeric); end if;
    end loop;
  end if;
  if iid is null then
    iid := to_hex((extract(epoch from clock_timestamp()) * 1000)::bigint) || substr(md5(random()::text), 1, 4);
    ini := case when jsonb_typeof(p_item -> 'saldo') = 'number' then greatest(0, least((p_item ->> 'saldo')::numeric, 1000000)) else 0 end;
    insert into se_estoque (loja, id, nome, unidade, saldo, minimo, itens, esgotar, contado_em)
      values (p_loja, iid, nm, coalesce(nullif(un, ''), 'un'), ini, mn, its, coalesce((p_item ->> 'esgotar')::boolean, false),
        (extract(epoch from clock_timestamp()) * 1000)::bigint);
    insert into se_estoque_mov (loja, item, tipo, qtd, saldo, obs) values (p_loja, iid, 'inicio', ini, ini, 'Item criado');
  else
    update se_estoque set nome = nm, unidade = coalesce(nullif(un, ''), 'un'), minimo = mn, itens = its,
      esgotar = coalesce((p_item ->> 'esgotar')::boolean, false), atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint
      where loja = p_loja and id = iid;
    if not found then raise exception 'item não encontrado'; end if;
  end if;
  perform se_estoque_avisar(p_loja);
  return iid;
end $$;

-- chegou mercadoria (entrada), contei agora (contagem = saldo certo) ou perdi/estragou (perda)
create or replace function se_estoque_mexer(p_loja text, p_pin text, p_item text, p_tipo text, p_qtd numeric, p_obs text default null, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e record; d numeric; agora bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if not se_estoque_pode(p_loja, p_pin, p_token) then raise exception 'PIN errado'; end if;
  if p_tipo not in ('entrada', 'contagem', 'perda') or p_qtd is null or p_qtd < 0 or p_qtd > 1000000 then raise exception 'quantidade inválida'; end if;
  select * into e from se_estoque where loja = p_loja and id = p_item for update;
  if not found then raise exception 'item não encontrado'; end if;
  d := case p_tipo when 'entrada' then p_qtd when 'perda' then -p_qtd else p_qtd - e.saldo end;
  update se_estoque set saldo = saldo + d, atualizado = agora, contado_em = case when p_tipo = 'contagem' then agora else contado_em end
    where loja = p_loja and id = p_item;
  insert into se_estoque_mov (loja, item, tipo, qtd, saldo, obs) values (p_loja, p_item, p_tipo, d, e.saldo + d, left(p_obs, 140));
  perform se_estoque_avisar(p_loja);
  return jsonb_build_object('antes', e.saldo, 'depois', e.saldo + d, 'diferenca', d);
end $$;

create or replace function se_estoque_apagar(p_loja text, p_pin text, p_item text, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare its jsonb;
begin
  if not se_estoque_pode(p_loja, p_pin, p_token) then raise exception 'PIN errado'; end if;
  delete from se_estoque where loja = p_loja and id = p_item returning itens into its;
  delete from se_estoque_mov where loja = p_loja and item = p_item;
  perform se_estoque_avisar(p_loja);
end $$;

revoke all on function se_estoque_baixo(text, text), se_estoque_ler(text, text, text), se_estoque_salvar(text, text, jsonb, text),
  se_estoque_mexer(text, text, text, text, numeric, text, text), se_estoque_apagar(text, text, text, text) from public;
grant execute on function se_estoque_baixo(text, text), se_estoque_ler(text, text, text), se_estoque_salvar(text, text, jsonb, text),
  se_estoque_mexer(text, text, text, text, numeric, text, text), se_estoque_apagar(text, text, text, text) to anon, authenticated;
