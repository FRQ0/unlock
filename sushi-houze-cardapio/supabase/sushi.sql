-- =====================================================================
--  SUSHI HÖUZE · BANCO NO SUPABASE (no lugar do Firebase) · 23/12/2026
--  Fica no projeto Supabase da padaria, mas só cria coisas com prefixo sh_.
--  Não lê nem mexe em nenhuma tabela da padaria nem do Sabor do Espeto.
--
--  Como funciona:
--   * sh_no: a "árvore" do salão (pedidos, chamados, contas, pedidos pelo cardápio, esgotados,
--     equipe e presenças do clube). Cada galho de 2 níveis é uma linha: caminho = 'pedidos/abc'.
--     O navegador só LÊ estas coleções (e em tempo real). Ninguém de fora grava.
--   * sh_privado: cartões do clube, PINs embaralhados, inscrições de notificação, travas e registro.
--     Ninguém de fora lê nem grava.
--   * Só o servidor do Sushi Höuze (api/salao.js na Vercel) grava e lê o privado, pelas funções
--     sh_ler e sh_gravar, com uma chave que só ele tem (guardada aqui embaralhada, em sh_chave).
--     Cada chave só vale para as lojas dela (a da versão de teste só para 'sushihouse-teste').
-- =====================================================================

create table if not exists sh_no (
  loja text not null,
  caminho text not null,
  colecao text generated always as (split_part(caminho, '/', 1)) stored,
  valor jsonb not null,
  atualizado bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint,
  primary key (loja, caminho)
);
create index if not exists sh_no_colecao on sh_no (loja, colecao);
alter table sh_no enable row level security;
alter table sh_no replica identity full;
revoke all on sh_no from anon, authenticated;
grant select on sh_no to anon, authenticated;
drop policy if exists sh_no_ler on sh_no;
create policy sh_no_ler on sh_no for select to anon, authenticated
  using (loja in ('sushihouse', 'sushihouse-teste')
         and colecao in ('pedidos', 'chamados', 'contas', 'solicitacoes', 'esgotados', 'equipe', 'fidmesa'));

create table if not exists sh_privado (
  caminho text primary key,          -- 'cartoes/<loja>/<k>', 'segredos/<loja>/<uid>', 'avisos/<loja>/<id>', 'privado/<loja>/...'
  valor jsonb not null,
  atualizado timestamptz not null default now()
);
alter table sh_privado enable row level security;
revoke all on sh_privado from anon, authenticated;

create table if not exists sh_chave (
  nome text primary key,             -- 'producao' ou 'previa'
  hash text not null,                -- sha256 da chave do servidor
  lojas text[] not null
);
alter table sh_chave enable row level security;
revoke all on sh_chave from anon, authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'sh_no') then
    alter publication supabase_realtime add table sh_no;
  end if;
end $$;

