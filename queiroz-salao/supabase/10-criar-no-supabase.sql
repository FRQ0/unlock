-- =====================================================================
--  QUEIROZ GESTÃO · BANCO DO PROGRAMA ÚNICO NO SUPABASE DE VERDADE (prefixo qs_)
--  Cria, ao lado das tabelas em uso, as tabelas qs_* e o esquema qs_priv.
--  As funções qs_* são COPIADAS das funções se_* do Sabor do Espeto que estão no ar
--  (mesmo código, só com o nome trocado), para o programa único sair igual ao que já roda.
--  Não toca na padaria nem nas tabelas se_* (Sabor), bg_* (Bar do Gato), sh_* (Sushi).
--  Desfazer: desfazer-qs.sql
--  Gerado a partir do banco de teste (01-estrutura.sql) por pg_dump das tabelas qs_*.
-- =====================================================================
create schema if not exists qs_priv;
revoke all on schema qs_priv from public, anon, authenticated;

-- ---------- tabelas (iguais às se_* do Sabor) ----------
CREATE TABLE public.qs_aviso (
    loja text NOT NULL,
    id text NOT NULL,
    valor jsonb NOT NULL
);
CREATE TABLE public.qs_cartao_seg (
    loja text NOT NULL,
    k text NOT NULL,
    segredos text[] DEFAULT '{}'::text[] NOT NULL,
    tel text
);
CREATE TABLE public.qs_copia (
    loja text NOT NULL,
    dia date NOT NULL,
    feita timestamp with time zone DEFAULT now() NOT NULL,
    dados jsonb NOT NULL
);
CREATE TABLE public.qs_estoque (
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
CREATE TABLE public.qs_estoque_mov (
    id bigint NOT NULL,
    loja text NOT NULL,
    item text NOT NULL,
    tipo text NOT NULL,
    qtd numeric NOT NULL,
    saldo numeric NOT NULL,
    ref text,
    obs text,
    quando bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL,
    CONSTRAINT qs_estoque_mov_tipo_check CHECK ((tipo = ANY (ARRAY['entrada'::text, 'venda'::text, 'devolucao'::text, 'contagem'::text, 'perda'::text, 'inicio'::text])))
);
CREATE SEQUENCE public.qs_estoque_mov_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.qs_estoque_mov_id_seq OWNED BY public.qs_estoque_mov.id;
CREATE TABLE public.qs_fiscal (
    loja text NOT NULL,
    dados jsonb DEFAULT '{}'::jsonb NOT NULL,
    atualizado bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL
);
CREATE TABLE public.qs_limite (
    loja text NOT NULL,
    chave text NOT NULL,
    janela bigint NOT NULL,
    n integer DEFAULT 0 NOT NULL
);
CREATE TABLE public.qs_log (
    id bigint NOT NULL,
    loja text NOT NULL,
    quando timestamp with time zone DEFAULT now() NOT NULL,
    quem text,
    acao text NOT NULL,
    detalhe text
);
CREATE SEQUENCE public.qs_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.qs_log_id_seq OWNED BY public.qs_log.id;
CREATE TABLE public.qs_loja (
    loja text NOT NULL,
    mesas integer DEFAULT 12 NOT NULL,
    site text,
    validade_dias integer DEFAULT 90 NOT NULL
);
CREATE TABLE public.qs_no (
    loja text NOT NULL,
    caminho text NOT NULL,
    colecao text GENERATED ALWAYS AS (split_part(caminho, '/'::text, 1)) STORED,
    valor jsonb NOT NULL,
    atualizado bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL
);
ALTER TABLE ONLY public.qs_no REPLICA IDENTITY FULL;
CREATE TABLE public.qs_pimenta (
    loja text NOT NULL,
    segredo text DEFAULT encode(extensions.gen_random_bytes(32), 'hex'::text) NOT NULL
);
CREATE TABLE public.qs_preco (
    loja text NOT NULL,
    id text NOT NULL,
    nome text NOT NULL,
    preco numeric(10,2) NOT NULL,
    area text NOT NULL
);
CREATE TABLE public.qs_premio (
    loja text NOT NULL,
    id text NOT NULL,
    pontos integer NOT NULL,
    CONSTRAINT qs_premio_pontos_check CHECK ((pontos > 0))
);
CREATE TABLE public.qs_segredo (
    loja text NOT NULL,
    uid text NOT NULL,
    pin text,
    papel text NOT NULL,
    t bigint,
    pin_hash text,
    padrao boolean DEFAULT false NOT NULL
);
CREATE TABLE public.qs_sessao (
    token_hash text NOT NULL,
    loja text NOT NULL,
    uid text NOT NULL,
    papel text NOT NULL,
    tela text NOT NULL,
    criado bigint NOT NULL,
    expira bigint NOT NULL
);
CREATE TABLE public.qs_trava (
    loja text NOT NULL,
    uid text NOT NULL,
    falhas integer DEFAULT 0 NOT NULL,
    ate bigint DEFAULT 0 NOT NULL
);
CREATE TABLE public.qs_vitrine_chave (
    loja text NOT NULL,
    chave text DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text) NOT NULL
);
ALTER TABLE ONLY public.qs_estoque_mov ALTER COLUMN id SET DEFAULT nextval('public.qs_estoque_mov_id_seq'::regclass);
ALTER TABLE ONLY public.qs_log ALTER COLUMN id SET DEFAULT nextval('public.qs_log_id_seq'::regclass);
ALTER TABLE ONLY public.qs_aviso
    ADD CONSTRAINT qs_aviso_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qs_cartao_seg
    ADD CONSTRAINT qs_cartao_seg_pkey PRIMARY KEY (loja, k);
