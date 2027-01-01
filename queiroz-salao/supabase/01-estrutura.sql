-- GERADO por montar-sql.mjs a partir do banco do Sabor do Espeto. Não editar à mão.
-- Só cria coisas qs_* / qs_priv / qs-vitrine. Nada da padaria nem das tabelas em uso das casas.

-- ===================== sabor.sql (modelo: casa (programa único)) =====================
-- =====================================================================
--  SABOR DO ESPETO · SALÃO NO SUPABASE
--  Mesmo banco do Sushi Höuze (hz.sql), com prefixo qs_ e sem a parte de delivery.
--  Roda dentro do projeto da padaria SEM tocar em nada dela: só cria tabelas e funções qs_*.
-- =====================================================================
-- =====================================================================
--  SUSHI HÖUZE · SALÃO NO SUPABASE (antes era Firebase)
--  Tudo com prefixo qs_. Não mexe em nenhuma outra tabela do projeto,
--  (a parte de delivery do Sushi Höuze ficou de fora).
--
--  Como o código do salão foi feito para o Firebase (uma "árvore" de dados),
--  a tabela qs_no guarda cada galho de 2 níveis como uma linha:
--    loja = 'sushihouse', caminho = 'pedidos/abc123', valor = { ...o pedido... }
--  O navegador só LÊ qs_no. Toda escrita passa por qs_gravar(), que confere as regras.
-- =====================================================================

create table if not exists qs_no (
  loja text not null,
  caminho text not null,
  colecao text generated always as (split_part(caminho, '/', 1)) stored,
  valor jsonb not null,
  atualizado bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint,
  primary key (loja, caminho)
);
create index if not exists qs_no_colecao on qs_no (loja, colecao);
alter table qs_no enable row level security;
alter table qs_no replica identity full;
drop policy if exists qs_no_ler on qs_no;
-- todos leem a operação do salão (como era no Firebase), menos os cartões fidelidade
create policy qs_no_ler on qs_no for select to anon, authenticated using (colecao <> 'cartoes');

-- PIN de cada pessoa da equipe: ninguém lê, só as funções conferem
create table if not exists qs_segredo (
  loja text not null, uid text not null, pin text, papel text not null, t bigint,
  primary key (loja, uid)
);
alter table qs_segredo enable row level security;

-- aparelhos que ligaram as notificações (endereço do push): ninguém lê, só o servidor
create table if not exists qs_aviso (
  loja text not null, id text not null, valor jsonb not null,
  primary key (loja, id)
);
alter table qs_aviso enable row level security;

-- lojas que podem usar o salão (a de teste serve para os testes automáticos)
create table if not exists qs_loja (
  loja text primary key
);
alter table qs_loja add column if not exists mesas int not null default 12;
alter table qs_loja add column if not exists site text;
alter table qs_loja enable row level security;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'qs_no') then
    alter publication supabase_realtime add table qs_no;
  end if;
end $$;


-- ---------- utilidades ----------
-- grava val dentro de obj no caminho path, criando os níveis que faltarem
create or replace function qs_jset(obj jsonb, path text[], val jsonb) returns jsonb
language plpgsql immutable as $$
declare filho jsonb;
begin
  obj := case when jsonb_typeof(obj) = 'object' then obj else '{}'::jsonb end;
  if cardinality(path) = 1 then
    if val is null or val = 'null'::jsonb then return obj - path[1]; end if;
    return obj || jsonb_build_object(path[1], val);
  end if;
  filho := qs_jset(obj -> path[1], path[2:], val);
  if filho = '{}'::jsonb then return obj - path[1]; end if;
  return obj || jsonb_build_object(path[1], filho);
end $$;

-- ---------- escrita geral do salão ----------
-- p_ops = [{ "c": "pedidos/abc", "v": {...} | null }, ...]  (null = apagar)
-- c com 1 nível troca a coleção inteira; com 2 níveis troca a linha; com mais, só aquele pedaço
create or replace function qs_gravar(p_loja text, p_ops jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  op jsonb; c text; v jsonb; segs text[]; linha text; atual jsonb; k text; x jsonb;
  pode text[] := array['pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','cartoes'];
begin
  if not exists (select 1 from qs_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 400 then raise exception 'pedido inválido'; end if;
  for op in select * from jsonb_array_elements(p_ops) loop
    c := op ->> 'c'; v := op -> 'v';
    if v = 'null'::jsonb then v := null; end if;
    if c is null or c !~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_ -]+)*$' then raise exception 'caminho inválido: %', c; end if;
    if v is not null and length(v::text) > 20000 then raise exception 'valor grande demais'; end if;
    segs := string_to_array(c, '/');
    if not segs[1] = any(pode) then raise exception 'sem permissão: %', segs[1]; end if;

    if cardinality(segs) = 1 then
      delete from qs_no where loja = p_loja and colecao = segs[1];
      if jsonb_typeof(v) = 'object' then
        for k, x in select * from jsonb_each(v) loop
          insert into qs_no (loja, caminho, valor) values (p_loja, segs[1] || '/' || k, x);
        end loop;
      end if;
    elsif cardinality(segs) = 2 then
      if v is null then
        delete from qs_no where loja = p_loja and caminho = c;
      else
        insert into qs_no (loja, caminho, valor) values (p_loja, c, v)
        on conflict (loja, caminho) do update set valor = excluded.valor,
          atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
      end if;
    else
      linha := segs[1] || '/' || segs[2];
      select valor into atual from qs_no where loja = p_loja and caminho = linha for update;
      atual := qs_jset(coalesce(atual, '{}'::jsonb), segs[3:], v);
      if atual = '{}'::jsonb then
        delete from qs_no where loja = p_loja and caminho = linha;
      else
        insert into qs_no (loja, caminho, valor) values (p_loja, linha, atual)
        on conflict (loja, caminho) do update set valor = excluded.valor,
          atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
      end if;
    end if;
  end loop;
end $$;

-- cartão fidelidade: só lê quem sabe a chave do cartão (não dá para listar todos)
create or replace function qs_ler_cartao(p_loja text, p_k text) returns jsonb
language sql security definer set search_path = public stable as $$
  select valor from qs_no where loja = p_loja and caminho = 'cartoes/' || p_k;
$$;

-- ---------- equipe ----------
create or replace function qs_conferir_pin(p_loja text, p_uid text, p_papel text, p_pin text) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from qs_segredo where loja = p_loja and uid = p_uid and papel = p_papel and pin is not null and pin = p_pin);
$$;

