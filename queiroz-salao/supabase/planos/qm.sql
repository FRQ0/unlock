-- GERADO por supabase/gerar-plano.mjs: plano basico (prefixo qm_). Não editar aqui.
-- =====================================================================
--  QUEIROZ GESTÃO · BANCO DO plano basico NO SUPABASE DE VERDADE (prefixo qm_)
--  Cria, ao lado das tabelas em uso, as tabelas qm_* e o esquema qm_priv.
--  As funções qm_* são COPIADAS das funções se_* do Sabor do Espeto que estão no ar
--  (mesmo código, só com o nome trocado), para o plano basico sair igual ao que já roda.
--  Não toca na padaria nem nas tabelas se_* (Sabor), bg_* (Bar do Gato), sh_* (Sushi).
--  Desfazer: planos/desfazer-qm.sql
--  Gerado a partir do banco de teste (01-estrutura.sql) por pg_dump das tabelas qm_*.
-- =====================================================================
create schema if not exists qm_priv;
revoke all on schema qm_priv from public, anon, authenticated;

-- ---------- tabelas (iguais às se_* do Sabor) ----------
CREATE TABLE public.qm_aviso (
    loja text NOT NULL,
    id text NOT NULL,
    valor jsonb NOT NULL
);
CREATE TABLE public.qm_cartao_seg (
    loja text NOT NULL,
    k text NOT NULL,
    segredos text[] DEFAULT '{}'::text[] NOT NULL,
    tel text
);
CREATE TABLE public.qm_copia (
    loja text NOT NULL,
    dia date NOT NULL,
    feita timestamp with time zone DEFAULT now() NOT NULL,
    dados jsonb NOT NULL
);
CREATE TABLE public.qm_estoque (
    loja text NOT NULL,
    id text NOT NULL,
    nome text NOT NULL,
    unidade text DEFAULT 'un'::text NOT NULL,
    saldo numeric DEFAULT 0 NOT NULL,
    minimo numeric DEFAULT 0 NOT NULL,
    itens jsonb DEFAULT '{}'::jsonb NOT NULL,
    esgotar boolean DEFAULT false NOT NULL,
    contado_em bigint,
    atualizado bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL
);
CREATE TABLE public.qm_estoque_mov (
    id bigint NOT NULL,
    loja text NOT NULL,
    item text NOT NULL,
    tipo text NOT NULL,
    qtd numeric NOT NULL,
    saldo numeric NOT NULL,
    ref text,
    obs text,
    quando bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL,
    CONSTRAINT qm_estoque_mov_tipo_check CHECK ((tipo = ANY (ARRAY['entrada'::text, 'venda'::text, 'devolucao'::text, 'contagem'::text, 'perda'::text, 'inicio'::text])))
);
CREATE SEQUENCE public.qm_estoque_mov_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.qm_estoque_mov_id_seq OWNED BY public.qm_estoque_mov.id;
CREATE TABLE public.qm_fiscal (
    loja text NOT NULL,
    dados jsonb DEFAULT '{}'::jsonb NOT NULL,
    atualizado bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL
);
CREATE TABLE public.qm_limite (
    loja text NOT NULL,
    chave text NOT NULL,
    janela bigint NOT NULL,
    n integer DEFAULT 0 NOT NULL
);
CREATE TABLE public.qm_log (
    id bigint NOT NULL,
    loja text NOT NULL,
    quando timestamp with time zone DEFAULT now() NOT NULL,
    quem text,
    acao text NOT NULL,
    detalhe text
);
CREATE SEQUENCE public.qm_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.qm_log_id_seq OWNED BY public.qm_log.id;
CREATE TABLE public.qm_loja (
    loja text NOT NULL,
    mesas integer DEFAULT 12 NOT NULL,
    site text,
    validade_dias integer DEFAULT 90 NOT NULL
);
CREATE TABLE public.qm_no (
    loja text NOT NULL,
    caminho text NOT NULL,
    colecao text GENERATED ALWAYS AS (split_part(caminho, '/'::text, 1)) STORED,
    valor jsonb NOT NULL,
    atualizado bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL
);
ALTER TABLE ONLY public.qm_no REPLICA IDENTITY FULL;
CREATE TABLE public.qm_pimenta (
    loja text NOT NULL,
    segredo text DEFAULT encode(extensions.gen_random_bytes(32), 'hex'::text) NOT NULL
);
CREATE TABLE public.qm_preco (
    loja text NOT NULL,
    id text NOT NULL,
    nome text NOT NULL,
    preco numeric(10,2) NOT NULL,
    area text NOT NULL
);
CREATE TABLE public.qm_premio (
    loja text NOT NULL,
    id text NOT NULL,
    pontos integer NOT NULL,
    CONSTRAINT qm_premio_pontos_check CHECK ((pontos > 0))
);
CREATE TABLE public.qm_segredo (
    loja text NOT NULL,
    uid text NOT NULL,
    pin text,
    papel text NOT NULL,
    t bigint,
    pin_hash text,
    padrao boolean DEFAULT false NOT NULL
);
CREATE TABLE public.qm_sessao (
    token_hash text NOT NULL,
    loja text NOT NULL,
    uid text NOT NULL,
    papel text NOT NULL,
    tela text NOT NULL,
    criado bigint NOT NULL,
    expira bigint NOT NULL
);
CREATE TABLE public.qm_trava (
    loja text NOT NULL,
    uid text NOT NULL,
    falhas integer DEFAULT 0 NOT NULL,
    ate bigint DEFAULT 0 NOT NULL
);
CREATE TABLE public.qm_vitrine_chave (
    loja text NOT NULL,
    chave text DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text) NOT NULL
);
ALTER TABLE ONLY public.qm_estoque_mov ALTER COLUMN id SET DEFAULT nextval('public.qm_estoque_mov_id_seq'::regclass);
ALTER TABLE ONLY public.qm_log ALTER COLUMN id SET DEFAULT nextval('public.qm_log_id_seq'::regclass);
ALTER TABLE ONLY public.qm_aviso
    ADD CONSTRAINT qm_aviso_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qm_cartao_seg
    ADD CONSTRAINT qm_cartao_seg_pkey PRIMARY KEY (loja, k);
