-- =====================================================================
--  SABOR DO ESPETO · SEGURANÇA E LGPD (22/12/2026)
--  Roda depois de sabor.sql, vitrine.sql e fiscal.sql. Só cria e troca coisas se_* / se_priv.
--  Não toca em nenhuma tabela, função ou dado da padaria.
--
--  O que muda:
--   * Equipe entra com PIN e recebe uma SESSÃO (token). PIN guardado embaralhado (bcrypt),
--     com trava depois de 5 erros (15 min, dobrando a cada nova rodada, até 24 h).
--   * se_gravar: sem sessão (cliente na mesa) só cria pedido, chamado e solicitação NOVOS,
--     com preço e nome do item vindos do servidor (se_preco), e só cancela chamado aberto.
--     Pontos, prêmios, contas, esgotados e apagar coisas: só a equipe, com sessão.
--   * Cartão do clube: chave = HMAC(celular, segredo do servidor) — não dá mais para
--     descobrir o celular pela chave. Cada celular recebe um segredo próprio (s) para ler
--     o próprio cartão. O celular completo NÃO é guardado (só com aceite de promoções).
--   * O que todo mundo lê (se_no) não tem mais os 4 últimos dígitos e leva só o primeiro nome.
--     Nome completo e final do celular: só a equipe, com sessão (se_nomes).
--   * Funções do dono (nota fiscal, fotos e vídeos, equipe) pedem sessão de dono + PIN.
--   * Registro de acessos (se_log) e limpeza automática de dados antigos.
-- =====================================================================

create schema if not exists se_priv;
revoke all on schema se_priv from public, anon, authenticated;