ALTER TABLE ONLY public.qs_copia
    ADD CONSTRAINT qs_copia_pkey PRIMARY KEY (loja, dia);
ALTER TABLE ONLY public.qs_estoque_mov
    ADD CONSTRAINT qs_estoque_mov_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.qs_estoque
    ADD CONSTRAINT qs_estoque_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qs_fiscal
    ADD CONSTRAINT qs_fiscal_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qs_limite
    ADD CONSTRAINT qs_limite_pkey PRIMARY KEY (loja, chave);
ALTER TABLE ONLY public.qs_log
    ADD CONSTRAINT qs_log_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.qs_loja
    ADD CONSTRAINT qs_loja_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qs_no
    ADD CONSTRAINT qs_no_pkey PRIMARY KEY (loja, caminho);
ALTER TABLE ONLY public.qs_pimenta
    ADD CONSTRAINT qs_pimenta_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qs_preco
    ADD CONSTRAINT qs_preco_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qs_premio
    ADD CONSTRAINT qs_premio_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qs_segredo
    ADD CONSTRAINT qs_segredo_pkey PRIMARY KEY (loja, uid);
ALTER TABLE ONLY public.qs_sessao
    ADD CONSTRAINT qs_sessao_pkey PRIMARY KEY (token_hash);
ALTER TABLE ONLY public.qs_trava
    ADD CONSTRAINT qs_trava_pkey PRIMARY KEY (loja, uid);
ALTER TABLE ONLY public.qs_vitrine_chave
    ADD CONSTRAINT qs_vitrine_chave_pkey PRIMARY KEY (loja);
CREATE INDEX qs_estoque_mov_item ON public.qs_estoque_mov USING btree (loja, item, quando DESC);
CREATE INDEX qs_estoque_mov_quando ON public.qs_estoque_mov USING btree (loja, quando DESC);
CREATE INDEX qs_log_loja ON public.qs_log USING btree (loja, quando DESC);
CREATE INDEX qs_no_colecao ON public.qs_no USING btree (loja, colecao);
CREATE INDEX qs_sessao_uid ON public.qs_sessao USING btree (loja, uid);
ALTER TABLE ONLY public.qs_estoque
    ADD CONSTRAINT qs_estoque_loja_fkey FOREIGN KEY (loja) REFERENCES public.qs_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qs_estoque_mov
    ADD CONSTRAINT qs_estoque_mov_loja_fkey FOREIGN KEY (loja) REFERENCES public.qs_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qs_fiscal
    ADD CONSTRAINT qs_fiscal_loja_fkey FOREIGN KEY (loja) REFERENCES public.qs_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qs_pimenta
    ADD CONSTRAINT qs_pimenta_loja_fkey FOREIGN KEY (loja) REFERENCES public.qs_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qs_vitrine_chave
    ADD CONSTRAINT qs_vitrine_chave_loja_fkey FOREIGN KEY (loja) REFERENCES public.qs_loja(loja) ON DELETE CASCADE;