ALTER TABLE ONLY public.qm_copia
    ADD CONSTRAINT qm_copia_pkey PRIMARY KEY (loja, dia);
ALTER TABLE ONLY public.qm_estoque_mov
    ADD CONSTRAINT qm_estoque_mov_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.qm_estoque
    ADD CONSTRAINT qm_estoque_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qm_fiscal
    ADD CONSTRAINT qm_fiscal_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qm_limite
    ADD CONSTRAINT qm_limite_pkey PRIMARY KEY (loja, chave);
ALTER TABLE ONLY public.qm_log
    ADD CONSTRAINT qm_log_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.qm_loja
    ADD CONSTRAINT qm_loja_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qm_no
    ADD CONSTRAINT qm_no_pkey PRIMARY KEY (loja, caminho);
ALTER TABLE ONLY public.qm_pimenta
    ADD CONSTRAINT qm_pimenta_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qm_preco
    ADD CONSTRAINT qm_preco_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qm_premio
    ADD CONSTRAINT qm_premio_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qm_segredo
    ADD CONSTRAINT qm_segredo_pkey PRIMARY KEY (loja, uid);
ALTER TABLE ONLY public.qm_sessao
    ADD CONSTRAINT qm_sessao_pkey PRIMARY KEY (token_hash);
ALTER TABLE ONLY public.qm_trava
    ADD CONSTRAINT qm_trava_pkey PRIMARY KEY (loja, uid);
ALTER TABLE ONLY public.qm_vitrine_chave
    ADD CONSTRAINT qm_vitrine_chave_pkey PRIMARY KEY (loja);
CREATE INDEX qm_estoque_mov_item ON public.qm_estoque_mov USING btree (loja, item, quando DESC);
CREATE INDEX qm_estoque_mov_quando ON public.qm_estoque_mov USING btree (loja, quando DESC);
CREATE INDEX qm_log_loja ON public.qm_log USING btree (loja, quando DESC);
CREATE INDEX qm_no_colecao ON public.qm_no USING btree (loja, colecao);
CREATE INDEX qm_sessao_uid ON public.qm_sessao USING btree (loja, uid);
ALTER TABLE ONLY public.qm_estoque
    ADD CONSTRAINT qm_estoque_loja_fkey FOREIGN KEY (loja) REFERENCES public.qm_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qm_estoque_mov
    ADD CONSTRAINT qm_estoque_mov_loja_fkey FOREIGN KEY (loja) REFERENCES public.qm_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qm_fiscal
    ADD CONSTRAINT qm_fiscal_loja_fkey FOREIGN KEY (loja) REFERENCES public.qm_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qm_pimenta
    ADD CONSTRAINT qm_pimenta_loja_fkey FOREIGN KEY (loja) REFERENCES public.qm_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qm_vitrine_chave
    ADD CONSTRAINT qm_vitrine_chave_loja_fkey FOREIGN KEY (loja) REFERENCES public.qm_loja(loja) ON DELETE CASCADE;
