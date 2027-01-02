-- =====================================================================
--  QUEIROZ GESTÃO · DELIVERY (só no plano Premium, prefixo __P___)
--  O cliente pede pelo mesmo cardápio, sem mesa. Nome, celular e endereço ficam numa tabela
--  que ninguém de fora lê (__P___entrega); o pedido (que as telas leem) leva só o primeiro nome.
--  O pedido chega como "aguardando": o garçom (ou o caixa) confere e aprova antes de ir para a cozinha e a impressora.
-- =====================================================================
create table if not exists public.__P___entrega (
  loja text not null, id text not null, criado bigint not null, dados jsonb not null,
  primary key (loja, id)
);
revoke all on public.__P___entrega from anon, authenticated;
alter table public.__P___entrega enable row level security;

create or replace function __P___priv.novo_delivery(p_loja text, v jsonb) returns jsonb language plpgsql as $$
declare e jsonb := v -> 'entrega'; it record; gid text; nome text; tel text; ender text; forma text; troco text; obs text; agora bigint := __P___priv.agora();
begin
  if jsonb_typeof(e) <> 'object' then raise exception 'entrega inválida'; end if;
  gid := e ->> 'id';
  if gid is null or gid !~ '^[a-z0-9]{6,24}$' then raise exception 'entrega inválida'; end if;
  nome := __P___priv.texto(e -> 'nome', 40);
  if nome is null or length(nome) < 2 then raise exception 'diga seu nome'; end if;
  tel := regexp_replace(coalesce(e ->> 'tel', ''), '\D', '', 'g');
  if length(tel) not between 10 and 13 then raise exception 'celular inválido'; end if;
  ender := __P___priv.texto(e -> 'endereco', 200);
  if ender is null or length(ender) < 8 then raise exception 'diga o endereço completo'; end if;
  forma := e ->> 'forma';
  if forma is null or forma not in ('Pix', 'Cartão', 'Dinheiro') then raise exception 'escolha como vai pagar'; end if;
  troco := __P___priv.texto(e -> 'troco', 20);
  obs := __P___priv.texto(e -> 'obs', 140);
  if not __P___priv.limite(p_loja, 'entrega:' || tel, 12, 600000) or not __P___priv.limite(p_loja, 'entrega', 300, 600000) then
    raise exception 'muitos pedidos agora, tente de novo em alguns minutos'; end if;
  select * into it from __P___priv.itens_ok(p_loja, v -> 'itens');
  insert into public.__P___entrega (loja, id, criado, dados)
  values (p_loja, gid, agora, jsonb_strip_nulls(jsonb_build_object('nome', nome, 'tel', tel, 'endereco', ender, 'forma', forma, 'troco', troco, 'obs', obs)))
  on conflict (loja, id) do nothing; -- a mesma entrega chega em um pedido por área
  return jsonb_build_object('mesa', 'Delivery', 'itens', it.itens, 'criado', agora, 'area', it.area, 'origem', 'delivery',
    'status', 'aguardando', 'pago', false, 'entrega', jsonb_build_object('id', gid, 'nome', __P___priv.primeiro(nome), 'forma', forma));
end $$;
revoke all on function __P___priv.novo_delivery(text, jsonb) from public, anon, authenticated;

-- o pedido do cliente com "entrega" vira delivery; o resto continua igual
do $d$ declare d text; begin
  d := pg_get_functiondef('__P___priv.novo_do_cliente(text,text,jsonb)'::regprocedure);
  d := replace(d, E'if jsonb_typeof(v) <> ''object'' then raise exception ''valor inválido''; end if;',
    E'if jsonb_typeof(v) <> ''object'' then raise exception ''valor inválido''; end if;\n  if p_col = ''pedidos'' and v ? ''entrega'' then return __P___priv.novo_delivery(p_loja, v); end if;');
  if d !~ 'novo_delivery' then raise exception 'não achei onde mudar o novo_do_cliente'; end if;
  execute d;
end $d$;

-- a equipe (garçom, gerente, dono) lê nome, celular e endereço das entregas dos últimos 3 dias
create or replace function public.__P___entregas(p_loja text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ses record;
begin
  select * into ses from __P___priv.sessao(p_loja, p_token);
  if ses.uid is null or ses.papel not in ('garcom', 'gerente', 'dono') then raise exception 'sem permissão'; end if;
  delete from public.__P___entrega where loja = p_loja and criado < __P___priv.agora() - 30 * 86400000::bigint;
  return coalesce((select jsonb_object_agg(id, dados) from public.__P___entrega where loja = p_loja and criado > __P___priv.agora() - 3 * 86400000::bigint), '{}'::jsonb);
end $$;
revoke all on function public.__P___entregas(text, text) from public, anon, authenticated;
grant execute on function public.__P___entregas(text, text) to anon, authenticated;
