-- =====================================================================
--  QUEIROZ GESTÃO · LEITURA PROTEGIDA (prefixo __P___)
--  Antes, quem tinha o link lia pedidos, contas e chamados de todas as casas do plano.
--  Agora:
--   - a equipe (com a sessão do PIN) lê tudo da própria casa;
--   - o cliente lê só o que é da mesa dele (pedidos, chamados, solicitações, quem está na mesa);
--   - o delivery lê só os próprios pedidos (pelo número que o celular guardou);
--   - o programa das impressoras lê só os pedidos, com uma chave própria que o dono gera no painel;
--   - contas (o caixa) só a equipe.
--  O tempo real avisa só "mudou tal pedido" (tabela __P___sinal, sem o conteúdo); cada tela busca de novo
--  pelo __P___ler, que confere quem pode ver.
-- =====================================================================

-- chave do programa das impressoras (uma por casa; gerar de novo troca a chave e desliga a antiga)
create table if not exists public.__P___imp_chave (
  loja text primary key, chave_hash text not null, criado bigint not null
);
revoke all on public.__P___imp_chave from anon, authenticated;
alter table public.__P___imp_chave enable row level security;

create or replace function public.__P___impressora_chave(p_loja text, p_token text default null) returns text
language plpgsql security definer set search_path = public as $$
declare ses record; tok text;
begin
  select * into ses from __P___priv.sessao(p_loja, p_token);
  if ses.papel is distinct from 'dono' and ses.papel is distinct from 'gerente' then raise exception 'entre de novo no painel do dono'; end if;
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.__P___imp_chave (loja, chave_hash, criado) values (p_loja, __P___priv.sha(tok), __P___priv.agora())
  on conflict (loja) do update set chave_hash = excluded.chave_hash, criado = excluded.criado;
  perform __P___priv.log(p_loja, ses.uid, 'chave das impressoras', 'gerada');
  return tok;
end $$;
revoke all on function public.__P___impressora_chave(text, text) from public, anon, authenticated;
grant execute on function public.__P___impressora_chave(text, text) to anon, authenticated;

-- ler pedidos, chamados, solicitações, contas e quem está na mesa
create or replace function public.__P___ler(p_loja text, p_col text, p_token text default null, p_mesa text default null,
  p_caminhos text[] default null, p_desde bigint default null, p_offset int default 0, p_imp text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare equipe boolean; m text;
begin
  if p_col is null or p_col not in ('pedidos', 'chamados', 'solicitacoes', 'fidmesa', 'contas') then raise exception 'sem permissão'; end if;
  if p_caminhos is not null and cardinality(p_caminhos) > 300 then raise exception 'pedido grande demais'; end if;
  equipe := exists (select 1 from __P___priv.sessao(p_loja, p_token))
    or (p_col = 'pedidos' and p_imp is not null and length(p_imp) between 40 and 100
        and exists (select 1 from public.__P___imp_chave c where c.loja = p_loja and c.chave_hash = __P___priv.sha(p_imp)));
  if not equipe then
    if p_col = 'contas' then raise exception 'sem permissão'; end if;
    if p_mesa ~ '^[0-9]{1,3}$' then m := (p_mesa::int)::text; end if;
    if m is null and p_caminhos is null then raise exception 'sem permissão'; end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('caminho', x.caminho, 'valor', x.valor, 'atualizado', x.atualizado) order by x.caminho)
    from (select n.caminho, n.valor, n.atualizado from public.__P___no n
      where n.loja = p_loja and n.colecao = p_col
        and (p_caminhos is null or n.caminho = any (p_caminhos))
        and (p_desde is null or n.atualizado >= p_desde or (p_col = 'pedidos' and n.valor ->> 'pago' = 'false'))
        and (equipe
          or (p_col = 'fidmesa' and m is not null and n.caminho = 'fidmesa/' || m)
          or (p_col <> 'fidmesa' and m is not null and n.valor ->> 'mesa' = m)
          or (p_col = 'pedidos' and p_caminhos is not null and n.valor ->> 'mesa' = 'Delivery'))
      order by n.caminho offset greatest(coalesce(p_offset, 0), 0) limit 1000) x), '[]'::jsonb);
end $$;
revoke all on function public.__P___ler(text, text, text, text, text[], bigint, int, text) from public, anon, authenticated;
grant execute on function public.__P___ler(text, text, text, text, text[], bigint, int, text) to anon, authenticated;