ALTER TABLE public.qm_aviso ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_cartao_seg ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_copia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_estoque ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_estoque_mov ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_fiscal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_limite ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_loja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_no ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_pimenta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_preco ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_premio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_segredo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_sessao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_trava ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qm_vitrine_chave ENABLE ROW LEVEL SECURITY;
GRANT ALL ON TABLE public.qm_aviso TO service_role;
GRANT ALL ON TABLE public.qm_cartao_seg TO service_role;
GRANT ALL ON TABLE public.qm_estoque TO service_role;
GRANT ALL ON TABLE public.qm_estoque_mov TO service_role;
GRANT ALL ON TABLE public.qm_fiscal TO service_role;
GRANT ALL ON TABLE public.qm_limite TO service_role;
GRANT ALL ON TABLE public.qm_log TO service_role;
GRANT SELECT,USAGE ON SEQUENCE public.qm_log_id_seq TO service_role;
GRANT ALL ON TABLE public.qm_loja TO service_role;
GRANT SELECT ON TABLE public.qm_no TO anon;
GRANT SELECT ON TABLE public.qm_no TO authenticated;
GRANT ALL ON TABLE public.qm_no TO service_role;
GRANT ALL ON TABLE public.qm_pimenta TO service_role;
GRANT ALL ON TABLE public.qm_preco TO service_role;
GRANT ALL ON TABLE public.qm_premio TO service_role;
GRANT ALL ON TABLE public.qm_segredo TO service_role;
GRANT ALL ON TABLE public.qm_sessao TO service_role;
GRANT ALL ON TABLE public.qm_trava TO service_role;

-- no Supabase, tabela nova já nasce liberada para anon/authenticated: fecha tudo, como nas se_*
revoke all on public.qm_aviso, public.qm_cartao_seg, public.qm_copia, public.qm_estoque, public.qm_estoque_mov, public.qm_fiscal, public.qm_limite, public.qm_log, public.qm_loja, public.qm_no, public.qm_pimenta, public.qm_preco, public.qm_premio, public.qm_segredo, public.qm_sessao, public.qm_trava, public.qm_vitrine_chave from anon, authenticated;
revoke all on sequence public.qm_estoque_mov_id_seq, public.qm_log_id_seq from anon, authenticated;
grant select on public.qm_no to anon, authenticated;

-- ---------- funções: cópia das se_* que estão no ar, com o nome trocado ----------
do $copia$
declare f record; d text; a record; sig text;
begin
  perform set_config('check_function_bodies', 'off', true);
  for f in select p.oid, p.proacl, p.proowner from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where ((n.nspname = 'public' and p.proname like 'se\_%') or n.nspname = 'se_priv') and p.prokind = 'f' loop
    d := pg_get_functiondef(f.oid);
    d := regexp_replace(d, '\mse_', 'qm_', 'g');
    d := replace(d, 'se-vitrine', 'qm-vitrine');
    if d ~* 'saborespeto' then raise exception 'função com a loja do Sabor escrita dentro: %', f.oid::regprocedure; end if;
    execute d;
    sig := regexp_replace(f.oid::regprocedure::text, '\mse_', 'qm_', 'g');
    -- mesmas permissões da função original
    if f.proacl is not null then
      execute format('revoke all on function %s from public, anon, authenticated', sig);
      for a in select grantee, privilege_type from aclexplode(f.proacl) where grantee <> f.proowner loop
        execute format('grant %s on function %s to %s', a.privilege_type, sig,
          case when a.grantee = 0 then 'public' else quote_ident((select rolname from pg_roles where oid = a.grantee)) end);
      end loop;
    end if;
  end loop;
end
$copia$;