-- ---------- utilidades ----------
create or replace function sh_jset(obj jsonb, path text[], val jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare filho jsonb;
begin
  obj := case when jsonb_typeof(obj) = 'object' then obj else '{}'::jsonb end;
  if cardinality(path) = 1 then
    if val is null or val = 'null'::jsonb then return obj - path[1]; end if;
    return obj || jsonb_build_object(path[1], val);
  end if;
  filho := sh_jset(obj -> path[1], path[2:], val);
  if filho = '{}'::jsonb then return obj - path[1]; end if;
  return obj || jsonb_build_object(path[1], filho);
end $$;

-- confere a chave do servidor e devolve as lojas que ela pode tocar
create or replace function sh_lojas_da_chave(p_chave text) returns text[]
language sql stable security definer set search_path = public as $$
  select lojas from sh_chave
  where p_chave is not null and length(p_chave) >= 32
    and hash = encode(extensions.digest(p_chave, 'sha256'), 'hex')
$$;
revoke all on function sh_lojas_da_chave(text) from public, anon, authenticated;

-- caminho -> segmentos, conferindo a loja (2º segmento) contra a chave
create or replace function sh_segs(p_cam text, p_lojas text[]) returns text[]
language plpgsql immutable set search_path = public as $$
declare s text[];
begin
  s := array_remove(string_to_array(coalesce(p_cam, ''), '/'), '');
  if cardinality(s) < 2 then raise exception 'caminho curto: %', p_cam; end if;
  if s[1] not in ('lojas', 'cartoes', 'segredos', 'avisos', 'privado', 'entradas') then raise exception 'caminho inválido: %', p_cam; end if;
  if not (s[2] = any(p_lojas)) then raise exception 'loja não permitida'; end if;
  if exists (select 1 from unnest(s) x where x !~ '^[A-Za-z0-9_ -]{1,60}$') then raise exception 'caminho inválido: %', p_cam; end if;
  return s;
end $$;

-- ---------- ler ----------
-- privado: cada linha é <tipo>/<loja>/<id> (cartões, PINs, avisos) ou privado/<loja>/<grupo>/<id> (travas, limites, registro)
create or replace function sh_fundo(p_tipo text) returns int language sql immutable as $$ select case when p_tipo = 'privado' then 4 else 3 end $$;

create or replace function sh_ler(p_chave text, p_cam text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lojas text[]; s text[]; r jsonb; pre text; d int;
begin
  lojas := sh_lojas_da_chave(p_chave);
  if lojas is null then raise exception 'chave inválida'; end if;
  s := sh_segs(p_cam, lojas);
  if s[1] = 'lojas' then
    if cardinality(s) = 2 then raise exception 'caminho curto'; end if;
    if cardinality(s) = 3 then
      select jsonb_object_agg(split_part(caminho, '/', 2), valor) into r from sh_no where loja = s[2] and colecao = s[3];
      return r;
    end if;
    select valor into r from sh_no where loja = s[2] and caminho = s[3] || '/' || s[4];
    if cardinality(s) > 4 then r := r #> s[5:]; end if;
    return r;
  end if;
  d := sh_fundo(s[1]);
  if cardinality(s) < d then
    pre := array_to_string(s, '/') || '/';
    select jsonb_object_agg(substr(caminho, length(pre) + 1), valor) into r from sh_privado where left(caminho, length(pre)) = pre;
    return r;
  end if;
  select valor into r from sh_privado where caminho = array_to_string(s[1:d], '/');
  if cardinality(s) > d then r := r #> s[d + 1:]; end if;
  return r;
end $$;

-- ---------- gravar vários caminhos de uma vez (tudo ou nada) ----------
-- p_mapa = { "lojas/x/pedidos/abc": {...}, "lojas/x/pedidos/def/pago": true, "cartoes/x/k": null, ... }
create or replace function sh_gravar(p_chave text, p_mapa jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare lojas text[]; s text[]; k text; v jsonb; atual jsonb; linha text; agora bigint; x record; pre text; d int;
begin
  lojas := sh_lojas_da_chave(p_chave);
  if lojas is null then raise exception 'chave inválida'; end if;
  if jsonb_typeof(p_mapa) <> 'object' then raise exception 'mapa inválido'; end if;
  agora := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  for k, v in select key, value from jsonb_each(p_mapa) order by key loop
    if v = 'null'::jsonb then v := null; end if;
    s := sh_segs(k, lojas);
    if s[1] = 'lojas' then
      if cardinality(s) < 3 then raise exception 'caminho curto'; end if;
      if cardinality(s) = 3 then
        delete from sh_no where loja = s[2] and colecao = s[3];
        if jsonb_typeof(v) = 'object' then
          for x in select * from jsonb_each(v) loop
            insert into sh_no (loja, caminho, valor, atualizado) values (s[2], s[3] || '/' || x.key, x.value, agora);
          end loop;
        end if;
        continue;
      end if;
      linha := s[3] || '/' || s[4];
      if cardinality(s) = 4 then
        if v is null then delete from sh_no where loja = s[2] and caminho = linha;
        else insert into sh_no (loja, caminho, valor, atualizado) values (s[2], linha, v, agora)
             on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = agora;
        end if;
        continue;
      end if;
      select valor into atual from sh_no where loja = s[2] and caminho = linha for update;
      atual := sh_jset(coalesce(atual, '{}'::jsonb), s[5:], v);
      if atual = '{}'::jsonb then delete from sh_no where loja = s[2] and caminho = linha;
      else insert into sh_no (loja, caminho, valor, atualizado) values (s[2], linha, atual, agora)
           on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = agora;
      end if;
      continue;
    end if;
    d := sh_fundo(s[1]);
    if cardinality(s) < d then
      if cardinality(s) < d - 1 and v is not null then raise exception 'caminho curto'; end if;
      pre := array_to_string(s, '/') || '/';
      delete from sh_privado where left(caminho, length(pre)) = pre;
      if jsonb_typeof(v) = 'object' then
        for x in select * from jsonb_each(v) loop
          insert into sh_privado (caminho, valor) values (pre || x.key, x.value);
        end loop;
      end if;
      continue;
    end if;
    linha := array_to_string(s[1:d], '/');
    if cardinality(s) = d then
      if v is null then delete from sh_privado where caminho = linha;
      else insert into sh_privado (caminho, valor) values (linha, v)
           on conflict (caminho) do update set valor = excluded.valor, atualizado = now();
      end if;
      continue;
    end if;
    select valor into atual from sh_privado where caminho = linha for update;
    atual := sh_jset(coalesce(atual, '{}'::jsonb), s[d + 1:], v);
    if atual = '{}'::jsonb then delete from sh_privado where caminho = linha;
    else insert into sh_privado (caminho, valor) values (linha, atual)
         on conflict (caminho) do update set valor = excluded.valor, atualizado = now();
    end if;
  end loop;
  -- limpeza: registro, limites e donos de chamado com mais de 60 dias
  delete from sh_privado where atualizado < now() - interval '60 days' and caminho like 'privado/%'
    and split_part(caminho, '/', 3) in ('registro', 'limite', 'dono-chamados', 'dono-solicitacoes');
end $$;

revoke all on function sh_ler(text, text) from public;
revoke all on function sh_gravar(text, jsonb) from public;
grant execute on function sh_ler(text, text) to anon, authenticated;
grant execute on function sh_gravar(text, jsonb) to anon, authenticated;
revoke all on function sh_jset(jsonb, text[], jsonb) from public, anon, authenticated;
revoke all on function sh_segs(text, text[]) from public, anon, authenticated;
revoke all on function sh_fundo(text) from public, anon, authenticated;
create index if not exists sh_privado_atualizado on sh_privado (atualizado);