-- ---------- tabelas fechadas (ninguém de fora lê; só as funções) ----------
create table if not exists se_pimenta (
  loja text primary key references se_loja(loja) on delete cascade,
  segredo text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
create table if not exists se_sessao (
  token_hash text primary key,
  loja text not null, uid text not null, papel text not null, tela text not null,
  criado bigint not null, expira bigint not null
);
create index if not exists se_sessao_uid on se_sessao (loja, uid);
create table if not exists se_trava (
  loja text not null, uid text not null, falhas int not null default 0, ate bigint not null default 0,
  primary key (loja, uid)
);
create table if not exists se_limite (
  loja text not null, chave text not null, janela bigint not null, n int not null default 0,
  primary key (loja, chave)
);
create table if not exists se_log (
  id bigserial primary key, loja text not null, quando timestamptz not null default now(),
  quem text, acao text not null, detalhe text
);
create index if not exists se_log_loja on se_log (loja, quando desc);
create table if not exists se_cartao_seg (
  loja text not null, k text not null,
  segredos text[] not null default '{}',      -- sha256 dos segredos dos celulares (até 5)
  tel text,                                   -- só existe se o cliente aceitou promoções
  primary key (loja, k)
);
create table if not exists se_preco (
  loja text not null, id text not null, nome text not null, preco numeric(10,2) not null, area text not null,
  primary key (loja, id)
);
create table if not exists se_premio (
  loja text not null, id text not null, pontos int not null check (pontos > 0),
  primary key (loja, id)
);
alter table se_loja add column if not exists validade_dias int not null default 90;

do $$ declare t text; begin
  foreach t in array array['se_pimenta','se_sessao','se_trava','se_limite','se_log','se_cartao_seg','se_preco','se_premio'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
revoke all on public.se_segredo, public.se_aviso, public.se_loja from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.se_no from anon, authenticated;
grant select on public.se_no to anon, authenticated;
grant usage, select on sequence se_log_id_seq to service_role;
insert into se_pimenta (loja) select loja from se_loja on conflict do nothing;

-- PIN embaralhado (bcrypt): troca o texto puro pelo hash e apaga o texto puro
alter table se_segredo add column if not exists pin_hash text;
update se_segredo set pin_hash = extensions.crypt(pin, extensions.gen_salt('bf', 8)), pin = null where pin is not null;
alter table se_segredo add column if not exists padrao boolean not null default false;
update se_segredo set padrao = true where loja = 'saborespeto' and uid in ('dono','g1','c1') and t = 1;

-- todo mundo lê só as coleções da operação do salão (não lê cartões nem nada novo)
drop policy if exists se_no_ler on se_no;
create policy se_no_ler on se_no for select to anon, authenticated
  using (colecao in ('pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','equipe','vitrine'));

-- ---------- utilidades internas (fora da API) ----------
create or replace function se_priv.agora() returns bigint language sql volatile as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

create or replace function se_priv.sha(p text) returns text language sql immutable as $$
  select encode(extensions.digest(coalesce(p, ''), 'sha256'), 'hex') $$;

create or replace function se_priv.log(p_loja text, p_quem text, p_acao text, p_det text default null) returns void
language sql as $$ insert into public.se_log (loja, quem, acao, detalhe) values (p_loja, p_quem, p_acao, left(p_det, 300)) $$;

-- sessão válida -> (uid, papel, tela); senão nada
create or replace function se_priv.sessao(p_loja text, p_token text)
returns table (uid text, papel text, tela text) language sql stable as $$
  select s.uid, s.papel, s.tela from public.se_sessao s
  where p_token is not null and length(p_token) between 40 and 100
    and s.token_hash = se_priv.sha(p_token) and s.loja = p_loja and s.expira > se_priv.agora()
$$;

-- limite por janela de tempo: devolve false se passou de p_max nesta janela (e não conta)
create or replace function se_priv.limite(p_loja text, p_chave text, p_max int, p_janela_ms bigint) returns boolean
language plpgsql as $$
declare j bigint := (se_priv.agora() / p_janela_ms) * p_janela_ms; atual int;
begin
  insert into public.se_limite (loja, chave, janela, n) values (p_loja, p_chave, j, 0)
  on conflict (loja, chave) do update set n = case when se_limite.janela = j then se_limite.n else 0 end, janela = j
  returning n into atual;
  if atual >= p_max then return false; end if;
  update public.se_limite set n = n + 1 where loja = p_loja and chave = p_chave;
  return true;
end $$;

-- só o primeiro nome, sem caracteres que viram HTML
create or replace function se_priv.primeiro(p text) returns text language sql immutable as $$
  select nullif(left(split_part(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[<>&"''`\\]', '', 'g'), '\s+', ' ', 'g')), ' ', 1), 20), '') $$;
create or replace function se_priv.nome_limpo(p text) returns text language sql immutable as $$
  select nullif(left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[<>&"''`\\]', '', 'g'), '\s+', ' ', 'g')), 30), '') $$;
create or replace function se_priv.comparavel(p text) returns text language sql immutable as $$
  select lower(translate(coalesce(se_priv.primeiro(p), ''), 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ', 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')) $$;
create or replace function se_priv.texto(p jsonb, n int) returns text language sql immutable as $$
  select case when jsonb_typeof(p) = 'string' then nullif(left(p #>> '{}', n), '') else null end $$;

-- chave do cartão: HMAC do celular com o segredo do servidor (32 hex)
create or replace function se_priv.chave_cel(p_loja text, p_dig text) returns text language sql stable as $$
  select left(encode(extensions.hmac(p_loja || ':' || p_dig, (select segredo from public.se_pimenta where loja = p_loja), 'sha256'), 'hex'), 32) $$;

-- o celular deste segredo é dono deste cartão?
create or replace function se_priv.dono_cartao(p_loja text, p_k text, p_s text) returns boolean language sql stable as $$
  select p_k is not null and p_s is not null and length(p_s) between 32 and 100 and exists (
    select 1 from public.se_cartao_seg where loja = p_loja and k = p_k and se_priv.sha(p_s) = any(segredos)) $$;

-- tira do que todo mundo lê: final do celular, segredo; nome vira só o primeiro nome
create or replace function se_priv.publico(v jsonb) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(v) <> 'object' then v
    else (v - 'final' - 's' - 'tel' - 'celular') || case when v ? 'cliente' then jsonb_build_object('cliente', se_priv.primeiro(v ->> 'cliente')) else '{}'::jsonb end
  end $$;

-- fidmesa/<mesa> guarda { chaveDoCartao: {...} }: limpa cada um
create or replace function se_priv.publico_col(p_col text, v jsonb) returns jsonb language sql immutable as $$
  select case when p_col = 'fidmesa' and jsonb_typeof(v) = 'object'
    then coalesce((select jsonb_object_agg(key, se_priv.publico(value)) from jsonb_each(v)), '{}'::jsonb)
    else se_priv.publico(v) end $$;

create or replace function se_priv.mesa_ok(p_loja text, p jsonb) returns text language plpgsql stable as $$
declare m text := p #>> '{}'; n int;
begin
  if m is null or m !~ '^[0-9]{1,3}$' then raise exception 'mesa inválida'; end if;
  n := m::int;
  if n < 1 or n > (select mesas from public.se_loja where loja = p_loja) then raise exception 'mesa inválida'; end if;
  return n::text;
end $$;

-- itens que o cliente mandou: preço e nome sempre do servidor
create or replace function se_priv.itens_ok(p_loja text, p jsonb, out itens jsonb, out area text) language plpgsql stable as $$
declare i jsonb; pr record; q int; o text;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) < 1 or jsonb_array_length(p) > 40 then raise exception 'itens inválidos'; end if;
  itens := '[]'::jsonb;
  for i in select * from jsonb_array_elements(p) loop
    select * into pr from public.se_preco where loja = p_loja and id = i ->> 'id';
    if not found then raise exception 'item fora do cardápio: %', left(i ->> 'id', 40); end if;
    if exists (select 1 from public.se_no where loja = p_loja and caminho = 'esgotados/' || pr.id and valor = 'true'::jsonb) then
      raise exception 'item esgotado: %', pr.nome; end if;
    q := case when jsonb_typeof(i -> 'qtd') = 'number' then floor((i ->> 'qtd')::numeric)::int else 0 end;
    if q < 1 or q > 50 then raise exception 'quantidade inválida'; end if;
    if area is null then area := pr.area; elsif area <> pr.area then raise exception 'itens de áreas diferentes'; end if;
    o := se_priv.texto(i -> 'obs', 140);
    itens := itens || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', pr.id, 'nome', pr.nome, 'preco', pr.preco, 'qtd', q,
      'obs', o, 'sug', case when (i -> 'sug') = 'true'::jsonb then true end)));
  end loop;
end $$;

-- comanda do cliente: só vale com o segredo do celular; devolve (k, primeiro nome)
create or replace function se_priv.comanda_ok(p_loja text, v jsonb, out k text, out cliente text) language plpgsql stable as $$
begin
  if v ? 'comanda' and jsonb_typeof(v -> 'comanda') = 'string' then
    k := v ->> 'comanda';
    if not se_priv.dono_cartao(p_loja, k, v ->> 's') then raise exception 'comanda inválida: abra a comanda de novo'; end if;
    select se_priv.primeiro(valor ->> 'nome') into cliente from public.se_no where loja = p_loja and caminho = 'cartoes/' || k;
  end if;
end $$;

-- o que o cliente (sem sessão) pode criar: pedido, chamado ou solicitação nova
create or replace function se_priv.novo_do_cliente(p_loja text, p_col text, v jsonb) returns jsonb language plpgsql as $$
declare m text; it record; cm record; r jsonb; tipo text; pg text; fp jsonb; x jsonb;
begin
  if jsonb_typeof(v) <> 'object' then raise exception 'valor inválido'; end if;
  m := se_priv.mesa_ok(p_loja, v -> 'mesa');
  select * into cm from se_priv.comanda_ok(p_loja, v);
  -- até 40 envios por mesa a cada 10 minutos (pedido falso em massa)
  if not se_priv.limite(p_loja, 'mesa:' || m, 40, 600000) then raise exception 'muitos envios nesta mesa, chame o garçom'; end if;
  if p_col in ('pedidos', 'solicitacoes') then
    select * into it from se_priv.itens_ok(p_loja, v -> 'itens');
    r := jsonb_build_object('mesa', m, 'itens', it.itens, 'criado', se_priv.agora());
    if p_col = 'pedidos' then
      r := r || jsonb_build_object('area', it.area, 'origem', 'mesa', 'status', 'novo', 'pago', false);
    else
      r := r || jsonb_build_object('status', 'aberto') || jsonb_strip_nulls(jsonb_build_object('obs', se_priv.texto(v -> 'obs', 140)));
    end if;
  else -- chamados
    tipo := v ->> 'tipo';
    if tipo not in ('garcom', 'conta') then raise exception 'chamado inválido'; end if;
    r := jsonb_build_object('mesa', m, 'tipo', tipo, 'status', 'aberto', 'criado', se_priv.agora());
    if tipo = 'garcom' then r := r || jsonb_strip_nulls(jsonb_build_object('motivo', se_priv.texto(v -> 'motivo', 60))); end if;
    if tipo = 'conta' then
      pg := v ->> 'pagamento';
      if pg not in ('Pix', 'Cartão', 'Dinheiro', 'Dividido') then pg := null; end if;
      fp := '[]'::jsonb;
      if jsonb_typeof(v -> 'pagamentos') = 'array' then
        for x in select * from jsonb_array_elements(v -> 'pagamentos') limit 30 loop
          fp := fp || jsonb_build_array(case when x #>> '{}' in ('Pix', 'Cartão', 'Dinheiro') then x #>> '{}' end);
        end loop;
      end if;
      r := r || jsonb_strip_nulls(jsonb_build_object('pagamento', pg,
        'pessoas', case when jsonb_typeof(v -> 'pessoas') = 'number' then least(30, greatest(1, floor((v ->> 'pessoas')::numeric)::int)) end,
        'pagamentos', case when jsonb_array_length(fp) > 0 then fp end,
        'quem', case when v ->> 'quem' in ('minha', 'mesa') then v ->> 'quem' end));
    end if;
  end if;
  if cm.k is not null then r := r || jsonb_strip_nulls(jsonb_build_object('comanda', cm.k, 'cliente', cm.cliente)); end if;
  return r;
end $$;

revoke all on all functions in schema se_priv from public, anon, authenticated;

-- ---------- escrita geral do salão ----------
-- p_ops = [{ "c": "pedidos/abc", "v": {...} | null }, ...]  (null = apagar)
drop function if exists public.se_gravar(text, jsonb);
create or replace function public.se_gravar(p_loja text, p_ops jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  op jsonb; c text; v jsonb; segs text[]; linha text; atual jsonb; k text; x jsonb; ses record;
  pode text[] := array['pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','cartoes'];
  publicas text[] := array['pedidos','chamados','contas','solicitacoes','fidmesa'];
begin
  if not exists (select 1 from se_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 400 then raise exception 'pedido inválido'; end if;
  select * into ses from se_priv.sessao(p_loja, p_token);
  if ses.uid is null and jsonb_array_length(p_ops) > 6 then raise exception 'sem permissão'; end if;
  for op in select * from jsonb_array_elements(p_ops) loop
    c := op ->> 'c'; v := op -> 'v';
    if v = 'null'::jsonb then v := null; end if;
    if c is null or c !~ '^[A-Za-z0-9_-]{1,60}(/[A-Za-z0-9_ -]{1,60}){0,5}$' then raise exception 'caminho inválido'; end if;
    if v is not null and length(v::text) > 20000 then raise exception 'valor grande demais'; end if;
    segs := string_to_array(c, '/');
    if not segs[1] = any(pode) then raise exception 'sem permissão'; end if;

    if ses.uid is null then
      -- CLIENTE (sem sessão): só cria pedido/chamado/solicitação nova e cancela chamado aberto
      if cardinality(segs) = 2 and segs[1] in ('pedidos', 'chamados', 'solicitacoes') and v is not null then
        if exists (select 1 from se_no where loja = p_loja and caminho = c) then raise exception 'sem permissão'; end if;
        insert into se_no (loja, caminho, valor) values (p_loja, c, se_priv.novo_do_cliente(p_loja, segs[1], v));
      elsif cardinality(segs) = 2 and segs[1] = 'chamados' and v is null then
        delete from se_no where loja = p_loja and caminho = c and valor ->> 'status' = 'aberto';
      else
        raise exception 'sem permissão';
      end if;
      continue;
    end if;

    -- EQUIPE (com sessão). Cozinha só mexe nos pedidos e no que acabou.
    if ses.papel = 'cozinha' and segs[1] not in ('pedidos', 'esgotados') then raise exception 'sem permissão'; end if;
    if cardinality(segs) = 1 and ses.papel <> 'dono' then raise exception 'sem permissão'; end if;
    if segs[1] = any(publicas) then
      if cardinality(segs) = 2 then v := se_priv.publico_col(segs[1], v);
      elsif cardinality(segs) = 3 and segs[1] <> 'fidmesa' and segs[3] in ('final', 's', 'tel', 'celular') then continue;
      elsif cardinality(segs) = 3 and segs[3] = 'cliente' and v is not null then v := to_jsonb(se_priv.primeiro(v #>> '{}'));
      elsif cardinality(segs) = 3 and segs[1] = 'fidmesa' then v := se_priv.publico(v);
      elsif cardinality(segs) = 4 and segs[1] = 'fidmesa' and segs[4] in ('final', 's', 'tel', 'celular') then continue;
      elsif cardinality(segs) = 4 and segs[1] = 'fidmesa' and segs[4] = 'nome' and v is not null then v := to_jsonb(se_priv.primeiro(v #>> '{}'));
      end if;
    end if;

    if cardinality(segs) = 1 then
      delete from se_no where loja = p_loja and colecao = segs[1];
      if jsonb_typeof(v) = 'object' then
        for k, x in select * from jsonb_each(v) loop
          insert into se_no (loja, caminho, valor) values (p_loja, segs[1] || '/' || k, case when segs[1] = any(publicas) then se_priv.publico_col(segs[1], x) else x end);
        end loop;
      end if;
    elsif cardinality(segs) = 2 then
      if v is null then
        delete from se_no where loja = p_loja and caminho = c;
      else
        insert into se_no (loja, caminho, valor) values (p_loja, c, v)
        on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = se_priv.agora();
      end if;
    else
      linha := segs[1] || '/' || segs[2];
      select valor into atual from se_no where loja = p_loja and caminho = linha for update;
      atual := se_jset(coalesce(atual, '{}'::jsonb), segs[3:], v);
      if atual = '{}'::jsonb then
        delete from se_no where loja = p_loja and caminho = linha;
      else
        insert into se_no (loja, caminho, valor) values (p_loja, linha, atual)
        on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = se_priv.agora();
      end if;
    end if;
  end loop;
end $$;

-- ---------- equipe: entrar e sair ----------
drop function if exists public.se_conferir_pin(text, text, text, text);
create or replace function public.se_entrar(p_loja text, p_uid text, p_tela text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare seg record; tr record; tok text; agora bigint := se_priv.agora(); bloq bigint;
  podem jsonb := '{"garcom":["garcom","gerente","dono"],"cozinha":["cozinha","gerente","dono"],"dono":["dono","gerente"]}';
begin
  if p_tela not in ('garcom', 'cozinha', 'dono') or p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then return jsonb_build_object('erro', 'pedido'); end if;
  select * into tr from se_trava where loja = p_loja and uid = p_uid;
  if tr.ate > agora then return jsonb_build_object('erro', 'travado', 'ate', tr.ate); end if;
  select * into seg from se_segredo where loja = p_loja and uid = p_uid;
  if seg.pin_hash is null or p_pin is null or p_pin !~ '^[0-9]{4,6}$' or extensions.crypt(p_pin, seg.pin_hash) <> seg.pin_hash
     or not (podem -> p_tela) ? seg.papel then
    if seg.uid is null then return jsonb_build_object('erro', 'pin'); end if;
    insert into se_trava (loja, uid, falhas, ate) values (p_loja, p_uid, 1, 0)
    on conflict (loja, uid) do update set falhas = se_trava.falhas + 1 returning * into tr;
    if tr.falhas % 5 = 0 then
      bloq := agora + least(86400000, 900000 * (2 ^ (tr.falhas / 5 - 1))::bigint);
      update se_trava set ate = bloq where loja = p_loja and uid = p_uid;
      perform se_priv.log(p_loja, p_uid, 'travado', p_tela || ' · ' || tr.falhas || ' erros');
      return jsonb_build_object('erro', 'travado', 'ate', bloq);
    end if;
    perform se_priv.log(p_loja, p_uid, 'pin errado', p_tela);
    return jsonb_build_object('erro', 'pin', 'restam', 5 - tr.falhas % 5);
  end if;
  delete from se_trava where loja = p_loja and uid = p_uid;
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  delete from se_sessao where expira < agora;
  insert into se_sessao values (se_priv.sha(tok), p_loja, p_uid, seg.papel, p_tela, agora,
    agora + case when p_tela = 'dono' then 12 * 3600000 else 30 * 86400000::bigint end);
  perform se_priv.log(p_loja, p_uid, 'entrou', p_tela);
  -- limpeza de dados antigos, no máximo 1 vez por hora
  if se_priv.limite(p_loja, 'limpeza', 1, 3600000) then perform se_priv.limpar(p_loja); end if;
  return jsonb_build_object('token', tok, 'papel', seg.papel, 'padrao', seg.padrao);
end $$;

create or replace function public.se_sair(p_loja text, p_token text) returns void
language sql security definer set search_path = public as $$
  delete from se_sessao where loja = p_loja and token_hash = se_priv.sha(p_token) $$;

-- sessão de dono + PIN do dono (para nota fiscal, fotos, equipe)
create or replace function se_priv.dono_ok(p_loja text, p_token text, p_pin text) returns boolean language plpgsql stable as $$
declare ses record;
begin
  select * into ses from se_priv.sessao(p_loja, p_token);
  if ses.papel is distinct from 'dono' then raise exception 'entre de novo no painel do dono'; end if;
  return exists (select 1 from public.se_segredo where loja = p_loja and uid = ses.uid and papel = 'dono' and pin_hash is not null
    and p_pin ~ '^[0-9]{4,6}$' and extensions.crypt(p_pin, pin_hash) = pin_hash);
end $$;
revoke all on function se_priv.dono_ok(text, text, text) from public, anon, authenticated;

-- salvar ou tirar pessoa: sessão de dono + PIN do dono como prova
drop function if exists public.se_salvar_pessoa(text, text, jsonb, jsonb);
create or replace function public.se_salvar_pessoa(p_loja text, p_uid text, p_seg jsonb, p_pub jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare novo text := p_seg ->> 'pin'; ses record;
begin
  if not exists (select 1 from se_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then raise exception 'pessoa inválida'; end if;
  if exists (select 1 from se_segredo where loja = p_loja and papel = 'dono' and pin_hash is not null)
     and not se_priv.dono_ok(p_loja, p_token, p_seg ->> 'prova') then raise exception 'PIN do dono errado'; end if;
  if (p_seg ->> 'papel') not in ('dono','gerente','garcom','cozinha','fora') then raise exception 'cargo inválido'; end if;
  if novo is not null and novo !~ '^[0-9]{4,6}$' then raise exception 'PIN precisa ter 4 números'; end if;
  if novo in ('0000','1111','2222','3333','4444','5555','6666','7777','8888','9999','1234','4321','1212','0123','2580') then
    raise exception 'PIN fácil demais, escolha outro'; end if;
  insert into se_segredo (loja, uid, pin_hash, papel, t, padrao)
  values (p_loja, p_uid, case when novo is not null then extensions.crypt(novo, extensions.gen_salt('bf', 8)) end, p_seg ->> 'papel', (p_seg ->> 't')::bigint, false)
  on conflict (loja, uid) do update set
    pin_hash = case when p_seg ->> 'papel' = 'fora' then null else coalesce(excluded.pin_hash, se_segredo.pin_hash) end,
    padrao = case when novo is not null then false else se_segredo.padrao end,
    papel = excluded.papel, t = excluded.t;
  -- mudou a pessoa: os aparelhos dela saem (menos o deste dono, se for ele mesmo)
  select * into ses from se_priv.sessao(p_loja, p_token);
  delete from se_sessao where loja = p_loja and uid = p_uid and token_hash <> se_priv.sha(coalesce(p_token, ''));
  if p_seg ->> 'papel' = 'fora' then delete from se_sessao where loja = p_loja and uid = p_uid; end if;
  perform se_priv.log(p_loja, ses.uid, 'equipe', p_uid || ' -> ' || (p_seg ->> 'papel') || case when novo is not null then ' (PIN novo)' else '' end);
  if p_pub is null or p_pub = 'null'::jsonb then
    delete from se_no where loja = p_loja and caminho = 'equipe/' || p_uid;
  else
    insert into se_no (loja, caminho, valor) values (p_loja, 'equipe/' || p_uid,
      jsonb_build_object('nome', se_priv.nome_limpo(p_pub ->> 'nome'), 'papel', p_pub ->> 'papel', 't', p_pub -> 't'))
    on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = se_priv.agora();
  end if;
end $$;

-- ---------- notificações: só aparelho da equipe registra ----------
drop function if exists public.se_aviso_gravar(text, text, jsonb);
create or replace function public.se_aviso_gravar(p_loja text, p_id text, p_valor jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare ses record;
begin
  select * into ses from se_priv.sessao(p_loja, p_token);
  if ses.uid is null then raise exception 'entre de novo'; end if;
  if p_id !~ '^[A-Za-z0-9_-]{4,80}$' or length(coalesce(p_valor::text, '')) > 4000 then raise exception 'aviso inválido'; end if;
  if p_valor is null or p_valor = 'null'::jsonb then delete from se_aviso where loja = p_loja and id = p_id;
  else
    if (p_valor ->> 'papel') not in ('garcom', 'cozinha') then raise exception 'aviso inválido'; end if;
    insert into se_aviso values (p_loja, p_id, p_valor || jsonb_build_object('uid', ses.uid)) on conflict (loja, id) do update set valor = excluded.valor;
  end if;
end $$;

-- ---------- funções do dono: agora pedem sessão de dono + PIN ----------
drop function if exists public.se_fiscal_ler(text, text);
create or replace function public.se_fiscal_ler(p_loja text, p_pin text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not se_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  perform se_priv.log(p_loja, (select uid from se_priv.sessao(p_loja, p_token)), 'viu dados fiscais');
  return coalesce((select dados from se_fiscal where loja = p_loja), '{}'::jsonb);
end $$;
drop function if exists public.se_fiscal_gravar(text, text, jsonb);
create or replace function public.se_fiscal_gravar(p_loja text, p_pin text, p_dados jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not se_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if jsonb_typeof(p_dados) <> 'object' or length(p_dados::text) > 8000 then raise exception 'dados inválidos'; end if;
  insert into se_fiscal (loja, dados) values (p_loja, p_dados)
  on conflict (loja) do update set dados = excluded.dados, atualizado = se_priv.agora();
  perform se_priv.log(p_loja, (select uid from se_priv.sessao(p_loja, p_token)), 'mudou dados fiscais');
end $$;
drop function if exists public.se_vitrine_chave(text, text);
create or replace function public.se_vitrine_chave(p_loja text, p_pin text, p_token text default null) returns text
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not se_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  insert into se_vitrine_chave (loja) values (p_loja) on conflict (loja) do nothing;
  select chave into k from se_vitrine_chave where loja = p_loja;
  return k;
end $$;
drop function if exists public.se_vitrine_gravar(text, text, jsonb);
create or replace function public.se_vitrine_gravar(p_loja text, p_pin text, p_lista jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not se_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) > 60 or length(p_lista::text) > 20000 then raise exception 'lista inválida'; end if;
  insert into se_no (loja, caminho, valor) values (p_loja, 'vitrine/lista', jsonb_build_object('itens', p_lista, 't', se_priv.agora()))
  on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = se_priv.agora();
end $$;
drop function if exists public.se_midia_gravar(text, text, text, jsonb);
create or replace function public.se_midia_gravar(p_loja text, p_pin text, p_chave text, p_valor jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not se_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if p_chave not in ('pratos', 'lista', 'promos') then raise exception 'chave inválida'; end if;
  if p_valor is null or jsonb_typeof(p_valor) <> 'object' or length(p_valor::text) > 30000 then raise exception 'valor inválido'; end if;
  insert into se_no (loja, caminho, valor) values (p_loja, 'vitrine/' || p_chave, p_valor)
  on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = se_priv.agora();
end $$;

-- ---------- clube de pontos ----------
-- celular num formato só: DDD + número, com o 9 na frente do celular (11 dígitos).
-- Aceita com ou sem +55, com ou sem DDD (sem DDD = 34, Frutal), com ou sem o 9, com 0 na frente,
-- com espaço, traço e parênteses. Assim o mesmo número sempre acha o mesmo cartão.
create or replace function se_priv.cel_normal(p_tel text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
begin
  d := regexp_replace(d, '^0+', '');                                         -- 0 de interurbano (034...)
  if length(d) in (12, 13) and left(d, 2) = '55' then d := substr(d, 3); end if; -- +55
  if length(d) in (8, 9) then d := '34' || d; end if;                       -- sem DDD: 34
  if length(d) = 10 and substr(d, 3, 1) between '6' and '9' then             -- celular sem o 9
    d := left(d, 2) || '9' || substr(d, 3);
  end if;
  if d ~ '^[1-9][1-9]9\d{8}$' or d ~ '^[1-9][1-9][2-5]\d{7}$' then return d; end if; -- celular ou fixo
  return null;
end $$;

-- chaves que o mesmo número pode ter ganhado antes desta correção: digitado sem o 9,
-- ou cartão de antes da troca da chave (22/12, chave sem o segredo do servidor)
create or replace function se_priv.chaves_antigas(p_loja text, p_dig text) returns text[] language sql stable as $$
  with f(d) as (select p_dig union select left(p_dig, 2) || substr(p_dig, 4) where length(p_dig) = 11),
  k(x) as (select se_priv.chave_cel(p_loja, d) from f
    union select left(encode(extensions.digest(convert_to(p_loja || ':' || d, 'utf8'), 'sha256'), 'hex'), 32) from f)
  select coalesce(array_agg(x), '{}') from k where x <> se_priv.chave_cel(p_loja, p_dig) $$;

-- abrir a comanda / entrar no clube com nome e celular. Devolve a chave e o segredo deste celular.
-- A comanda abre com ou sem aceite de promoções: a caixa só decide se o número fica guardado para promoções.
create or replace function public.se_cartao_abrir(p_loja text, p_nome text, p_tel text, p_promo boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare dig text := se_priv.cel_normal(p_tel); nm text := se_priv.nome_limpo(p_nome);
  v_k text; c jsonb; s text; agora bigint := se_priv.agora(); ant record; dono text;
begin
  if not exists (select 1 from se_loja where loja = p_loja) then return jsonb_build_object('erro', 'loja'); end if;
  if dig is null then return jsonb_build_object('erro', 'Confira o celular. Pode ser com ou sem DDD'); end if;
  if nm is null or length(nm) < 2 then return jsonb_build_object('erro', 'Digite o seu nome'); end if;
  if not se_priv.limite(p_loja, 'abrir', 60, 60000) then return jsonb_build_object('erro', 'Muita gente entrando agora. Tente de novo em 1 minuto'); end if;
  v_k := se_priv.chave_cel(p_loja, dig);
  if not se_priv.limite(p_loja, 'abrir:' || v_k, 8, 3600000) then return jsonb_build_object('erro', 'Muitas tentativas com este celular. Chame o garçom'); end if;
  select valor into c from se_no where loja = p_loja and caminho = 'cartoes/' || v_k;
  -- dono do número: o nome do cartão atual ou, se ainda não tem, o do cartão antigo
  dono := coalesce(c ->> 'nome', (select valor ->> 'nome' from se_no where loja = p_loja
    and caminho = any(select 'cartoes/' || x from unnest(se_priv.chaves_antigas(p_loja, dig)) x) order by atualizado desc limit 1));
  if dono is not null and se_priv.comparavel(dono) <> se_priv.comparavel(nm) then
    -- não mostra o nome de quem já tem cartão neste celular
    return jsonb_build_object('erro', 'Este celular já tem cartão com outro nome. Use o mesmo primeiro nome ou chame o garçom');
  end if;
  -- cartões antigos do mesmo número: os pontos e as visitas vêm para o cartão de agora
  for ant in select caminho, valor from se_no where loja = p_loja
      and caminho = any(select 'cartoes/' || x from unnest(se_priv.chaves_antigas(p_loja, dig)) x) for update loop
    if se_priv.comparavel(ant.valor ->> 'nome') <> se_priv.comparavel(dono) then continue; end if;
    if c is null then
      c := (ant.valor - 'promo' - 'promoEm') || jsonb_build_object('final', right(dig, 4));
    else
      c := c || jsonb_build_object(
        'pontos', coalesce((c ->> 'pontos')::numeric, 0) + coalesce((ant.valor ->> 'pontos')::numeric, 0),
        'visitas', coalesce((c ->> 'visitas')::int, 0) + coalesce((ant.valor ->> 'visitas')::int, 0),
        'tSelo', greatest(coalesce((c ->> 'tSelo')::bigint, 0), coalesce((ant.valor ->> 'tSelo')::bigint, 0)),
        'criado', least(coalesce((c ->> 'criado')::bigint, agora), coalesce((ant.valor ->> 'criado')::bigint, agora)));
    end if;
    delete from se_no where loja = p_loja and caminho = ant.caminho;
    delete from se_cartao_seg where loja = p_loja and k = substr(ant.caminho, 9);
  end loop;
  if c is null then
    c := jsonb_build_object('nome', nm, 'final', right(dig, 4), 'pontos', 0, 'visitas', 0, 'tSelo', 0, 'criado', agora, 'avisoEm', agora);
  end if;
  insert into se_no (loja, caminho, valor) values (p_loja, 'cartoes/' || v_k, c) on conflict (loja, caminho) do nothing;
  -- promoções: só com o aceite (caixa desmarcada por padrão). Sem aceite, o celular não fica guardado.
  if p_promo then c := c || jsonb_build_object('promo', true, 'promoEm', agora);
  elsif (c ->> 'promo') = 'true' then c := c || jsonb_build_object('promo', false, 'promoEm', agora);
  end if;
  update se_no set valor = c, atualizado = agora where loja = p_loja and caminho = 'cartoes/' || v_k;
  s := encode(extensions.gen_random_bytes(24), 'hex');
  insert into se_cartao_seg as cs (loja, k, segredos, tel) values (p_loja, v_k, array[se_priv.sha(s)], case when p_promo then dig end)
  on conflict (loja, k) do update set segredos = (array[se_priv.sha(s)] || cs.segredos)[1:5],
    tel = case when p_promo then dig else null end;
  return jsonb_build_object('k', v_k, 's', s, 'nome', c ->> 'nome', 'final', c ->> 'final', 'promo', coalesce((c ->> 'promo')::boolean, false));
end $$;

-- ler um cartão: só o próprio celular (segredo) ou a equipe (sessão)
drop function if exists public.se_ler_cartao(text, text);
create or replace function public.se_ler_cartao(p_loja text, p_k text, p_s text default null, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  if not se_priv.dono_cartao(p_loja, p_k, p_s) and not exists (select 1 from se_priv.sessao(p_loja, p_token)) then return null; end if;
  return (select valor from se_no where loja = p_loja and caminho = 'cartoes/' || p_k);
end $$;

-- nomes completos e final do celular das comandas: só a equipe
create or replace function public.se_nomes(p_loja text, p_ks text[], p_token text default null) returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  if not exists (select 1 from se_priv.sessao(p_loja, p_token)) or cardinality(p_ks) > 300 then return '{}'::jsonb; end if;
  return coalesce((select jsonb_object_agg(split_part(caminho, '/', 2), jsonb_build_object('nome', valor ->> 'nome', 'final', valor ->> 'final'))
    from se_no where loja = p_loja and caminho = any (select 'cartoes/' || x from unnest(p_ks) x)), '{}'::jsonb);
end $$;

-- marcar presença na mesa / escolher prêmio (o próprio celular)
create or replace function public.se_mesa_marcar(p_loja text, p_mesa text, p_k text, p_s text, p_quer text default null) returns void
language plpgsql security definer set search_path = public as $$
declare m text := se_priv.mesa_ok(p_loja, to_jsonb(p_mesa)); nm text;
begin
  if not se_priv.dono_cartao(p_loja, p_k, p_s) then raise exception 'abra a comanda de novo'; end if;
  if p_quer is not null and not exists (select 1 from se_premio where loja = p_loja and id = p_quer) then raise exception 'prêmio inválido'; end if;
  select se_priv.primeiro(valor ->> 'nome') into nm from se_no where loja = p_loja and caminho = 'cartoes/' || p_k;
  perform se_gravar_interno(p_loja, 'fidmesa/' || m || '/' || p_k, jsonb_strip_nulls(jsonb_build_object('nome', nm, 't', se_priv.agora(), 'quer', p_quer)));
end $$;

-- gravação interna de um pedaço (fidmesa/1/k) sem regras de cliente
create or replace function public.se_gravar_interno(p_loja text, p_c text, p_v jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare segs text[] := string_to_array(p_c, '/'); linha text := segs[1] || '/' || segs[2]; atual jsonb;
begin
  select valor into atual from se_no where loja = p_loja and caminho = linha for update;
  atual := se_jset(coalesce(atual, '{}'::jsonb), segs[3:], p_v);
  if atual = '{}'::jsonb then delete from se_no where loja = p_loja and caminho = linha;
  else insert into se_no (loja, caminho, valor) values (p_loja, linha, atual)
    on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = se_priv.agora(); end if;
end $$;
revoke all on function public.se_gravar_interno(text, text, jsonb) from public, anon, authenticated;

-- trocar pontos por prêmio: tudo no servidor (confere saldo, desconta e manda pra cozinha)
create or replace function public.se_resgatar(p_loja text, p_mesa text, p_k text, p_premio text, p_s text default null, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m text := se_priv.mesa_ok(p_loja, to_jsonb(p_mesa)); c jsonb; pr record; custo int; base int; venc boolean; v_id text; agora bigint := se_priv.agora(); val int;
begin
  if not se_priv.dono_cartao(p_loja, p_k, p_s) and not exists (select 1 from se_priv.sessao(p_loja, p_token)) then raise exception 'abra a comanda de novo'; end if;
  select x.pontos into custo from se_premio x where x.loja = p_loja and x.id = p_premio;
  select * into pr from se_preco x where x.loja = p_loja and x.id = p_premio;
  if custo is null or pr.id is null then raise exception 'prêmio inválido'; end if;
  select valor into c from se_no where loja = p_loja and caminho = 'cartoes/' || p_k for update;
  if c is null then raise exception 'cartão não encontrado'; end if;
  select validade_dias into val from se_loja where loja = p_loja;
  venc := coalesce((c ->> 'tSelo')::bigint, 0) > 0 and agora - (c ->> 'tSelo')::bigint > val * 86400000::bigint;
  base := case when venc then 0 else greatest(0, floor(coalesce((c ->> 'pontos')::numeric, 0))::int) end;
  if base < custo then return jsonb_build_object('ok', false); end if;
  update se_no set valor = c || jsonb_build_object('pontos', base - custo, 'resgates', coalesce((c ->> 'resgates')::int, 0) + 1), atualizado = agora
    where loja = p_loja and caminho = 'cartoes/' || p_k;
  v_id := to_hex(agora) || substr(md5(random()::text), 1, 5);
  insert into se_no (loja, caminho, valor) values (p_loja, 'pedidos/' || v_id, jsonb_build_object(
    'mesa', m, 'area', pr.area, 'comanda', p_k, 'cliente', se_priv.primeiro(c ->> 'nome'), 'origem', 'premio', 'premio', true,
    'itens', jsonb_build_array(jsonb_build_object('id', pr.id, 'nome', 'Prêmio: ' || pr.nome, 'preco', 0, 'qtd', 1, 'premio', true, 'obs', 'Clube de pontos · ' || custo || ' pontos')),
    'status', 'novo', 'criado', agora, 'pago', false));
  perform se_gravar_interno(p_loja, 'fidmesa/' || m || '/' || p_k || '/quer', null);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- LGPD: o cliente apaga os próprios dados (cartão, pontos e o nome nos pedidos)
create or replace function public.se_cartao_apagar(p_loja text, p_k text, p_s text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not se_priv.dono_cartao(p_loja, p_k, p_s) then return false; end if;
  delete from se_no where loja = p_loja and caminho = 'cartoes/' || p_k;
  delete from se_cartao_seg where loja = p_loja and k = p_k;
  update se_no set valor = valor - p_k, atualizado = se_priv.agora() where loja = p_loja and colecao = 'fidmesa' and valor ? p_k;
  delete from se_no where loja = p_loja and colecao = 'fidmesa' and valor = '{}'::jsonb;
  update se_no set valor = (valor - 'cliente') || jsonb_build_object('comanda', 'apagado-' || left(md5(p_k), 8)), atualizado = se_priv.agora()
    where loja = p_loja and colecao in ('pedidos', 'chamados', 'solicitacoes') and valor ->> 'comanda' = p_k;
  perform se_priv.log(p_loja, 'cliente', 'apagou os dados', left(p_k, 6));
  return true;
end $$;

-- limpeza (roda sozinha quando alguém da equipe entra, no máximo 1 vez por hora)
--  * pedidos e chamados pagos/fechados há mais de 1 dia: tira nome e comanda (ficam só para as contas do dono)
--  * cartão sem visita há 2 anos: apagado
--  * registro de acessos: 1 ano
create or replace function se_priv.limpar(p_loja text) returns void language plpgsql as $$
declare dia bigint := se_priv.agora() - 86400000;
begin
  update public.se_no set valor = valor - 'cliente' - 'comanda' - 'final'
    where loja = p_loja and colecao in ('pedidos', 'chamados', 'solicitacoes') and atualizado < dia
      and (valor ? 'cliente' or valor ? 'comanda' or valor ? 'final')
      and (colecao <> 'pedidos' or (valor ->> 'pago') = 'true');
  delete from public.se_no where loja = p_loja and colecao = 'fidmesa' and atualizado < dia;
  with velhos as (
    select split_part(caminho, '/', 2) k from public.se_no
    where loja = p_loja and colecao = 'cartoes'
      and greatest(coalesce((valor ->> 'tSelo')::bigint, 0), coalesce((valor ->> 'criado')::bigint, 0)) < se_priv.agora() - 730 * 86400000::bigint)
  , a as (delete from public.se_cartao_seg s using velhos where s.loja = p_loja and s.k = velhos.k)
  delete from public.se_no n using velhos where n.loja = p_loja and n.caminho = 'cartoes/' || velhos.k;
  delete from public.se_log where loja = p_loja and quando < now() - interval '1 year';
  delete from public.se_limite where loja = p_loja and janela < se_priv.agora() - 86400000;
end $$;
revoke all on all functions in schema se_priv from public, anon, authenticated;

-- ---------- quem pode chamar o quê ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'se\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
grant execute on function
  public.se_gravar(text, jsonb, text), public.se_entrar(text, text, text, text), public.se_sair(text, text),
  public.se_salvar_pessoa(text, text, jsonb, jsonb, text), public.se_aviso_gravar(text, text, jsonb, text),
  public.se_fiscal_ler(text, text, text), public.se_fiscal_gravar(text, text, jsonb, text),
  public.se_vitrine_chave(text, text, text), public.se_vitrine_gravar(text, text, jsonb, text),
  public.se_midia_gravar(text, text, text, jsonb, text), public.se_vitrine_pode(text),
  public.se_cartao_abrir(text, text, text, boolean), public.se_ler_cartao(text, text, text, text),
  public.se_nomes(text, text[], text), public.se_mesa_marcar(text, text, text, text, text),
  public.se_resgatar(text, text, text, text, text, text), public.se_cartao_apagar(text, text, text)
to anon, authenticated;

-- dados que já estavam no banco: tira o final do celular e deixa só o primeiro nome no que todo mundo lê
update se_no set valor = se_priv.publico_col(colecao, valor)
  where loja = 'saborespeto' and colecao in ('pedidos','chamados','contas','solicitacoes','fidmesa');
-- GERADO por gerar-cardapio-sql.mjs (2026-12-22). Não editar à mão.
begin;
delete from se_preco where loja = 'saborespeto';
insert into se_preco (loja, id, nome, preco, area) values
('saborespeto', 'e-pao-alho', 'Pão de alho', 8.90, 'espetos'),
('saborespeto', 'e-queijo', 'Queijo', 9.90, 'espetos'),
('saborespeto', 'e-queijo-bacon', 'Queijo com bacon', 9.90, 'espetos'),
('saborespeto', 'e-coracao', 'Coração', 9.90, 'espetos'),
('saborespeto', 'e-frango', 'Frango', 9.90, 'espetos'),
('saborespeto', 'e-linguica-cuiabana', 'Linguiça cuiabana', 9.90, 'espetos'),
('saborespeto', 'e-linguica-porco', 'Linguiça de porco com alho', 9.90, 'espetos'),
('saborespeto', 'e-panceta', 'Panceta', 9.90, 'espetos'),
('saborespeto', 'e-frango-bacon', 'Frango com bacon', 10.90, 'espetos'),
('saborespeto', 'e-queijo-damasco', 'Queijo com damasco', 11.90, 'espetos'),
('saborespeto', 'e-carne', 'Carne (contra-filé ou alcatra)', 11.90, 'espetos'),
('saborespeto', 'e-cafta-queijo', 'Cafta com queijo', 11.90, 'espetos'),
('saborespeto', 'e-carneiro', 'Carneiro', 12.90, 'espetos'),
('saborespeto', 'e-romeu-julieta', 'Romeu e Julieta', 12.90, 'espetos'),
('saborespeto', 'e-cafta', 'Cafta', 15.90, 'espetos'),
('saborespeto', 'e-mignon-queijo', 'Mignon com queijo', 15.90, 'espetos'),
('saborespeto', 'b-picanha-simples', 'Picanha simples', 109.90, 'espetos'),
('saborespeto', 'b-picanha-completa', 'Picanha completa', 144.90, 'espetos'),
('saborespeto', 'b-cupim', 'Cupim na brasa', 119.90, 'espetos'),
('saborespeto', 'j-1', 'Jantinha 1', 24.90, 'porcoes'),
('saborespeto', 'j-2', 'Jantinha 2', 25.90, 'porcoes'),
('saborespeto', 'j-3', 'Jantinha 3', 26.90, 'porcoes'),
('saborespeto', 'j-4', 'Jantinha 4', 29.90, 'porcoes'),
('saborespeto', 'j-especial', 'Jantinha especial', 35.90, 'porcoes'),
('saborespeto', 'j-peixe', 'Jantinha individual de peixe', 25.90, 'porcoes'),
('saborespeto', 'p-bolinho-arroz-m', 'Bolinho de arroz com queijo (meia)', 18.90, 'porcoes'),
('saborespeto', 'p-bolinho-arroz-i', 'Bolinho de arroz com queijo (inteira)', 30.90, 'porcoes'),
('saborespeto', 'p-batata-m', 'Batata frita (meia)', 22.90, 'porcoes'),
('saborespeto', 'p-batata-i', 'Batata frita (inteira)', 31.90, 'porcoes'),
('saborespeto', 'p-batata-bacon-m', 'Batata com bacon e mussarela (meia)', 28.90, 'porcoes'),
('saborespeto', 'p-batata-bacon-i', 'Batata com bacon e mussarela (inteira)', 42.90, 'porcoes'),
('saborespeto', 'p-mandioca-m', 'Mandioca frita (meia)', 19.90, 'porcoes'),
('saborespeto', 'p-mandioca-i', 'Mandioca frita (inteira)', 29.90, 'porcoes'),
('saborespeto', 'p-calabresa-m', 'Linguiça calabresa com mandioca (meia)', 28.90, 'porcoes'),
('saborespeto', 'p-calabresa-i', 'Linguiça calabresa com mandioca (inteira)', 41.90, 'porcoes'),
('saborespeto', 'p-isca-500', 'Isca de tilápia 500 g', 59.90, 'porcoes'),
('saborespeto', 'p-isca-completa', 'Isca de tilápia completa', 76.90, 'porcoes'),
('saborespeto', 'p-salada-m', 'Salada mista (menor)', 44.90, 'porcoes'),
('saborespeto', 'p-salada-i', 'Salada mista (maior)', 64.90, 'porcoes'),
('saborespeto', 'd-agua', 'Água sem gás', 4.00, 'bebidas'),
('saborespeto', 'd-agua-gas', 'Água com gás', 5.00, 'bebidas'),
('saborespeto', 'd-del-valle', 'Suco Del Valle lata', 6.00, 'bebidas'),
('saborespeto', 'd-tonica', 'Água tônica', 7.00, 'bebidas'),
('saborespeto', 'd-h2o', 'H2O', 8.00, 'bebidas'),
('saborespeto', 'd-monster', 'Energético Monster', 13.00, 'bebidas'),
('saborespeto', 'd-limao-gelo', 'Limão e gelo', 2.00, 'bebidas'),
('saborespeto', 'd-laranja-gelo', 'Laranja com gelo', 2.00, 'bebidas'),
('saborespeto', 'd-limao-espremido', 'Limão espremido e gelo', 2.00, 'bebidas');
delete from se_premio where loja = 'saborespeto';
insert into se_premio (loja, id, pontos) values
('saborespeto', 'e-pao-alho', 90),
('saborespeto', 'e-queijo', 100),
('saborespeto', 'e-carne', 120),
('saborespeto', 'p-mandioca-m', 200),
('saborespeto', 'j-1', 250),
('saborespeto', 'p-batata-i', 320);
commit;