-- ---------- gatilhos do estoque e leitura pública do salão ----------
CREATE TRIGGER qm_estoque_baixa_del AFTER DELETE ON public.qm_no FOR EACH ROW WHEN ((split_part(old.caminho, '/'::text, 1) = 'pedidos'::text)) EXECUTE FUNCTION public.qm_estoque_gatilho();
CREATE TRIGGER qm_estoque_baixa_ins AFTER INSERT ON public.qm_no FOR EACH ROW WHEN ((split_part(new.caminho, '/'::text, 1) = 'pedidos'::text)) EXECUTE FUNCTION public.qm_estoque_gatilho();

-- ---------- vitrine (fotos e vídeos que o dono sobe): pasta própria qm-vitrine ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  select 'qm-vitrine', 'qm-vitrine', public, file_size_limit, allowed_mime_types from storage.buckets where id = 'se-vitrine'
  on conflict (id) do nothing;
create policy qm_vitrine_subir on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'qm-vitrine' and public.qm_vitrine_pode(name));
create policy qm_vitrine_ver on storage.objects for select to anon, authenticated
  using (bucket_id = 'qm-vitrine' and public.qm_vitrine_pode(name));
create policy qm_vitrine_apagar on storage.objects for delete to anon, authenticated
  using (bucket_id = 'qm-vitrine' and public.qm_vitrine_pode(name));

-- ---------- tempo real: as telas ouvem as mudanças de qm_no ----------
do $rt$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'qm_no') then
    alter publication supabase_realtime add table public.qm_no;
  end if;
end $rt$;

-- ---------- cópia de segurança diária de todas as casas (4h de Brasília, últimos 14 dias) ----------
select cron.unschedule(jobid) from cron.job where jobname = 'qm-copia-diaria';
select cron.schedule('qm-copia-diaria', '0 7 * * *', $$select qm_priv.copiar(loja) from public.qm_loja$$);

-- =====================================================================
--  QUEIROZ GESTÃO · O QUE OS PLANOS TÊM A MAIS (prefixo qm_)
--  Vem depois da estrutura (10-criar-no-supabase.sql com o prefixo do plano).
--  1. o dono muda o cardápio e a cara da casa pelo painel (coleções cardapio e casa, só o dono grava);
--  2. os preços que o servidor confere saem do cardápio que o dono gravou (gatilho);
--  3. casa nova: qm_priv.nova_casa (só quem administra o banco chama);
--  4. delivery (só no Premium): pedido sem mesa, com os dados do cliente guardados à parte.
-- =====================================================================

-- ---------- 1. gravar: cardápio e cadastro da casa, só o dono ----------
do $g$ declare d text; n int; begin
  d := pg_get_functiondef('public.qm_gravar(text,jsonb,text)'::regprocedure);
  n := length(d);
  d := replace(d, 'pode text[] := array[''pedidos''', 'pode text[] := array[''cardapio'',''casa'',''pedidos''');
  d := replace(d, E'\n    if ses.papel = ''cozinha'' and', E'\n    if segs[1] in (''cardapio'', ''casa'') and ses.papel <> ''dono'' then raise exception ''sem permissão''; end if;\n    if ses.papel = ''cozinha'' and');
  if d !~ 'array\[''cardapio'',''casa'',''pedidos''' or d !~ 'in \(''cardapio'', ''casa''\) and ses.papel' then
    raise exception 'não achei onde mudar o qm_gravar'; end if;
  execute d;
end $g$;

-- leitura pública: o cardápio e a cara da casa também (o cliente precisa ver)
drop policy if exists qm_no_ler on public.qm_no;
CREATE POLICY qm_no_ler ON public.qm_no FOR SELECT TO anon, authenticated USING ((colecao = ANY (ARRAY['pedidos'::text, 'chamados'::text, 'contas'::text, 'solicitacoes'::text, 'esgotados'::text, 'fidmesa'::text, 'equipe'::text, 'vitrine'::text, 'casa'::text, 'cardapio'::text])));