-- aviso de mudança para o tempo real: só o caminho e a hora (sem o conteúdo)
create table if not exists public.__P___sinal (
  loja text not null, caminho text not null, atualizado bigint not null,
  primary key (loja, caminho)
);
alter table public.__P___sinal enable row level security;
drop policy if exists __P___sinal_ler on public.__P___sinal;
create policy __P___sinal_ler on public.__P___sinal for select to anon, authenticated using (true);
grant select on public.__P___sinal to anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = '__P___sinal') then
    alter publication supabase_realtime add table public.__P___sinal;
  end if;
end $$;

create or replace function __P___priv.sinal() returns trigger language plpgsql security definer set search_path = public as $$
declare r record := coalesce(new, old); agora bigint := __P___priv.agora();
begin
  if split_part(r.caminho, '/', 1) not in ('pedidos', 'chamados', 'solicitacoes', 'fidmesa', 'contas') then return null; end if;
  insert into public.__P___sinal (loja, caminho, atualizado) values (r.loja, r.caminho, agora)
  on conflict (loja, caminho) do update set atualizado = excluded.atualizado;
  -- limpeza: no máximo 1 vez por hora tira os avisos de mais de 2 dias
  if __P___priv.limite(r.loja, 'limpa-sinal', 1, 3600000) then
    delete from public.__P___sinal where loja = r.loja and atualizado < agora - 2 * 86400000::bigint;
  end if;
  return null;
end $$;
revoke all on function __P___priv.sinal() from public, anon, authenticated;
drop trigger if exists __P___sinal on public.__P___no;
create trigger __P___sinal after insert or update or delete on public.__P___no for each row execute function __P___priv.sinal();

-- ---------- PIN: cada casa nasce com PIN próprio, e o PIN de fábrica tem que ser trocado na primeira entrada ----------
-- a própria pessoa troca o PIN (precisa do PIN atual); sai do "de fábrica"
create or replace function public.__P___trocar_meu_pin(p_loja text, p_atual text, p_novo text, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare ses record; seg record;
begin
  -- aqui vale também a sessão de quem ainda está com o PIN de fábrica (é justamente para trocá-lo)
  select s.uid into ses from public.__P___sessao s
  where p_token is not null and length(p_token) between 40 and 100 and s.token_hash = __P___priv.sha(p_token) and s.loja = p_loja and s.expira > __P___priv.agora();
  if ses.uid is null then raise exception 'entre de novo com o PIN'; end if;
  select * into seg from public.__P___segredo where loja = p_loja and uid = ses.uid;
  if seg.pin_hash is null or p_atual !~ '^[0-9]{4,6}$' or extensions.crypt(p_atual, seg.pin_hash) <> seg.pin_hash then raise exception 'PIN atual errado'; end if;
  if p_novo is null or p_novo !~ '^[0-9]{4}$' then raise exception 'PIN precisa ter 4 números'; end if;
  if p_novo = p_atual then raise exception 'escolha um PIN diferente do atual'; end if;
  if p_novo in ('0000','1111','2222','3333','4444','5555','6666','7777','8888','9999','1234','4321','1212','0123','2580','1122','1010','2020','0101') then
    raise exception 'PIN fácil demais, escolha outro'; end if;
  update public.__P___segredo set pin_hash = extensions.crypt(p_novo, extensions.gen_salt('bf', 8)), padrao = false where loja = p_loja and uid = ses.uid;
  -- os outros aparelhos dessa pessoa saem (este continua)
  delete from public.__P___sessao where loja = p_loja and uid = ses.uid and token_hash <> __P___priv.sha(p_token);
  perform __P___priv.log(p_loja, ses.uid, 'trocou o próprio PIN', null);
end $$;
revoke all on function public.__P___trocar_meu_pin(text, text, text, text) from public, anon, authenticated;
grant execute on function public.__P___trocar_meu_pin(text, text, text, text) to anon, authenticated;

-- enquanto o PIN for o de fábrica, a sessão só serve para trocar o PIN (não lê nem grava nada)
do $s$ declare d text; begin
  d := pg_get_functiondef('__P___priv.sessao(text,text)'::regprocedure);
  if d !~ 'padrao' then
    d := replace(d, 'and s.expira > __P___priv.agora()',
      E'and s.expira > __P___priv.agora()\n    and not exists (select 1 from public.__P___segredo g where g.loja = s.loja and g.uid = s.uid and g.padrao)');
    if d !~ 'padrao' then raise exception 'não achei onde mudar a __P___priv.sessao'; end if;
    execute d;
  end if;
end $s$;