ALTER TABLE public.qs_aviso ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_cartao_seg ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_copia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_estoque ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_estoque_mov ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_fiscal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_limite ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_loja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_no ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_pimenta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_preco ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_premio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_segredo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_sessao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_trava ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qs_vitrine_chave ENABLE ROW LEVEL SECURITY;
GRANT ALL ON TABLE public.qs_aviso TO service_role;
GRANT ALL ON TABLE public.qs_cartao_seg TO service_role;
GRANT ALL ON TABLE public.qs_estoque TO service_role;
GRANT ALL ON TABLE public.qs_estoque_mov TO service_role;
GRANT ALL ON TABLE public.qs_fiscal TO service_role;
GRANT ALL ON TABLE public.qs_limite TO service_role;
GRANT ALL ON TABLE public.qs_log TO service_role;
GRANT SELECT,USAGE ON SEQUENCE public.qs_log_id_seq TO service_role;
GRANT ALL ON TABLE public.qs_loja TO service_role;
GRANT SELECT ON TABLE public.qs_no TO anon;
GRANT SELECT ON TABLE public.qs_no TO authenticated;
GRANT ALL ON TABLE public.qs_no TO service_role;
GRANT ALL ON TABLE public.qs_pimenta TO service_role;
GRANT ALL ON TABLE public.qs_preco TO service_role;
GRANT ALL ON TABLE public.qs_premio TO service_role;
GRANT ALL ON TABLE public.qs_segredo TO service_role;
GRANT ALL ON TABLE public.qs_sessao TO service_role;
GRANT ALL ON TABLE public.qs_trava TO service_role;

-- no Supabase, tabela nova já nasce liberada para anon/authenticated: fecha tudo, como nas se_*
revoke all on public.qs_aviso, public.qs_cartao_seg, public.qs_copia, public.qs_estoque, public.qs_estoque_mov, public.qs_fiscal, public.qs_limite, public.qs_log, public.qs_loja, public.qs_no, public.qs_pimenta, public.qs_preco, public.qs_premio, public.qs_segredo, public.qs_sessao, public.qs_trava, public.qs_vitrine_chave from anon, authenticated;
revoke all on sequence public.qs_estoque_mov_id_seq, public.qs_log_id_seq from anon, authenticated;
grant select on public.qs_no to anon, authenticated;

-- ---------- funções: cópia das se_* que estão no ar, com o nome trocado ----------
do $copia$
declare f record; d text; a record; sig text;
begin
  perform set_config('check_function_bodies', 'off', true);
  for f in select p.oid, p.proacl, p.proowner from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where ((n.nspname = 'public' and p.proname like 'se\_%') or n.nspname = 'se_priv') and p.prokind = 'f' loop
    d := pg_get_functiondef(f.oid);
    d := regexp_replace(d, '\mse_', 'qs_', 'g');
    d := replace(d, 'se-vitrine', 'qs-vitrine');
    if d ~* 'saborespeto' then raise exception 'função com a loja do Sabor escrita dentro: %', f.oid::regprocedure; end if;
    execute d;
    sig := regexp_replace(f.oid::regprocedure::text, '\mse_', 'qs_', 'g');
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
CREATE TRIGGER qs_estoque_baixa_del AFTER DELETE ON public.qs_no FOR EACH ROW WHEN ((split_part(old.caminho, '/'::text, 1) = 'pedidos'::text)) EXECUTE FUNCTION public.qs_estoque_gatilho();
CREATE TRIGGER qs_estoque_baixa_ins AFTER INSERT ON public.qs_no FOR EACH ROW WHEN ((split_part(new.caminho, '/'::text, 1) = 'pedidos'::text)) EXECUTE FUNCTION public.qs_estoque_gatilho();
CREATE POLICY qs_no_ler ON public.qs_no FOR SELECT TO anon, authenticated USING ((colecao = ANY (ARRAY['pedidos'::text, 'chamados'::text, 'contas'::text, 'solicitacoes'::text, 'esgotados'::text, 'fidmesa'::text, 'equipe'::text, 'vitrine'::text])));

-- ---------- vitrine (fotos e vídeos que o dono sobe): pasta própria qs-vitrine ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  select 'qs-vitrine', 'qs-vitrine', public, file_size_limit, allowed_mime_types from storage.buckets where id = 'se-vitrine'
  on conflict (id) do nothing;
create policy qs_vitrine_subir on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'qs-vitrine' and public.qs_vitrine_pode(name));
create policy qs_vitrine_ver on storage.objects for select to anon, authenticated
  using (bucket_id = 'qs-vitrine' and public.qs_vitrine_pode(name));
create policy qs_vitrine_apagar on storage.objects for delete to anon, authenticated
  using (bucket_id = 'qs-vitrine' and public.qs_vitrine_pode(name));

-- ---------- tempo real: as telas ouvem as mudanças de qs_no ----------
do $rt$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'qs_no') then
    alter publication supabase_realtime add table public.qs_no;
  end if;
end $rt$;

-- ---------- cópia de segurança diária de todas as casas (4h de Brasília, últimos 14 dias) ----------
select cron.unschedule(jobid) from cron.job where jobname = 'qs-copia-diaria';
select cron.schedule('qs-copia-diaria', '0 7 * * *', $$select qs_priv.copiar(loja) from public.qs_loja$$);