-- ---------- 2. preços, mesas e prêmios saem do que o dono gravou ----------
create or replace function qm_priv.cardapio_sinc() returns trigger language plpgsql as $$
declare pr numeric;
begin
  if tg_op in ('DELETE', 'UPDATE') and split_part(old.caminho, '/', 1) = 'cardapio' then
    delete from public.qm_preco where loja = old.loja and id = split_part(old.caminho, '/', 2);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and split_part(new.caminho, '/', 1) = 'cardapio' then
    if jsonb_typeof(new.valor) <> 'object' or coalesce(trim(new.valor ->> 'nome'), '') = '' then raise exception 'item sem nome'; end if;
    if jsonb_typeof(new.valor -> 'preco') <> 'number' then raise exception 'item sem preço'; end if;
    pr := round((new.valor ->> 'preco')::numeric, 2);
    if pr < 0 or pr > 100000 then raise exception 'preço inválido'; end if;
    insert into public.qm_preco (loja, id, nome, preco, area)
    values (new.loja, split_part(new.caminho, '/', 2), left(trim(new.valor ->> 'nome'), 80), pr, coalesce(nullif(left(new.valor ->> 'area', 40), ''), 'cozinha'))
    on conflict (loja, id) do update set nome = excluded.nome, preco = excluded.preco, area = excluded.area;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.caminho = 'casa/config' then
    if jsonb_typeof(new.valor -> 'mesas') = 'number' then
      update public.qm_loja set mesas = least(300, greatest(1, floor((new.valor ->> 'mesas')::numeric)::int)) where loja = new.loja;
    end if;
    if jsonb_typeof(new.valor #> '{fidelidade,premios}') = 'array' then
      delete from public.qm_premio where loja = new.loja;
      insert into public.qm_premio (loja, id, pontos)
      select new.loja, left(x ->> 'id', 60), floor((x ->> 'pontos')::numeric)::int
      from jsonb_array_elements(new.valor #> '{fidelidade,premios}') x
      where jsonb_typeof(x -> 'pontos') = 'number' and (x ->> 'pontos')::numeric >= 1 and coalesce(x ->> 'id', '') <> ''
      on conflict (loja, id) do update set pontos = excluded.pontos;
    end if;
  end if;
  return null;
end $$;
drop trigger if exists qm_cardapio_sinc on public.qm_no;
create trigger qm_cardapio_sinc after insert or update or delete on public.qm_no for each row execute function qm_priv.cardapio_sinc();

-- ---------- 3. casa nova (só o administrador do banco chama; ninguém de fora) ----------
create or replace function qm_priv.nova_casa(p_loja text, p_config jsonb, p_cardapio jsonb,
  p_pin_dono text, p_pin_garcom text, p_pin_cozinha text) returns void language plpgsql as $$
declare k text; x jsonb;
begin
  if p_loja !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' or p_loja in ('api', 'img', 'fotos', 'fontes', 'vendor', '_casas') then raise exception 'nome de casa inválido'; end if;
  insert into public.qm_loja (loja, mesas) values (p_loja, coalesce((p_config ->> 'mesas')::int, 12)) on conflict (loja) do nothing;
  insert into public.qm_pimenta (loja) values (p_loja) on conflict do nothing;
  insert into public.qm_segredo (loja, uid, pin_hash, papel, t, padrao) values
    (p_loja, 'dono', extensions.crypt(p_pin_dono, extensions.gen_salt('bf', 8)), 'dono', 1, true),
    (p_loja, 'g1', extensions.crypt(p_pin_garcom, extensions.gen_salt('bf', 8)), 'garcom', 1, true),
    (p_loja, 'c1', extensions.crypt(p_pin_cozinha, extensions.gen_salt('bf', 8)), 'cozinha', 1, true)
  on conflict (loja, uid) do nothing;
  insert into public.qm_no (loja, caminho, valor) values
    (p_loja, 'equipe/dono', '{"nome":"Dono","papel":"dono","t":1}'),
    (p_loja, 'equipe/g1', '{"nome":"Garçom","papel":"garcom","t":1}'),
    (p_loja, 'equipe/c1', '{"nome":"Cozinha","papel":"cozinha","t":1}')
  on conflict (loja, caminho) do nothing;
  insert into public.qm_no (loja, caminho, valor) values (p_loja, 'casa/config', p_config)
  on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qm_priv.agora();
  for k, x in select * from jsonb_each(coalesce(p_cardapio, '{}'::jsonb)) loop
    insert into public.qm_no (loja, caminho, valor) values (p_loja, 'cardapio/' || k, x)
    on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qm_priv.agora();
  end loop;
end $$;
revoke all on function qm_priv.nova_casa(text, jsonb, jsonb, text, text, text) from public, anon, authenticated;
revoke all on function qm_priv.cardapio_sinc() from public, anon, authenticated;