-- salvar ou tirar pessoa: só com o PIN do dono como "prova"
create or replace function qs_salvar_pessoa(p_loja text, p_uid text, p_seg jsonb, p_pub jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare pin_dono text;
begin
  if not exists (select 1 from qs_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then raise exception 'pessoa inválida'; end if;
  select pin into pin_dono from qs_segredo where loja = p_loja and uid = 'dono';
  if pin_dono is not null and coalesce(p_seg ->> 'prova', '') <> pin_dono then raise exception 'PIN do dono errado'; end if;
  if (p_seg ->> 'papel') not in ('dono','gerente','garcom','cozinha','fora') then raise exception 'cargo inválido'; end if;
  if p_seg ? 'pin' and (p_seg ->> 'pin') !~ '^[0-9]{4}$' then raise exception 'PIN precisa ter 4 números'; end if;
  insert into qs_segredo (loja, uid, pin, papel, t)
  values (p_loja, p_uid, p_seg ->> 'pin', p_seg ->> 'papel', (p_seg ->> 't')::bigint)
  on conflict (loja, uid) do update set
    pin = case when p_seg ->> 'papel' = 'fora' then null else coalesce(excluded.pin, qs_segredo.pin) end,
    papel = excluded.papel, t = excluded.t;
  if p_pub is null or p_pub = 'null'::jsonb then
    delete from qs_no where loja = p_loja and caminho = 'equipe/' || p_uid;
  else
    insert into qs_no (loja, caminho, valor) values (p_loja, 'equipe/' || p_uid, p_pub)
    on conflict (loja, caminho) do update set valor = excluded.valor,
      atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
  end if;
end $$;

-- ---------- notificações ----------
create or replace function qs_aviso_gravar(p_loja text, p_id text, p_valor jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from qs_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if p_id !~ '^[A-Za-z0-9_-]{4,80}$' or length(coalesce(p_valor::text, '')) > 4000 then raise exception 'aviso inválido'; end if;
  if p_valor is null or p_valor = 'null'::jsonb then delete from qs_aviso where loja = p_loja and id = p_id;
  else insert into qs_aviso values (p_loja, p_id, p_valor) on conflict (loja, id) do update set valor = excluded.valor; end if;
end $$;

grant select on public.qs_no to anon, authenticated;
grant all on public.qs_no, public.qs_segredo, public.qs_aviso, public.qs_loja to service_role;
grant execute on function qs_gravar(text, jsonb), qs_ler_cartao(text, text), qs_conferir_pin(text, text, text, text),
  qs_salvar_pessoa(text, text, jsonb, jsonb), qs_aviso_gravar(text, text, jsonb) to anon, authenticated;
revoke execute on function qs_jset(jsonb, text[], jsonb) from anon, authenticated, public;


-- (lojas e PINs iniciais: ver 02-lojas-previa.sql)


-- ===================== vitrine.sql (modelo: casa (programa único)) =====================
-- Vitrine do tablet do casa (programa único): fotos e vídeos que o dono sobe pelo painel.
-- Tudo com prefixo qs_ / qs-vitrine: não mexe em nada da padaria.

-- chave secreta da pasta de envio (só o dono, com o PIN, recebe)
create table if not exists qs_vitrine_chave (
  loja text primary key references qs_loja(loja) on delete cascade,
  chave text not null default replace(gen_random_uuid()::text, '-', '')
);
alter table qs_vitrine_chave enable row level security;
revoke all on qs_vitrine_chave from anon, authenticated;

-- o dono confirma o PIN e recebe a chave da pasta de envio
create or replace function qs_vitrine_chave(p_loja text, p_pin text) returns text
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not exists (select 1 from qs_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  insert into qs_vitrine_chave (loja) values (p_loja) on conflict (loja) do nothing;
  select chave into k from qs_vitrine_chave where loja = p_loja;
  return k;
end $$;

-- o dono grava a lista da vitrine (ordem, foto ou vídeo, prato ligado)
create or replace function qs_vitrine_gravar(p_loja text, p_pin text, p_lista jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from qs_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) > 60 or length(p_lista::text) > 20000 then
    raise exception 'lista inválida';
  end if;
  insert into qs_no (loja, caminho, valor) values (p_loja, 'vitrine/lista', jsonb_build_object('itens', p_lista, 't', (extract(epoch from clock_timestamp()) * 1000)::bigint))
  on conflict (loja, caminho) do update set valor = excluded.valor,
    atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
end $$;

-- envio de arquivo: só na pasta <loja>/<chave>/...
create or replace function qs_vitrine_pode(p_nome text) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from qs_vitrine_chave
    where loja = (storage.foldername(p_nome))[1] and chave = (storage.foldername(p_nome))[2]
  );
$$;

grant execute on function qs_vitrine_chave(text, text), qs_vitrine_gravar(text, text, jsonb), qs_vitrine_pode(text) to anon, authenticated;

-- balde público (leitura livre), até 60 MB por arquivo, só foto e vídeo
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('qs-vitrine', 'qs-vitrine', true, 62914560,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;

create policy qs_vitrine_subir on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'qs-vitrine' and public.qs_vitrine_pode(name));
create policy qs_vitrine_ver on storage.objects for select to anon, authenticated
  using (bucket_id = 'qs-vitrine' and public.qs_vitrine_pode(name));
create policy qs_vitrine_apagar on storage.objects for delete to anon, authenticated
  using (bucket_id = 'qs-vitrine' and public.qs_vitrine_pode(name));

-- fotos e vídeos de cada prato (vitrine/pratos) e lista do tablet (vitrine/lista): só o dono grava, com o PIN
create or replace function qs_midia_gravar(p_loja text, p_pin text, p_chave text, p_valor jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from qs_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  if p_chave not in ('pratos', 'lista', 'promos') then raise exception 'chave inválida'; end if;
  if p_valor is null or jsonb_typeof(p_valor) <> 'object' or length(p_valor::text) > 30000 then raise exception 'valor inválido'; end if;
  insert into qs_no (loja, caminho, valor) values (p_loja, 'vitrine/' || p_chave, p_valor)
  on conflict (loja, caminho) do update set valor = excluded.valor,
    atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
end $$;
grant execute on function qs_midia_gravar(text, text, text, jsonb) to anon, authenticated;
update storage.buckets set file_size_limit = 52428800 where id = 'qs-vitrine';


-- ===================== fiscal.sql (modelo: casa (programa único)) =====================
-- dados da nota fiscal do casa (programa único): fora da tabela pública, só o dono lê e grava com o PIN
create table if not exists qs_fiscal (
  loja text primary key references qs_loja(loja) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint
);
alter table qs_fiscal enable row level security;
revoke all on qs_fiscal from anon, authenticated;
create or replace function qs_fiscal_ler(p_loja text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  if not exists (select 1 from qs_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  return coalesce((select dados from qs_fiscal where loja = p_loja), '{}'::jsonb);
end $$;
create or replace function qs_fiscal_gravar(p_loja text, p_pin text, p_dados jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from qs_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  if jsonb_typeof(p_dados) <> 'object' or length(p_dados::text) > 8000 then raise exception 'dados inválidos'; end if;
  insert into qs_fiscal (loja, dados) values (p_loja, p_dados)
  on conflict (loja) do update set dados = excluded.dados, atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
end $$;
grant execute on function qs_fiscal_ler(text, text), qs_fiscal_gravar(text, text, jsonb) to anon, authenticated;
grant all on qs_fiscal to service_role;


-- ===================== seguranca.sql (modelo: casa (programa único)) =====================
-- =====================================================================
--  SABOR DO ESPETO · SEGURANÇA E LGPD (22/12/2026)
--  Roda depois de sabor.sql, vitrine.sql e fiscal.sql. Só cria e troca coisas qs_* / qs_priv.
--  Não toca em nenhuma tabela, função ou dado da padaria.
--
--  O que muda:
--   * Equipe entra com PIN e recebe uma SESSÃO (token). PIN guardado embaralhado (bcrypt),
--     com trava depois de 5 erros (15 min, dobrando a cada nova rodada, até 24 h).
--   * qs_gravar: sem sessão (cliente na mesa) só cria pedido, chamado e solicitação NOVOS,
--     com preço e nome do item vindos do servidor (qs_preco), e só cancela chamado aberto.
--     Pontos, prêmios, contas, esgotados e apagar coisas: só a equipe, com sessão.
--   * Cartão do clube: chave = HMAC(celular, segredo do servidor) — não dá mais para
--     descobrir o celular pela chave. Cada celular recebe um segredo próprio (s) para ler
--     o próprio cartão. O celular completo NÃO é guardado (só com aceite de promoções).
--   * O que todo mundo lê (qs_no) não tem mais os 4 últimos dígitos e leva só o primeiro nome.
--     Nome completo e final do celular: só a equipe, com sessão (qs_nomes).
--   * Funções do dono (nota fiscal, fotos e vídeos, equipe) pedem sessão de dono + PIN.
--   * Registro de acessos (qs_log) e limpeza automática de dados antigos.
-- =====================================================================

create schema if not exists qs_priv;
revoke all on schema qs_priv from public, anon, authenticated;

-- ---------- tabelas fechadas (ninguém de fora lê; só as funções) ----------
create table if not exists qs_pimenta (
  loja text primary key references qs_loja(loja) on delete cascade,
  segredo text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
create table if not exists qs_sessao (
  token_hash text primary key,
  loja text not null, uid text not null, papel text not null, tela text not null,
  criado bigint not null, expira bigint not null
);
create index if not exists qs_sessao_uid on qs_sessao (loja, uid);
create table if not exists qs_trava (
  loja text not null, uid text not null, falhas int not null default 0, ate bigint not null default 0,
  primary key (loja, uid)
);
create table if not exists qs_limite (
  loja text not null, chave text not null, janela bigint not null, n int not null default 0,
  primary key (loja, chave)
);
create table if not exists qs_log (
  id bigserial primary key, loja text not null, quando timestamptz not null default now(),
  quem text, acao text not null, detalhe text
);
create index if not exists qs_log_loja on qs_log (loja, quando desc);
create table if not exists qs_cartao_seg (
  loja text not null, k text not null,
  segredos text[] not null default '{}',      -- sha256 dos segredos dos celulares (até 5)
  tel text,                                   -- só existe se o cliente aceitou promoções
  primary key (loja, k)
);
create table if not exists qs_preco (
  loja text not null, id text not null, nome text not null, preco numeric(10,2) not null, area text not null,
  primary key (loja, id)
);
create table if not exists qs_premio (
  loja text not null, id text not null, pontos int not null check (pontos > 0),
  primary key (loja, id)
);
alter table qs_loja add column if not exists validade_dias int not null default 90;

do $$ declare t text; begin
  foreach t in array array['qs_pimenta','qs_sessao','qs_trava','qs_limite','qs_log','qs_cartao_seg','qs_preco','qs_premio'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
revoke all on public.qs_segredo, public.qs_aviso, public.qs_loja from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.qs_no from anon, authenticated;
grant select on public.qs_no to anon, authenticated;
grant usage, select on sequence qs_log_id_seq to service_role;
insert into qs_pimenta (loja) select loja from qs_loja on conflict do nothing;

-- PIN embaralhado (bcrypt): troca o texto puro pelo hash e apaga o texto puro
alter table qs_segredo add column if not exists pin_hash text;
update qs_segredo set pin_hash = extensions.crypt(pin, extensions.gen_salt('bf', 8)), pin = null where pin is not null;
alter table qs_segredo add column if not exists padrao boolean not null default false;
update qs_segredo set padrao = true where uid in ('dono','g1','c1') and t = 1;

-- todo mundo lê só as coleções da operação do salão (não lê cartões nem nada novo)
drop policy if exists qs_no_ler on qs_no;
create policy qs_no_ler on qs_no for select to anon, authenticated
  using (colecao in ('pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','equipe','vitrine'));

-- ---------- utilidades internas (fora da API) ----------
create or replace function qs_priv.agora() returns bigint language sql volatile as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

create or replace function qs_priv.sha(p text) returns text language sql immutable as $$
  select encode(extensions.digest(coalesce(p, ''), 'sha256'), 'hex') $$;

create or replace function qs_priv.log(p_loja text, p_quem text, p_acao text, p_det text default null) returns void
language sql as $$ insert into public.qs_log (loja, quem, acao, detalhe) values (p_loja, p_quem, p_acao, left(p_det, 300)) $$;

-- sessão válida -> (uid, papel, tela); senão nada
create or replace function qs_priv.sessao(p_loja text, p_token text)
returns table (uid text, papel text, tela text) language sql stable as $$
  select s.uid, s.papel, s.tela from public.qs_sessao s
  where p_token is not null and length(p_token) between 40 and 100
    and s.token_hash = qs_priv.sha(p_token) and s.loja = p_loja and s.expira > qs_priv.agora()
$$;

-- limite por janela de tempo: devolve false se passou de p_max nesta janela (e não conta)
create or replace function qs_priv.limite(p_loja text, p_chave text, p_max int, p_janela_ms bigint) returns boolean
language plpgsql as $$
declare j bigint := (qs_priv.agora() / p_janela_ms) * p_janela_ms; atual int;
begin
  insert into public.qs_limite (loja, chave, janela, n) values (p_loja, p_chave, j, 0)
  on conflict (loja, chave) do update set n = case when qs_limite.janela = j then qs_limite.n else 0 end, janela = j
  returning n into atual;
  if atual >= p_max then return false; end if;
  update public.qs_limite set n = n + 1 where loja = p_loja and chave = p_chave;
  return true;
end $$;

-- só o primeiro nome, sem caracteres que viram HTML
create or replace function qs_priv.primeiro(p text) returns text language sql immutable as $$
  select nullif(left(split_part(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[<>&"''`\\]', '', 'g'), '\s+', ' ', 'g')), ' ', 1), 20), '') $$;
create or replace function qs_priv.nome_limpo(p text) returns text language sql immutable as $$
  select nullif(left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[<>&"''`\\]', '', 'g'), '\s+', ' ', 'g')), 30), '') $$;
create or replace function qs_priv.comparavel(p text) returns text language sql immutable as $$
  select lower(translate(coalesce(qs_priv.primeiro(p), ''), 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ', 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')) $$;
create or replace function qs_priv.texto(p jsonb, n int) returns text language sql immutable as $$
  select case when jsonb_typeof(p) = 'string' then nullif(left(p #>> '{}', n), '') else null end $$;

-- chave do cartão: HMAC do celular com o segredo do servidor (32 hex)
create or replace function qs_priv.chave_cel(p_loja text, p_dig text) returns text language sql stable as $$
  select left(encode(extensions.hmac(p_loja || ':' || p_dig, (select segredo from public.qs_pimenta where loja = p_loja), 'sha256'), 'hex'), 32) $$;

-- o celular deste segredo é dono deste cartão?
create or replace function qs_priv.dono_cartao(p_loja text, p_k text, p_s text) returns boolean language sql stable as $$
  select p_k is not null and p_s is not null and length(p_s) between 32 and 100 and exists (
    select 1 from public.qs_cartao_seg where loja = p_loja and k = p_k and qs_priv.sha(p_s) = any(segredos)) $$;

-- tira do que todo mundo lê: final do celular, segredo; nome vira só o primeiro nome
create or replace function qs_priv.publico(v jsonb) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(v) <> 'object' then v
    else (v - 'final' - 's' - 'tel' - 'celular') || case when v ? 'cliente' then jsonb_build_object('cliente', qs_priv.primeiro(v ->> 'cliente')) else '{}'::jsonb end
  end $$;

-- fidmesa/<mesa> guarda { chaveDoCartao: {...} }: limpa cada um
create or replace function qs_priv.publico_col(p_col text, v jsonb) returns jsonb language sql immutable as $$
  select case when p_col = 'fidmesa' and jsonb_typeof(v) = 'object'
    then coalesce((select jsonb_object_agg(key, qs_priv.publico(value)) from jsonb_each(v)), '{}'::jsonb)
    else qs_priv.publico(v) end $$;

create or replace function qs_priv.mesa_ok(p_loja text, p jsonb) returns text language plpgsql stable as $$
declare m text := p #>> '{}'; n int;
begin
  if m is null or m !~ '^[0-9]{1,3}$' then raise exception 'mesa inválida'; end if;
  n := m::int;
  if n < 1 or n > (select mesas from public.qs_loja where loja = p_loja) then raise exception 'mesa inválida'; end if;
  return n::text;
end $$;

-- itens que o cliente mandou: preço e nome sempre do servidor
create or replace function qs_priv.itens_ok(p_loja text, p jsonb, out itens jsonb, out area text) language plpgsql stable as $$
declare i jsonb; pr record; q int; o text;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) < 1 or jsonb_array_length(p) > 40 then raise exception 'itens inválidos'; end if;
  itens := '[]'::jsonb;
  for i in select * from jsonb_array_elements(p) loop
    select * into pr from public.qs_preco where loja = p_loja and id = i ->> 'id';
    if not found then raise exception 'item fora do cardápio: %', left(i ->> 'id', 40); end if;
    if exists (select 1 from public.qs_no where loja = p_loja and caminho = 'esgotados/' || pr.id and valor = 'true'::jsonb) then
      raise exception 'item esgotado: %', pr.nome; end if;
    q := case when jsonb_typeof(i -> 'qtd') = 'number' then floor((i ->> 'qtd')::numeric)::int else 0 end;
    if q < 1 or q > 50 then raise exception 'quantidade inválida'; end if;
    if area is null then area := pr.area; elsif area <> pr.area then raise exception 'itens de áreas diferentes'; end if;
    o := qs_priv.texto(i -> 'obs', 140);
    itens := itens || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', pr.id, 'nome', pr.nome, 'preco', pr.preco, 'qtd', q,
      'obs', o, 'sug', case when (i -> 'sug') = 'true'::jsonb then true end)));
  end loop;
end $$;

-- comanda do cliente: só vale com o segredo do celular; devolve (k, primeiro nome)
create or replace function qs_priv.comanda_ok(p_loja text, v jsonb, out k text, out cliente text) language plpgsql stable as $$
begin
  if v ? 'comanda' and jsonb_typeof(v -> 'comanda') = 'string' then
    k := v ->> 'comanda';
    if not qs_priv.dono_cartao(p_loja, k, v ->> 's') then raise exception 'comanda inválida: abra a comanda de novo'; end if;
    select qs_priv.primeiro(valor ->> 'nome') into cliente from public.qs_no where loja = p_loja and caminho = 'cartoes/' || k;
  end if;
end $$;

-- o que o cliente (sem sessão) pode criar: pedido, chamado ou solicitação nova
create or replace function qs_priv.novo_do_cliente(p_loja text, p_col text, v jsonb) returns jsonb language plpgsql as $$
declare m text; it record; cm record; r jsonb; tipo text; pg text; fp jsonb; x jsonb;
begin
  if jsonb_typeof(v) <> 'object' then raise exception 'valor inválido'; end if;
  m := qs_priv.mesa_ok(p_loja, v -> 'mesa');
  select * into cm from qs_priv.comanda_ok(p_loja, v);
  -- até 40 envios por mesa a cada 10 minutos (pedido falso em massa)
  if not qs_priv.limite(p_loja, 'mesa:' || m, 40, 600000) then raise exception 'muitos envios nesta mesa, chame o garçom'; end if;
  if p_col in ('pedidos', 'solicitacoes') then
    select * into it from qs_priv.itens_ok(p_loja, v -> 'itens');
    r := jsonb_build_object('mesa', m, 'itens', it.itens, 'criado', qs_priv.agora());
    if p_col = 'pedidos' then
      r := r || jsonb_build_object('area', it.area, 'origem', 'mesa', 'status', 'novo', 'pago', false);
    else
      r := r || jsonb_build_object('status', 'aberto') || jsonb_strip_nulls(jsonb_build_object('obs', qs_priv.texto(v -> 'obs', 140)));
    end if;
  else -- chamados
    tipo := v ->> 'tipo';
    if tipo not in ('garcom', 'conta') then raise exception 'chamado inválido'; end if;
    r := jsonb_build_object('mesa', m, 'tipo', tipo, 'status', 'aberto', 'criado', qs_priv.agora());
    if tipo = 'garcom' then r := r || jsonb_strip_nulls(jsonb_build_object('motivo', qs_priv.texto(v -> 'motivo', 60))); end if;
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

revoke all on all functions in schema qs_priv from public, anon, authenticated;

-- ---------- escrita geral do salão ----------
-- p_ops = [{ "c": "pedidos/abc", "v": {...} | null }, ...]  (null = apagar)
drop function if exists public.qs_gravar(text, jsonb);
create or replace function public.qs_gravar(p_loja text, p_ops jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  op jsonb; c text; v jsonb; segs text[]; linha text; atual jsonb; k text; x jsonb; ses record;
  pode text[] := array['pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','cartoes'];
  publicas text[] := array['pedidos','chamados','contas','solicitacoes','fidmesa'];
begin
  if not exists (select 1 from qs_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 400 then raise exception 'pedido inválido'; end if;
  select * into ses from qs_priv.sessao(p_loja, p_token);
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
        if exists (select 1 from qs_no where loja = p_loja and caminho = c) then raise exception 'sem permissão'; end if;
        insert into qs_no (loja, caminho, valor) values (p_loja, c, qs_priv.novo_do_cliente(p_loja, segs[1], v));
      elsif cardinality(segs) = 2 and segs[1] = 'chamados' and v is null then
        delete from qs_no where loja = p_loja and caminho = c and valor ->> 'status' = 'aberto';
      else
        raise exception 'sem permissão';
      end if;
      continue;
    end if;

    -- EQUIPE (com sessão). Cozinha só mexe nos pedidos e no que acabou.
    if ses.papel = 'cozinha' and segs[1] not in ('pedidos', 'esgotados') then raise exception 'sem permissão'; end if;
    if cardinality(segs) = 1 and ses.papel <> 'dono' then raise exception 'sem permissão'; end if;
    if segs[1] = any(publicas) then
      if cardinality(segs) = 2 then v := qs_priv.publico_col(segs[1], v);
      elsif cardinality(segs) = 3 and segs[1] <> 'fidmesa' and segs[3] in ('final', 's', 'tel', 'celular') then continue;
      elsif cardinality(segs) = 3 and segs[3] = 'cliente' and v is not null then v := to_jsonb(qs_priv.primeiro(v #>> '{}'));
      elsif cardinality(segs) = 3 and segs[1] = 'fidmesa' then v := qs_priv.publico(v);
      elsif cardinality(segs) = 4 and segs[1] = 'fidmesa' and segs[4] in ('final', 's', 'tel', 'celular') then continue;
      elsif cardinality(segs) = 4 and segs[1] = 'fidmesa' and segs[4] = 'nome' and v is not null then v := to_jsonb(qs_priv.primeiro(v #>> '{}'));
      end if;
    end if;

    if cardinality(segs) = 1 then
      delete from qs_no where loja = p_loja and colecao = segs[1];
      if jsonb_typeof(v) = 'object' then
        for k, x in select * from jsonb_each(v) loop
          insert into qs_no (loja, caminho, valor) values (p_loja, segs[1] || '/' || k, case when segs[1] = any(publicas) then qs_priv.publico_col(segs[1], x) else x end);
        end loop;
      end if;
    elsif cardinality(segs) = 2 then
      if v is null then
        delete from qs_no where loja = p_loja and caminho = c;
      else
        insert into qs_no (loja, caminho, valor) values (p_loja, c, v)
        on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qs_priv.agora();
      end if;
    else
      linha := segs[1] || '/' || segs[2];
      select valor into atual from qs_no where loja = p_loja and caminho = linha for update;
      atual := qs_jset(coalesce(atual, '{}'::jsonb), segs[3:], v);
      if atual = '{}'::jsonb then
        delete from qs_no where loja = p_loja and caminho = linha;
      else
        insert into qs_no (loja, caminho, valor) values (p_loja, linha, atual)
        on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qs_priv.agora();
      end if;
    end if;
  end loop;
end $$;

-- ---------- equipe: entrar e sair ----------
drop function if exists public.qs_conferir_pin(text, text, text, text);
create or replace function public.qs_entrar(p_loja text, p_uid text, p_tela text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare seg record; tr record; tok text; agora bigint := qs_priv.agora(); bloq bigint;
  podem jsonb := '{"garcom":["garcom","gerente","dono"],"cozinha":["cozinha","gerente","dono"],"dono":["dono","gerente"]}';
begin
  if p_tela not in ('garcom', 'cozinha', 'dono') or p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then return jsonb_build_object('erro', 'pedido'); end if;
  select * into tr from qs_trava where loja = p_loja and uid = p_uid;
  if tr.ate > agora then return jsonb_build_object('erro', 'travado', 'ate', tr.ate); end if;
  select * into seg from qs_segredo where loja = p_loja and uid = p_uid;
  if seg.pin_hash is null or p_pin is null or p_pin !~ '^[0-9]{4,6}$' or extensions.crypt(p_pin, seg.pin_hash) <> seg.pin_hash
     or not (podem -> p_tela) ? seg.papel then
    if seg.uid is null then return jsonb_build_object('erro', 'pin'); end if;
    insert into qs_trava (loja, uid, falhas, ate) values (p_loja, p_uid, 1, 0)
    on conflict (loja, uid) do update set falhas = qs_trava.falhas + 1 returning * into tr;
    if tr.falhas % 5 = 0 then
      bloq := agora + least(86400000, 900000 * (2 ^ (tr.falhas / 5 - 1))::bigint);
      update qs_trava set ate = bloq where loja = p_loja and uid = p_uid;
      perform qs_priv.log(p_loja, p_uid, 'travado', p_tela || ' · ' || tr.falhas || ' erros');
      return jsonb_build_object('erro', 'travado', 'ate', bloq);
    end if;
    perform qs_priv.log(p_loja, p_uid, 'pin errado', p_tela);
    return jsonb_build_object('erro', 'pin', 'restam', 5 - tr.falhas % 5);
  end if;
  delete from qs_trava where loja = p_loja and uid = p_uid;
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  delete from qs_sessao where expira < agora;
  insert into qs_sessao values (qs_priv.sha(tok), p_loja, p_uid, seg.papel, p_tela, agora,
    agora + case when p_tela = 'dono' then 12 * 3600000 else 30 * 86400000::bigint end);
  perform qs_priv.log(p_loja, p_uid, 'entrou', p_tela);
  -- limpeza de dados antigos, no máximo 1 vez por hora
  if qs_priv.limite(p_loja, 'limpeza', 1, 3600000) then perform qs_priv.limpar(p_loja); end if;
  return jsonb_build_object('token', tok, 'papel', seg.papel, 'padrao', seg.padrao);
end $$;

create or replace function public.qs_sair(p_loja text, p_token text) returns void
language sql security definer set search_path = public as $$
  delete from qs_sessao where loja = p_loja and token_hash = qs_priv.sha(p_token) $$;

-- sessão de dono + PIN do dono (para nota fiscal, fotos, equipe)
create or replace function qs_priv.dono_ok(p_loja text, p_token text, p_pin text) returns boolean language plpgsql stable as $$
declare ses record;
begin
  select * into ses from qs_priv.sessao(p_loja, p_token);
  if ses.papel is distinct from 'dono' then raise exception 'entre de novo no painel do dono'; end if;
  return exists (select 1 from public.qs_segredo where loja = p_loja and uid = ses.uid and papel = 'dono' and pin_hash is not null
    and p_pin ~ '^[0-9]{4,6}$' and extensions.crypt(p_pin, pin_hash) = pin_hash);
end $$;
revoke all on function qs_priv.dono_ok(text, text, text) from public, anon, authenticated;

-- salvar ou tirar pessoa: sessão de dono + PIN do dono como prova
drop function if exists public.qs_salvar_pessoa(text, text, jsonb, jsonb);
create or replace function public.qs_salvar_pessoa(p_loja text, p_uid text, p_seg jsonb, p_pub jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare novo text := p_seg ->> 'pin'; ses record;
begin
  if not exists (select 1 from qs_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then raise exception 'pessoa inválida'; end if;
  if exists (select 1 from qs_segredo where loja = p_loja and papel = 'dono' and pin_hash is not null)
     and not qs_priv.dono_ok(p_loja, p_token, p_seg ->> 'prova') then raise exception 'PIN do dono errado'; end if;
  if (p_seg ->> 'papel') not in ('dono','gerente','garcom','cozinha','fora') then raise exception 'cargo inválido'; end if;
  if novo is not null and novo !~ '^[0-9]{4,6}$' then raise exception 'PIN precisa ter 4 números'; end if;
  if novo in ('0000','1111','2222','3333','4444','5555','6666','7777','8888','9999','1234','4321','1212','0123','2580') then
    raise exception 'PIN fácil demais, escolha outro'; end if;
  insert into qs_segredo (loja, uid, pin_hash, papel, t, padrao)
  values (p_loja, p_uid, case when novo is not null then extensions.crypt(novo, extensions.gen_salt('bf', 8)) end, p_seg ->> 'papel', (p_seg ->> 't')::bigint, false)
  on conflict (loja, uid) do update set
    pin_hash = case when p_seg ->> 'papel' = 'fora' then null else coalesce(excluded.pin_hash, qs_segredo.pin_hash) end,
    padrao = case when novo is not null then false else qs_segredo.padrao end,
    papel = excluded.papel, t = excluded.t;
  -- mudou a pessoa: os aparelhos dela saem (menos o deste dono, se for ele mesmo)
  select * into ses from qs_priv.sessao(p_loja, p_token);
  delete from qs_sessao where loja = p_loja and uid = p_uid and token_hash <> qs_priv.sha(coalesce(p_token, ''));
  if p_seg ->> 'papel' = 'fora' then delete from qs_sessao where loja = p_loja and uid = p_uid; end if;
  perform qs_priv.log(p_loja, ses.uid, 'equipe', p_uid || ' -> ' || (p_seg ->> 'papel') || case when novo is not null then ' (PIN novo)' else '' end);
  if p_pub is null or p_pub = 'null'::jsonb then
    delete from qs_no where loja = p_loja and caminho = 'equipe/' || p_uid;
  else
    insert into qs_no (loja, caminho, valor) values (p_loja, 'equipe/' || p_uid,
      jsonb_build_object('nome', qs_priv.nome_limpo(p_pub ->> 'nome'), 'papel', p_pub ->> 'papel', 't', p_pub -> 't'))
    on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qs_priv.agora();
  end if;
end $$;

-- ---------- notificações: só aparelho da equipe registra ----------
drop function if exists public.qs_aviso_gravar(text, text, jsonb);
create or replace function public.qs_aviso_gravar(p_loja text, p_id text, p_valor jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare ses record;
begin
  select * into ses from qs_priv.sessao(p_loja, p_token);
  if ses.uid is null then raise exception 'entre de novo'; end if;
  if p_id !~ '^[A-Za-z0-9_-]{4,80}$' or length(coalesce(p_valor::text, '')) > 4000 then raise exception 'aviso inválido'; end if;
  if p_valor is null or p_valor = 'null'::jsonb then delete from qs_aviso where loja = p_loja and id = p_id;
  else
    if (p_valor ->> 'papel') not in ('garcom', 'cozinha') then raise exception 'aviso inválido'; end if;
    insert into qs_aviso values (p_loja, p_id, p_valor || jsonb_build_object('uid', ses.uid)) on conflict (loja, id) do update set valor = excluded.valor;
  end if;
end $$;

-- ---------- funções do dono: agora pedem sessão de dono + PIN ----------
drop function if exists public.qs_fiscal_ler(text, text);
create or replace function public.qs_fiscal_ler(p_loja text, p_pin text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not qs_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  perform qs_priv.log(p_loja, (select uid from qs_priv.sessao(p_loja, p_token)), 'viu dados fiscais');
  return coalesce((select dados from qs_fiscal where loja = p_loja), '{}'::jsonb);
end $$;
drop function if exists public.qs_fiscal_gravar(text, text, jsonb);
create or replace function public.qs_fiscal_gravar(p_loja text, p_pin text, p_dados jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not qs_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if jsonb_typeof(p_dados) <> 'object' or length(p_dados::text) > 8000 then raise exception 'dados inválidos'; end if;
  insert into qs_fiscal (loja, dados) values (p_loja, p_dados)
  on conflict (loja) do update set dados = excluded.dados, atualizado = qs_priv.agora();
  perform qs_priv.log(p_loja, (select uid from qs_priv.sessao(p_loja, p_token)), 'mudou dados fiscais');
end $$;
drop function if exists public.qs_vitrine_chave(text, text);
create or replace function public.qs_vitrine_chave(p_loja text, p_pin text, p_token text default null) returns text
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not qs_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  insert into qs_vitrine_chave (loja) values (p_loja) on conflict (loja) do nothing;
  select chave into k from qs_vitrine_chave where loja = p_loja;
  return k;
end $$;
drop function if exists public.qs_vitrine_gravar(text, text, jsonb);
create or replace function public.qs_vitrine_gravar(p_loja text, p_pin text, p_lista jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not qs_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) > 60 or length(p_lista::text) > 20000 then raise exception 'lista inválida'; end if;
  insert into qs_no (loja, caminho, valor) values (p_loja, 'vitrine/lista', jsonb_build_object('itens', p_lista, 't', qs_priv.agora()))
  on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qs_priv.agora();
end $$;
drop function if exists public.qs_midia_gravar(text, text, text, jsonb);
create or replace function public.qs_midia_gravar(p_loja text, p_pin text, p_chave text, p_valor jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not qs_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if p_chave not in ('pratos', 'lista', 'promos') then raise exception 'chave inválida'; end if;
  if p_valor is null or jsonb_typeof(p_valor) <> 'object' or length(p_valor::text) > 30000 then raise exception 'valor inválido'; end if;
  insert into qs_no (loja, caminho, valor) values (p_loja, 'vitrine/' || p_chave, p_valor)
  on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qs_priv.agora();
end $$;

-- ---------- clube de pontos ----------
-- celular num formato só: DDD + número, com o 9 na frente do celular (11 dígitos).
-- Aceita com ou sem +55, com ou sem DDD (sem DDD = 34, Frutal), com ou sem o 9, com 0 na frente,
-- com espaço, traço e parênteses. Assim o mesmo número sempre acha o mesmo cartão.
create or replace function qs_priv.cel_normal(p_tel text) returns text language plpgsql immutable as $$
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
create or replace function qs_priv.chaves_antigas(p_loja text, p_dig text) returns text[] language sql stable as $$
  with f(d) as (select p_dig union select left(p_dig, 2) || substr(p_dig, 4) where length(p_dig) = 11),
  k(x) as (select qs_priv.chave_cel(p_loja, d) from f
    union select left(encode(extensions.digest(convert_to(p_loja || ':' || d, 'utf8'), 'sha256'), 'hex'), 32) from f)
  select coalesce(array_agg(x), '{}') from k where x <> qs_priv.chave_cel(p_loja, p_dig) $$;

-- abrir a comanda / entrar no clube com nome e celular. Devolve a chave e o segredo deste celular.
-- A comanda abre com ou sem aceite de promoções: a caixa só decide se o número fica guardado para promoções.
create or replace function public.qs_cartao_abrir(p_loja text, p_nome text, p_tel text, p_promo boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare dig text := qs_priv.cel_normal(p_tel); nm text := qs_priv.nome_limpo(p_nome);
  v_k text; c jsonb; s text; agora bigint := qs_priv.agora(); ant record; dono text;
begin
  if not exists (select 1 from qs_loja where loja = p_loja) then return jsonb_build_object('erro', 'loja'); end if;
  if dig is null then return jsonb_build_object('erro', 'Confira o celular. Pode ser com ou sem DDD'); end if;
  if nm is null or length(nm) < 2 then return jsonb_build_object('erro', 'Digite o seu nome'); end if;
  if not qs_priv.limite(p_loja, 'abrir', 60, 60000) then return jsonb_build_object('erro', 'Muita gente entrando agora. Tente de novo em 1 minuto'); end if;
  v_k := qs_priv.chave_cel(p_loja, dig);
  if not qs_priv.limite(p_loja, 'abrir:' || v_k, 8, 3600000) then return jsonb_build_object('erro', 'Muitas tentativas com este celular. Chame o garçom'); end if;
  select valor into c from qs_no where loja = p_loja and caminho = 'cartoes/' || v_k;
  -- dono do número: o nome do cartão atual ou, se ainda não tem, o do cartão antigo
  dono := coalesce(c ->> 'nome', (select valor ->> 'nome' from qs_no where loja = p_loja
    and caminho = any(select 'cartoes/' || x from unnest(qs_priv.chaves_antigas(p_loja, dig)) x) order by atualizado desc limit 1));
  if dono is not null and qs_priv.comparavel(dono) <> qs_priv.comparavel(nm) then
    -- não mostra o nome de quem já tem cartão neste celular
    return jsonb_build_object('erro', 'Este celular já tem cartão com outro nome. Use o mesmo primeiro nome ou chame o garçom');
  end if;
  -- cartões antigos do mesmo número: os pontos e as visitas vêm para o cartão de agora
  for ant in select caminho, valor from qs_no where loja = p_loja
      and caminho = any(select 'cartoes/' || x from unnest(qs_priv.chaves_antigas(p_loja, dig)) x) for update loop
    if qs_priv.comparavel(ant.valor ->> 'nome') <> qs_priv.comparavel(dono) then continue; end if;
    if c is null then
      c := (ant.valor - 'promo' - 'promoEm') || jsonb_build_object('final', right(dig, 4));
    else
      c := c || jsonb_build_object(
        'pontos', coalesce((c ->> 'pontos')::numeric, 0) + coalesce((ant.valor ->> 'pontos')::numeric, 0),
        'visitas', coalesce((c ->> 'visitas')::int, 0) + coalesce((ant.valor ->> 'visitas')::int, 0),
        'tSelo', greatest(coalesce((c ->> 'tSelo')::bigint, 0), coalesce((ant.valor ->> 'tSelo')::bigint, 0)),
        'criado', least(coalesce((c ->> 'criado')::bigint, agora), coalesce((ant.valor ->> 'criado')::bigint, agora)));
    end if;
    delete from qs_no where loja = p_loja and caminho = ant.caminho;
    delete from qs_cartao_seg where loja = p_loja and k = substr(ant.caminho, 9);
  end loop;
  if c is null then
    c := jsonb_build_object('nome', nm, 'final', right(dig, 4), 'pontos', 0, 'visitas', 0, 'tSelo', 0, 'criado', agora, 'avisoEm', agora);
  end if;
  insert into qs_no (loja, caminho, valor) values (p_loja, 'cartoes/' || v_k, c) on conflict (loja, caminho) do nothing;
  -- promoções: só com o aceite (caixa desmarcada por padrão). Sem aceite, o celular não fica guardado.
  if p_promo then c := c || jsonb_build_object('promo', true, 'promoEm', agora);
  elsif (c ->> 'promo') = 'true' then c := c || jsonb_build_object('promo', false, 'promoEm', agora);
  end if;
  update qs_no set valor = c, atualizado = agora where loja = p_loja and caminho = 'cartoes/' || v_k;
  s := encode(extensions.gen_random_bytes(24), 'hex');
  insert into qs_cartao_seg as cs (loja, k, segredos, tel) values (p_loja, v_k, array[qs_priv.sha(s)], case when p_promo then dig end)
  on conflict (loja, k) do update set segredos = (array[qs_priv.sha(s)] || cs.segredos)[1:5],
    tel = case when p_promo then dig else null end;
  return jsonb_build_object('k', v_k, 's', s, 'nome', c ->> 'nome', 'final', c ->> 'final', 'promo', coalesce((c ->> 'promo')::boolean, false));
end $$;

-- ler um cartão: só o próprio celular (segredo) ou a equipe (sessão)
drop function if exists public.qs_ler_cartao(text, text);
create or replace function public.qs_ler_cartao(p_loja text, p_k text, p_s text default null, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  if not qs_priv.dono_cartao(p_loja, p_k, p_s) and not exists (select 1 from qs_priv.sessao(p_loja, p_token)) then return null; end if;
  return (select valor from qs_no where loja = p_loja and caminho = 'cartoes/' || p_k);
end $$;

-- nomes completos e final do celular das comandas: só a equipe
create or replace function public.qs_nomes(p_loja text, p_ks text[], p_token text default null) returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  if not exists (select 1 from qs_priv.sessao(p_loja, p_token)) or cardinality(p_ks) > 300 then return '{}'::jsonb; end if;
  return coalesce((select jsonb_object_agg(split_part(caminho, '/', 2), jsonb_build_object('nome', valor ->> 'nome', 'final', valor ->> 'final'))
    from qs_no where loja = p_loja and caminho = any (select 'cartoes/' || x from unnest(p_ks) x)), '{}'::jsonb);
end $$;

-- marcar presença na mesa / escolher prêmio (o próprio celular)
create or replace function public.qs_mesa_marcar(p_loja text, p_mesa text, p_k text, p_s text, p_quer text default null) returns void
language plpgsql security definer set search_path = public as $$
declare m text := qs_priv.mesa_ok(p_loja, to_jsonb(p_mesa)); nm text;
begin
  if not qs_priv.dono_cartao(p_loja, p_k, p_s) then raise exception 'abra a comanda de novo'; end if;
  if p_quer is not null and not exists (select 1 from qs_premio where loja = p_loja and id = p_quer) then raise exception 'prêmio inválido'; end if;
  select qs_priv.primeiro(valor ->> 'nome') into nm from qs_no where loja = p_loja and caminho = 'cartoes/' || p_k;
  perform qs_gravar_interno(p_loja, 'fidmesa/' || m || '/' || p_k, jsonb_strip_nulls(jsonb_build_object('nome', nm, 't', qs_priv.agora(), 'quer', p_quer)));
end $$;

-- gravação interna de um pedaço (fidmesa/1/k) sem regras de cliente
create or replace function public.qs_gravar_interno(p_loja text, p_c text, p_v jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare segs text[] := string_to_array(p_c, '/'); linha text := segs[1] || '/' || segs[2]; atual jsonb;
begin
  select valor into atual from qs_no where loja = p_loja and caminho = linha for update;
  atual := qs_jset(coalesce(atual, '{}'::jsonb), segs[3:], p_v);
  if atual = '{}'::jsonb then delete from qs_no where loja = p_loja and caminho = linha;
  else insert into qs_no (loja, caminho, valor) values (p_loja, linha, atual)
    on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qs_priv.agora(); end if;
end $$;
revoke all on function public.qs_gravar_interno(text, text, jsonb) from public, anon, authenticated;

-- trocar pontos por prêmio: tudo no servidor (confere saldo, desconta e manda pra cozinha)
create or replace function public.qs_resgatar(p_loja text, p_mesa text, p_k text, p_premio text, p_s text default null, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m text := qs_priv.mesa_ok(p_loja, to_jsonb(p_mesa)); c jsonb; pr record; custo int; base int; venc boolean; v_id text; agora bigint := qs_priv.agora(); val int;
begin
  if not qs_priv.dono_cartao(p_loja, p_k, p_s) and not exists (select 1 from qs_priv.sessao(p_loja, p_token)) then raise exception 'abra a comanda de novo'; end if;
  select x.pontos into custo from qs_premio x where x.loja = p_loja and x.id = p_premio;
  select * into pr from qs_preco x where x.loja = p_loja and x.id = p_premio;
  if custo is null or pr.id is null then raise exception 'prêmio inválido'; end if;
  select valor into c from qs_no where loja = p_loja and caminho = 'cartoes/' || p_k for update;
  if c is null then raise exception 'cartão não encontrado'; end if;
  select validade_dias into val from qs_loja where loja = p_loja;
  venc := coalesce((c ->> 'tSelo')::bigint, 0) > 0 and agora - (c ->> 'tSelo')::bigint > val * 86400000::bigint;
  base := case when venc then 0 else greatest(0, floor(coalesce((c ->> 'pontos')::numeric, 0))::int) end;
  if base < custo then return jsonb_build_object('ok', false); end if;
  update qs_no set valor = c || jsonb_build_object('pontos', base - custo, 'resgates', coalesce((c ->> 'resgates')::int, 0) + 1), atualizado = agora
    where loja = p_loja and caminho = 'cartoes/' || p_k;
  v_id := to_hex(agora) || substr(md5(random()::text), 1, 5);
  insert into qs_no (loja, caminho, valor) values (p_loja, 'pedidos/' || v_id, jsonb_build_object(
    'mesa', m, 'area', pr.area, 'comanda', p_k, 'cliente', qs_priv.primeiro(c ->> 'nome'), 'origem', 'premio', 'premio', true,
    'itens', jsonb_build_array(jsonb_build_object('id', pr.id, 'nome', 'Prêmio: ' || pr.nome, 'preco', 0, 'qtd', 1, 'premio', true, 'obs', 'Clube de pontos · ' || custo || ' pontos')),
    'status', 'novo', 'criado', agora, 'pago', false));
  perform qs_gravar_interno(p_loja, 'fidmesa/' || m || '/' || p_k || '/quer', null);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- LGPD: o cliente apaga os próprios dados (cartão, pontos e o nome nos pedidos)
create or replace function public.qs_cartao_apagar(p_loja text, p_k text, p_s text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not qs_priv.dono_cartao(p_loja, p_k, p_s) then return false; end if;
  delete from qs_no where loja = p_loja and caminho = 'cartoes/' || p_k;
  delete from qs_cartao_seg where loja = p_loja and k = p_k;
  update qs_no set valor = valor - p_k, atualizado = qs_priv.agora() where loja = p_loja and colecao = 'fidmesa' and valor ? p_k;
  delete from qs_no where loja = p_loja and colecao = 'fidmesa' and valor = '{}'::jsonb;
  update qs_no set valor = (valor - 'cliente') || jsonb_build_object('comanda', 'apagado-' || left(md5(p_k), 8)), atualizado = qs_priv.agora()
    where loja = p_loja and colecao in ('pedidos', 'chamados', 'solicitacoes') and valor ->> 'comanda' = p_k;
  perform qs_priv.log(p_loja, 'cliente', 'apagou os dados', left(p_k, 6));
  return true;
end $$;

-- limpeza (roda sozinha quando alguém da equipe entra, no máximo 1 vez por hora)
--  * pedidos e chamados pagos/fechados há mais de 1 dia: tira nome e comanda (ficam só para as contas do dono)
--  * cartão sem visita há 2 anos: apagado
--  * registro de acessos: 1 ano
create or replace function qs_priv.limpar(p_loja text) returns void language plpgsql as $$
declare dia bigint := qs_priv.agora() - 86400000;
begin
  update public.qs_no set valor = valor - 'cliente' - 'comanda' - 'final'
    where loja = p_loja and colecao in ('pedidos', 'chamados', 'solicitacoes') and atualizado < dia
      and (valor ? 'cliente' or valor ? 'comanda' or valor ? 'final')
      and (colecao <> 'pedidos' or (valor ->> 'pago') = 'true');
  delete from public.qs_no where loja = p_loja and colecao = 'fidmesa' and atualizado < dia;
  with velhos as (
    select split_part(caminho, '/', 2) k from public.qs_no
    where loja = p_loja and colecao = 'cartoes'
      and greatest(coalesce((valor ->> 'tSelo')::bigint, 0), coalesce((valor ->> 'criado')::bigint, 0)) < qs_priv.agora() - 730 * 86400000::bigint)
  , a as (delete from public.qs_cartao_seg s using velhos where s.loja = p_loja and s.k = velhos.k)
  delete from public.qs_no n using velhos where n.loja = p_loja and n.caminho = 'cartoes/' || velhos.k;
  delete from public.qs_log where loja = p_loja and quando < now() - interval '1 year';
  delete from public.qs_limite where loja = p_loja and janela < qs_priv.agora() - 86400000;
end $$;
revoke all on all functions in schema qs_priv from public, anon, authenticated;

-- ---------- quem pode chamar o quê ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'se\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
grant execute on function
  public.qs_gravar(text, jsonb, text), public.qs_entrar(text, text, text, text), public.qs_sair(text, text),
  public.qs_salvar_pessoa(text, text, jsonb, jsonb, text), public.qs_aviso_gravar(text, text, jsonb, text),
  public.qs_fiscal_ler(text, text, text), public.qs_fiscal_gravar(text, text, jsonb, text),
  public.qs_vitrine_chave(text, text, text), public.qs_vitrine_gravar(text, text, jsonb, text),
  public.qs_midia_gravar(text, text, text, jsonb, text), public.qs_vitrine_pode(text),
  public.qs_cartao_abrir(text, text, text, boolean), public.qs_ler_cartao(text, text, text, text),
  public.qs_nomes(text, text[], text), public.qs_mesa_marcar(text, text, text, text, text),
  public.qs_resgatar(text, text, text, text, text, text), public.qs_cartao_apagar(text, text, text)
to anon, authenticated;

-- (banco novo: não há dados antigos para limpar)


-- ===================== celular.sql (modelo: casa (programa único)) =====================
-- =====================================================================
--  SABOR DO ESPETO · CELULAR EM UM FORMATO SÓ (25/12/2026)
--  Roda depois de seguranca.sql (ou aplicar-tudo.sql). Só troca funções qs_* / qs_priv.
--  Não toca em nenhuma tabela, função ou dado da padaria.
--   * 997772264, 34 99777-2264, +55 34 99777-2264, 034..., com ou sem o 9: tudo é o mesmo número.
--   * Cartão antigo do mesmo número (digitado sem o 9, ou de antes de 22/12) junta os pontos
--     no cartão de agora na próxima vez que a pessoa abrir a comanda.
--   * A comanda abre com ou sem aceite de promoções.
-- =====================================================================

-- celular num formato só: DDD + número, com o 9 na frente do celular (11 dígitos).
-- Aceita com ou sem +55, com ou sem DDD (sem DDD = 34, Frutal), com ou sem o 9, com 0 na frente,
-- com espaço, traço e parênteses. Assim o mesmo número sempre acha o mesmo cartão.
create or replace function qs_priv.cel_normal(p_tel text) returns text language plpgsql immutable as $$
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
create or replace function qs_priv.chaves_antigas(p_loja text, p_dig text) returns text[] language sql stable as $$
  with f(d) as (select p_dig union select left(p_dig, 2) || substr(p_dig, 4) where length(p_dig) = 11),
  k(x) as (select qs_priv.chave_cel(p_loja, d) from f
    union select left(encode(extensions.digest(convert_to(p_loja || ':' || d, 'utf8'), 'sha256'), 'hex'), 32) from f)
  select coalesce(array_agg(x), '{}') from k where x <> qs_priv.chave_cel(p_loja, p_dig) $$;

-- abrir a comanda / entrar no clube com nome e celular. Devolve a chave e o segredo deste celular.
-- A comanda abre com ou sem aceite de promoções: a caixa só decide se o número fica guardado para promoções.
create or replace function public.qs_cartao_abrir(p_loja text, p_nome text, p_tel text, p_promo boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare dig text := qs_priv.cel_normal(p_tel); nm text := qs_priv.nome_limpo(p_nome);
  v_k text; c jsonb; s text; agora bigint := qs_priv.agora(); ant record; dono text;
begin
  if not exists (select 1 from qs_loja where loja = p_loja) then return jsonb_build_object('erro', 'loja'); end if;
  if dig is null then return jsonb_build_object('erro', 'Confira o celular. Pode ser com ou sem DDD'); end if;
  if nm is null or length(nm) < 2 then return jsonb_build_object('erro', 'Digite o seu nome'); end if;
  if not qs_priv.limite(p_loja, 'abrir', 60, 60000) then return jsonb_build_object('erro', 'Muita gente entrando agora. Tente de novo em 1 minuto'); end if;
  v_k := qs_priv.chave_cel(p_loja, dig);
  if not qs_priv.limite(p_loja, 'abrir:' || v_k, 8, 3600000) then return jsonb_build_object('erro', 'Muitas tentativas com este celular. Chame o garçom'); end if;
  select valor into c from qs_no where loja = p_loja and caminho = 'cartoes/' || v_k;
  -- dono do número: o nome do cartão atual ou, se ainda não tem, o do cartão antigo
  dono := coalesce(c ->> 'nome', (select valor ->> 'nome' from qs_no where loja = p_loja
    and caminho = any(select 'cartoes/' || x from unnest(qs_priv.chaves_antigas(p_loja, dig)) x) order by atualizado desc limit 1));
  if dono is not null and qs_priv.comparavel(dono) <> qs_priv.comparavel(nm) then
    -- não mostra o nome de quem já tem cartão neste celular
    return jsonb_build_object('erro', 'Este celular já tem cartão com outro nome. Use o mesmo primeiro nome ou chame o garçom');
  end if;
  -- cartões antigos do mesmo número: os pontos e as visitas vêm para o cartão de agora
  for ant in select caminho, valor from qs_no where loja = p_loja
      and caminho = any(select 'cartoes/' || x from unnest(qs_priv.chaves_antigas(p_loja, dig)) x) for update loop
    if qs_priv.comparavel(ant.valor ->> 'nome') <> qs_priv.comparavel(dono) then continue; end if;
    if c is null then
      c := (ant.valor - 'promo' - 'promoEm') || jsonb_build_object('final', right(dig, 4));
    else
      c := c || jsonb_build_object(
        'pontos', coalesce((c ->> 'pontos')::numeric, 0) + coalesce((ant.valor ->> 'pontos')::numeric, 0),
        'visitas', coalesce((c ->> 'visitas')::int, 0) + coalesce((ant.valor ->> 'visitas')::int, 0),
        'tSelo', greatest(coalesce((c ->> 'tSelo')::bigint, 0), coalesce((ant.valor ->> 'tSelo')::bigint, 0)),
        'criado', least(coalesce((c ->> 'criado')::bigint, agora), coalesce((ant.valor ->> 'criado')::bigint, agora)));
    end if;
    delete from qs_no where loja = p_loja and caminho = ant.caminho;
    delete from qs_cartao_seg where loja = p_loja and k = substr(ant.caminho, 9);
  end loop;
  if c is null then
    c := jsonb_build_object('nome', nm, 'final', right(dig, 4), 'pontos', 0, 'visitas', 0, 'tSelo', 0, 'criado', agora, 'avisoEm', agora);
  end if;
  insert into qs_no (loja, caminho, valor) values (p_loja, 'cartoes/' || v_k, c) on conflict (loja, caminho) do nothing;
  -- promoções: só com o aceite (caixa desmarcada por padrão). Sem aceite, o celular não fica guardado.
  if p_promo then c := c || jsonb_build_object('promo', true, 'promoEm', agora);
  elsif (c ->> 'promo') = 'true' then c := c || jsonb_build_object('promo', false, 'promoEm', agora);
  end if;
  update qs_no set valor = c, atualizado = agora where loja = p_loja and caminho = 'cartoes/' || v_k;
  s := encode(extensions.gen_random_bytes(24), 'hex');
  insert into qs_cartao_seg as cs (loja, k, segredos, tel) values (p_loja, v_k, array[qs_priv.sha(s)], case when p_promo then dig end)
  on conflict (loja, k) do update set segredos = (array[qs_priv.sha(s)] || cs.segredos)[1:5],
    tel = case when p_promo then dig else null end;
  return jsonb_build_object('k', v_k, 's', s, 'nome', c ->> 'nome', 'final', c ->> 'final', 'promo', coalesce((c ->> 'promo')::boolean, false));
end $$;


-- ===================== estoque.sql (modelo: casa (programa único)) =====================
-- =====================================================================
--  SABOR DO ESPETO · ESTOQUE (23/12/2026)
--  Só cria coisas qs_* . Não toca em nenhuma tabela, função ou dado da padaria.
--
--  * qs_estoque: cada item do estoque (ex.: "Espeto de carne", "Coca-Cola lata"),
--    com o saldo, a partir de quanto avisa que está acabando e quais pratos do
--    cardápio gastam ele (ex.: {"e-carne": 1}).
--  * qs_estoque_mov: tudo que entrou, saiu (venda), contagem e perda.
--  * A baixa é automática: quando um pedido entra em qs_no, um gatilho desconta
--    do estoque. Funciona com o pedido feito na mesa, pelo garçom ou prêmio.
--  * O aviso de "acabando" fica guardado em qs_no (estoque/baixo), fora da leitura
--    pública; as telas da equipe pegam por qs_estoque_baixo. Nada de nome ou
--    celular de cliente vai para o estoque.
--  * Ler e mexer no estoque: só dono ou gerente com a sessão da equipe (token).
--    Nada do estoque é gravável ou legível direto pelo cliente: tabelas fechadas,
--    só as funções abaixo. O aviso de "acabando" só sai para quem tem sessão.
-- =====================================================================

create table if not exists qs_estoque (
  loja text not null references qs_loja(loja) on delete cascade,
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
create table if not exists qs_estoque_mov (
  id bigserial primary key,
  loja text not null references qs_loja(loja) on delete cascade,
  item text not null,
  tipo text not null check (tipo in ('entrada', 'venda', 'devolucao', 'contagem', 'perda', 'inicio')),
  qtd numeric not null,          -- quanto mudou o saldo (+ entrou, - saiu)
  saldo numeric not null,        -- saldo depois
  ref text,                      -- pedido que gerou a venda
  obs text,
  quando bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint
);
create index if not exists qs_estoque_mov_item on qs_estoque_mov (loja, item, quando desc);
create index if not exists qs_estoque_mov_quando on qs_estoque_mov (loja, quando desc);
alter table qs_estoque enable row level security;
alter table qs_estoque_mov enable row level security;
revoke all on qs_estoque, qs_estoque_mov from anon, authenticated;
grant all on qs_estoque, qs_estoque_mov to service_role;

-- quem pode: dono ou gerente. Com a atualização de segurança, basta a sessão da equipe (token)
-- de dono ou gerente; o PIN só vale no modelo antigo (sem sessões). Escolhe sozinho conforme o banco.
create or replace function qs_estoque_pode(p_loja text, p_pin text, p_token text) returns boolean
language plpgsql security definer set search_path = public volatile as $$
declare ok boolean;
begin
  if to_regclass('public.qs_sessao') is not null and to_regprocedure('qs_priv.sessao(text,text)') is not null then
    execute $q$ select exists (select 1 from qs_priv.sessao($1, $2) s where s.papel in ('dono', 'gerente')) $q$
      into ok using p_loja, p_token;
    return coalesce(ok, false);
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then return false; end if;
  execute $q$ select exists (select 1 from public.qs_segredo where loja = $1 and papel in ('dono', 'gerente') and pin is not null and pin = $2) $q$
    into ok using p_loja, p_pin;
  return coalesce(ok, false);
end $$;
revoke all on function qs_estoque_pode(text, text, text) from public, anon, authenticated;

-- aviso de "acabando" (estoque/baixo em qs_no) e pratos esgotados sozinhos
create or replace function qs_estoque_avisar(p_loja text) returns void
language plpgsql security definer set search_path = public as $$
declare baixo jsonb; atual jsonb; r record; agora bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  select coalesce(jsonb_object_agg(id, jsonb_build_object('n', nome, 's', saldo, 'm', minimo, 'u', unidade)), '{}'::jsonb) into baixo
    from qs_estoque where loja = p_loja and saldo <= minimo;
  select valor into atual from qs_no where loja = p_loja and caminho = 'estoque/baixo';
  if atual is distinct from baixo then
    insert into qs_no (loja, caminho, valor, atualizado) values (p_loja, 'estoque/baixo', baixo, agora)
      on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = excluded.atualizado;
  end if;
  -- pratos ligados a itens com "esgotar quando zerar": some do cardápio no zero e volta quando entra mercadoria
  for r in select distinct k.prato, bool_or(e.saldo <= 0) zerado
      from qs_estoque e, jsonb_object_keys(e.itens) as k(prato)
      where e.loja = p_loja and e.esgotar group by k.prato loop
    if r.zerado and not exists (select 1 from qs_no where loja = p_loja and caminho = 'esgotados/' || r.prato) then
      insert into qs_no (loja, caminho, valor, atualizado) values (p_loja, 'esgotados/' || r.prato, 'true'::jsonb, agora)
        on conflict (loja, caminho) do nothing;
      insert into qs_no (loja, caminho, valor, atualizado) values (p_loja, 'estoque/auto-' || r.prato, 'true'::jsonb, agora)
        on conflict (loja, caminho) do nothing;
    elsif not r.zerado and exists (select 1 from qs_no where loja = p_loja and caminho = 'estoque/auto-' || r.prato) then
      delete from qs_no where loja = p_loja and caminho in ('esgotados/' || r.prato, 'estoque/auto-' || r.prato);
    end if;
  end loop;
  -- prato que não está mais ligado a item com "esgotar quando zerar": volta ao cardápio
  with soltos as (
    delete from qs_no n where n.loja = p_loja and n.caminho like 'estoque/auto-%'
      and not exists (select 1 from qs_estoque e where e.loja = p_loja and e.esgotar and e.itens ? substr(n.caminho, 14))
    returning substr(n.caminho, 14) prato)
  delete from qs_no where loja = p_loja and caminho in (select 'esgotados/' || prato from soltos);
end $$;
revoke all on function qs_estoque_avisar(text) from public, anon, authenticated;

-- baixa automática: pedido novo desconta; pedido apagado antes de entregar devolve
create or replace function qs_estoque_gatilho() returns trigger
language plpgsql security definer set search_path = public as $$
declare v jsonb; sinal int; tipo text; i jsonb; e record; q numeric; mexeu boolean := false; lj text; rf text;
begin
  if tg_op = 'INSERT' then v := new.valor; sinal := -1; tipo := 'venda'; lj := new.loja; rf := split_part(new.caminho, '/', 2);
  else
    v := old.valor; lj := old.loja; rf := split_part(old.caminho, '/', 2);
    if (v ->> 'pago') = 'true' or (v ->> 'status') = 'entregue' then return null; end if;
    sinal := 1; tipo := 'devolucao';
  end if;
  if jsonb_typeof(v -> 'itens') is distinct from 'array' or not exists (select 1 from qs_estoque where loja = lj) then return null; end if;
  for i in select * from jsonb_array_elements(v -> 'itens') loop
    q := case when jsonb_typeof(i -> 'qtd') = 'number' then greatest(0, least((i ->> 'qtd')::numeric, 100)) else 1 end;
    if q = 0 or (i ->> 'id') is null then continue; end if;
    for e in select id, (itens ->> (i ->> 'id'))::numeric mult from qs_estoque
        where loja = lj and itens ? (i ->> 'id') for update loop
      if e.mult is null or e.mult <= 0 then continue; end if;
      update qs_estoque set saldo = saldo + sinal * q * e.mult, atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint
        where loja = lj and id = e.id;
      insert into qs_estoque_mov (loja, item, tipo, qtd, saldo, ref)
        select lj, e.id, tipo, sinal * q * e.mult, saldo, rf from qs_estoque where loja = lj and id = e.id;
      mexeu := true;
    end loop;
  end loop;
  if mexeu then perform qs_estoque_avisar(lj); end if;
  return null;
end $$;
revoke all on function qs_estoque_gatilho() from public, anon, authenticated;
create or replace trigger qs_estoque_baixa_ins after insert on qs_no
  for each row when (split_part(new.caminho, '/', 1) = 'pedidos') execute function qs_estoque_gatilho();
create or replace trigger qs_estoque_baixa_del after delete on qs_no
  for each row when (split_part(old.caminho, '/', 1) = 'pedidos') execute function qs_estoque_gatilho();

-- aviso de "acabando" para as telas da equipe (cozinha, garçom, dono): precisa de sessão da equipe.
-- Fica fora da leitura pública de qs_no, então quem está de fora não vê o estoque.
create or replace function qs_estoque_baixo(p_loja text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public stable as $$
declare ok boolean := true;
begin
  if to_regprocedure('qs_priv.sessao(text,text)') is not null then
    execute $q$ select exists (select 1 from qs_priv.sessao($1, $2)) $q$ into ok using p_loja, p_token;
  end if;
  if not ok then raise exception 'entre de novo'; end if;
  return coalesce((select valor from qs_no where loja = p_loja and caminho = 'estoque/baixo'), '{}'::jsonb);
end $$;

-- ---------- funções do painel (dono ou gerente) ----------
create or replace function qs_estoque_ler(p_loja text, p_pin text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare desde bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint - 35 * 86400000::bigint;
begin
  if not qs_estoque_pode(p_loja, p_pin, p_token) then raise exception 'PIN errado'; end if;
  return jsonb_build_object(
    'itens', coalesce((select jsonb_agg(to_jsonb(e) - 'loja' order by e.nome) from qs_estoque e where loja = p_loja), '[]'::jsonb),
    'movs', coalesce((select jsonb_agg(jsonb_build_object('i', m.item, 't', m.tipo, 'q', m.qtd, 's', m.saldo, 'o', m.obs, 'w', m.quando) order by m.quando desc)
      from (select * from qs_estoque_mov where loja = p_loja and quando >= desde order by quando desc limit 3000) m), '[]'::jsonb));
end $$;

-- criar ou mudar um item: { id?, nome, unidade, minimo, itens, esgotar, saldo? (só na criação) }
create or replace function qs_estoque_salvar(p_loja text, p_pin text, p_item jsonb, p_token text default null) returns text
language plpgsql security definer set search_path = public as $$
declare iid text := nullif(p_item ->> 'id', ''); nm text := left(btrim(coalesce(p_item ->> 'nome', '')), 60);
  un text := left(btrim(coalesce(p_item ->> 'unidade', 'un')), 12); mn numeric; its jsonb := '{}'::jsonb; k text; v jsonb; ini numeric;
begin
  if not qs_estoque_pode(p_loja, p_pin, p_token) then raise exception 'PIN errado'; end if;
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
    insert into qs_estoque (loja, id, nome, unidade, saldo, minimo, itens, esgotar, contado_em)
      values (p_loja, iid, nm, coalesce(nullif(un, ''), 'un'), ini, mn, its, coalesce((p_item ->> 'esgotar')::boolean, false),
        (extract(epoch from clock_timestamp()) * 1000)::bigint);
    insert into qs_estoque_mov (loja, item, tipo, qtd, saldo, obs) values (p_loja, iid, 'inicio', ini, ini, 'Item criado');
  else
    update qs_estoque set nome = nm, unidade = coalesce(nullif(un, ''), 'un'), minimo = mn, itens = its,
      esgotar = coalesce((p_item ->> 'esgotar')::boolean, false), atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint
      where loja = p_loja and id = iid;
    if not found then raise exception 'item não encontrado'; end if;
  end if;
  perform qs_estoque_avisar(p_loja);
  return iid;
end $$;

-- chegou mercadoria (entrada), contei agora (contagem = saldo certo) ou perdi/estragou (perda)
create or replace function qs_estoque_mexer(p_loja text, p_pin text, p_item text, p_tipo text, p_qtd numeric, p_obs text default null, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e record; d numeric; agora bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if not qs_estoque_pode(p_loja, p_pin, p_token) then raise exception 'PIN errado'; end if;
  if p_tipo not in ('entrada', 'contagem', 'perda') or p_qtd is null or p_qtd < 0 or p_qtd > 1000000 then raise exception 'quantidade inválida'; end if;
  select * into e from qs_estoque where loja = p_loja and id = p_item for update;
  if not found then raise exception 'item não encontrado'; end if;
  d := case p_tipo when 'entrada' then p_qtd when 'perda' then -p_qtd else p_qtd - e.saldo end;
  update qs_estoque set saldo = saldo + d, atualizado = agora, contado_em = case when p_tipo = 'contagem' then agora else contado_em end
    where loja = p_loja and id = p_item;
  insert into qs_estoque_mov (loja, item, tipo, qtd, saldo, obs) values (p_loja, p_item, p_tipo, d, e.saldo + d, left(p_obs, 140));
  perform qs_estoque_avisar(p_loja);
  return jsonb_build_object('antes', e.saldo, 'depois', e.saldo + d, 'diferenca', d);
end $$;

create or replace function qs_estoque_apagar(p_loja text, p_pin text, p_item text, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare its jsonb;
begin
  if not qs_estoque_pode(p_loja, p_pin, p_token) then raise exception 'PIN errado'; end if;
  delete from qs_estoque where loja = p_loja and id = p_item returning itens into its;
  delete from qs_estoque_mov where loja = p_loja and item = p_item;
  perform qs_estoque_avisar(p_loja);
end $$;

revoke all on function qs_estoque_baixo(text, text), qs_estoque_ler(text, text, text), qs_estoque_salvar(text, text, jsonb, text),
  qs_estoque_mexer(text, text, text, text, numeric, text, text), qs_estoque_apagar(text, text, text, text) from public;
grant execute on function qs_estoque_baixo(text, text), qs_estoque_ler(text, text, text), qs_estoque_salvar(text, text, jsonb, text),
  qs_estoque_mexer(text, text, text, text, numeric, text, text), qs_estoque_apagar(text, text, text, text) to anon, authenticated;


-- ===================== copia-diaria.sql (modelo: casa (programa único)) =====================
-- =====================================================================
--  SABOR DO ESPETO · CÓPIA DE SEGURANÇA DIÁRIA (dentro do próprio banco)
--  O plano grátis do Supabase não guarda cópia. Isto tira uma foto de tudo do casa (programa único)
--  (tabelas qs_*) todo dia às 4h de Brasília e guarda os últimos 14 dias.
--  Protege contra "apaguei sem querer" e erro de sistema. NÃO protege se o projeto inteiro do
--  Supabase for perdido: para isso, só o plano pago (cópia fora) ou baixar a cópia de vez em quando.
--  Só mexe em tabelas e funções do casa (programa único) (qs_*). Nada da padaria nem dos outros clientes.
-- =====================================================================
create extension if not exists pg_cron;

create table if not exists public.qs_copia (
  loja text not null,
  dia date not null,
  feita timestamptz not null default now(),
  dados jsonb not null,
  primary key (loja, dia)
);
alter table public.qs_copia enable row level security;          -- ninguém de fora lê nem grava
revoke all on public.qs_copia from anon, authenticated;

create or replace function qs_priv.copiar(p_loja text) returns void
language plpgsql security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.qs_copia (loja, dia, dados) values (p_loja, hoje, jsonb_build_object(
    -- cartões do clube sempre; o resto, dos últimos 60 dias (o histórico mais velho continua no banco)
    'qs_no',         coalesce((select jsonb_agg(to_jsonb(n)) from public.qs_no n where n.loja = p_loja
                       and (n.colecao = 'cartoes' or n.atualizado > (extract(epoch from now()) * 1000)::bigint - 60 * 86400000::bigint)), '[]'),
    'qs_cartao_seg', coalesce((select jsonb_agg(to_jsonb(c)) from public.qs_cartao_seg c where c.loja = p_loja), '[]'),
    'qs_segredo',    coalesce((select jsonb_agg(to_jsonb(s)) from public.qs_segredo s where s.loja = p_loja), '[]'),
    'qs_preco',      coalesce((select jsonb_agg(to_jsonb(x)) from public.qs_preco x where x.loja = p_loja), '[]'),
    'qs_premio',     coalesce((select jsonb_agg(to_jsonb(x)) from public.qs_premio x where x.loja = p_loja), '[]'),
    'qs_estoque',    coalesce((select jsonb_agg(to_jsonb(x)) from public.qs_estoque x where x.loja = p_loja), '[]')))
  on conflict (loja, dia) do update set dados = excluded.dados, feita = now();
  delete from public.qs_copia where loja = p_loja and dia < hoje - 14;
end $$;
revoke all on function qs_priv.copiar(text) from public, anon, authenticated;

-- todo dia às 7h UTC (4h em Brasília), depois que o movimento acabou
select cron.unschedule(jobid) from cron.job where jobname = 'qs-copia-diaria';
select cron.schedule('qs-copia-diaria', '0 7 * * *', $$select qs_priv.copiar(loja) from public.qs_loja$$);
-- primeira cópia já agora
select qs_priv.copiar(loja) from public.qs_loja;

-- ---------------------------------------------------------------------
--  COMO VOLTAR UMA CÓPIA (só em caso de perda; troque a data):
--    ver as cópias:   select dia, feita, jsonb_array_length(dados->'qs_no') from qs_copia where loja = '<loja>' order by dia desc;
--    voltar os cartões do clube de um dia:
--      insert into qs_no (loja, caminho, valor, atualizado)
--      select r.loja, r.caminho, r.valor, r.atualizado
--      from qs_copia c, jsonb_populate_recordset(null::qs_no, c.dados->'qs_no') r
--      where c.loja = '<loja>' and c.dia = '2027-01-10' and r.colecao = 'cartoes'
--      on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = excluded.atualizado;
-- ---------------------------------------------------------------------
