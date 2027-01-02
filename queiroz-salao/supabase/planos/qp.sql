-- GERADO por supabase/gerar-plano.mjs: plano premium (prefixo qp_). Não editar aqui.
-- =====================================================================
--  QUEIROZ GESTÃO · BANCO DO plano premium NO SUPABASE DE VERDADE (prefixo qp_)
--  Cria, ao lado das tabelas em uso, as tabelas qp_* e o esquema qp_priv.
--  As funções qp_* são COPIADAS das funções se_* do Sabor do Espeto que estão no ar
--  (mesmo código, só com o nome trocado), para o plano premium sair igual ao que já roda.
--  Não toca na padaria nem nas tabelas se_* (Sabor), bg_* (Bar do Gato), sh_* (Sushi).
--  Desfazer: planos/desfazer-qp.sql
--  Gerado a partir do banco de teste (01-estrutura.sql) por pg_dump das tabelas qp_*.
-- =====================================================================
create schema if not exists qp_priv;
revoke all on schema qp_priv from public, anon, authenticated;

-- ---------- tabelas (iguais às se_* do Sabor) ----------
CREATE TABLE public.qp_aviso (
    loja text NOT NULL,
    id text NOT NULL,
    valor jsonb NOT NULL
);
CREATE TABLE public.qp_cartao_seg (
    loja text NOT NULL,
    k text NOT NULL,
    segredos text[] DEFAULT '{}'::text[] NOT NULL,
    tel text
);
CREATE TABLE public.qp_copia (
    loja text NOT NULL,
    dia date NOT NULL,
    feita timestamp with time zone DEFAULT now() NOT NULL,
    dados jsonb NOT NULL
);
CREATE TABLE public.qp_estoque (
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
CREATE TABLE public.qp_estoque_mov (
    id bigint NOT NULL,
    loja text NOT NULL,
    item text NOT NULL,
    tipo text NOT NULL,
    qtd numeric NOT NULL,
    saldo numeric NOT NULL,
    ref text,
    obs text,
    quando bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL,
    CONSTRAINT qp_estoque_mov_tipo_check CHECK ((tipo = ANY (ARRAY['entrada'::text, 'venda'::text, 'devolucao'::text, 'contagem'::text, 'perda'::text, 'inicio'::text])))
);
CREATE SEQUENCE public.qp_estoque_mov_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.qp_estoque_mov_id_seq OWNED BY public.qp_estoque_mov.id;
CREATE TABLE public.qp_fiscal (
    loja text NOT NULL,
    dados jsonb DEFAULT '{}'::jsonb NOT NULL,
    atualizado bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL
);
CREATE TABLE public.qp_limite (
    loja text NOT NULL,
    chave text NOT NULL,
    janela bigint NOT NULL,
    n integer DEFAULT 0 NOT NULL
);
CREATE TABLE public.qp_log (
    id bigint NOT NULL,
    loja text NOT NULL,
    quando timestamp with time zone DEFAULT now() NOT NULL,
    quem text,
    acao text NOT NULL,
    detalhe text
);
CREATE SEQUENCE public.qp_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.qp_log_id_seq OWNED BY public.qp_log.id;
CREATE TABLE public.qp_loja (
    loja text NOT NULL,
    mesas integer DEFAULT 12 NOT NULL,
    site text,
    validade_dias integer DEFAULT 90 NOT NULL
);
CREATE TABLE public.qp_no (
    loja text NOT NULL,
    caminho text NOT NULL,
    colecao text GENERATED ALWAYS AS (split_part(caminho, '/'::text, 1)) STORED,
    valor jsonb NOT NULL,
    atualizado bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL
);
ALTER TABLE ONLY public.qp_no REPLICA IDENTITY FULL;
CREATE TABLE public.qp_pimenta (
    loja text NOT NULL,
    segredo text DEFAULT encode(extensions.gen_random_bytes(32), 'hex'::text) NOT NULL
);
CREATE TABLE public.qp_preco (
    loja text NOT NULL,
    id text NOT NULL,
    nome text NOT NULL,
    preco numeric(10,2) NOT NULL,
    area text NOT NULL
);
CREATE TABLE public.qp_premio (
    loja text NOT NULL,
    id text NOT NULL,
    pontos integer NOT NULL,
    CONSTRAINT qp_premio_pontos_check CHECK ((pontos > 0))
);
CREATE TABLE public.qp_segredo (
    loja text NOT NULL,
    uid text NOT NULL,
    pin text,
    papel text NOT NULL,
    t bigint,
    pin_hash text,
    padrao boolean DEFAULT false NOT NULL
);
CREATE TABLE public.qp_sessao (
    token_hash text NOT NULL,
    loja text NOT NULL,
    uid text NOT NULL,
    papel text NOT NULL,
    tela text NOT NULL,
    criado bigint NOT NULL,
    expira bigint NOT NULL
);
CREATE TABLE public.qp_trava (
    loja text NOT NULL,
    uid text NOT NULL,
    falhas integer DEFAULT 0 NOT NULL,
    ate bigint DEFAULT 0 NOT NULL
);
CREATE TABLE public.qp_vitrine_chave (
    loja text NOT NULL,
    chave text DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text) NOT NULL
);
ALTER TABLE ONLY public.qp_estoque_mov ALTER COLUMN id SET DEFAULT nextval('public.qp_estoque_mov_id_seq'::regclass);
ALTER TABLE ONLY public.qp_log ALTER COLUMN id SET DEFAULT nextval('public.qp_log_id_seq'::regclass);
ALTER TABLE ONLY public.qp_aviso
    ADD CONSTRAINT qp_aviso_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qp_cartao_seg
    ADD CONSTRAINT qp_cartao_seg_pkey PRIMARY KEY (loja, k);
ALTER TABLE ONLY public.qp_copia
    ADD CONSTRAINT qp_copia_pkey PRIMARY KEY (loja, dia);
ALTER TABLE ONLY public.qp_estoque_mov
    ADD CONSTRAINT qp_estoque_mov_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.qp_estoque
    ADD CONSTRAINT qp_estoque_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qp_fiscal
    ADD CONSTRAINT qp_fiscal_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qp_limite
    ADD CONSTRAINT qp_limite_pkey PRIMARY KEY (loja, chave);
ALTER TABLE ONLY public.qp_log
    ADD CONSTRAINT qp_log_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.qp_loja
    ADD CONSTRAINT qp_loja_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qp_no
    ADD CONSTRAINT qp_no_pkey PRIMARY KEY (loja, caminho);
ALTER TABLE ONLY public.qp_pimenta
    ADD CONSTRAINT qp_pimenta_pkey PRIMARY KEY (loja);
ALTER TABLE ONLY public.qp_preco
    ADD CONSTRAINT qp_preco_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qp_premio
    ADD CONSTRAINT qp_premio_pkey PRIMARY KEY (loja, id);
ALTER TABLE ONLY public.qp_segredo
    ADD CONSTRAINT qp_segredo_pkey PRIMARY KEY (loja, uid);
ALTER TABLE ONLY public.qp_sessao
    ADD CONSTRAINT qp_sessao_pkey PRIMARY KEY (token_hash);
ALTER TABLE ONLY public.qp_trava
    ADD CONSTRAINT qp_trava_pkey PRIMARY KEY (loja, uid);
ALTER TABLE ONLY public.qp_vitrine_chave
    ADD CONSTRAINT qp_vitrine_chave_pkey PRIMARY KEY (loja);
CREATE INDEX qp_estoque_mov_item ON public.qp_estoque_mov USING btree (loja, item, quando DESC);
CREATE INDEX qp_estoque_mov_quando ON public.qp_estoque_mov USING btree (loja, quando DESC);
CREATE INDEX qp_log_loja ON public.qp_log USING btree (loja, quando DESC);
CREATE INDEX qp_no_colecao ON public.qp_no USING btree (loja, colecao);
CREATE INDEX qp_sessao_uid ON public.qp_sessao USING btree (loja, uid);
ALTER TABLE ONLY public.qp_estoque
    ADD CONSTRAINT qp_estoque_loja_fkey FOREIGN KEY (loja) REFERENCES public.qp_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qp_estoque_mov
    ADD CONSTRAINT qp_estoque_mov_loja_fkey FOREIGN KEY (loja) REFERENCES public.qp_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qp_fiscal
    ADD CONSTRAINT qp_fiscal_loja_fkey FOREIGN KEY (loja) REFERENCES public.qp_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qp_pimenta
    ADD CONSTRAINT qp_pimenta_loja_fkey FOREIGN KEY (loja) REFERENCES public.qp_loja(loja) ON DELETE CASCADE;
ALTER TABLE ONLY public.qp_vitrine_chave
    ADD CONSTRAINT qp_vitrine_chave_loja_fkey FOREIGN KEY (loja) REFERENCES public.qp_loja(loja) ON DELETE CASCADE;
ALTER TABLE public.qp_aviso ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_cartao_seg ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_copia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_estoque ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_estoque_mov ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_fiscal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_limite ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_loja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_no ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_pimenta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_preco ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_premio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_segredo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_sessao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_trava ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qp_vitrine_chave ENABLE ROW LEVEL SECURITY;
GRANT ALL ON TABLE public.qp_aviso TO service_role;
GRANT ALL ON TABLE public.qp_cartao_seg TO service_role;
GRANT ALL ON TABLE public.qp_estoque TO service_role;
GRANT ALL ON TABLE public.qp_estoque_mov TO service_role;
GRANT ALL ON TABLE public.qp_fiscal TO service_role;
GRANT ALL ON TABLE public.qp_limite TO service_role;
GRANT ALL ON TABLE public.qp_log TO service_role;
GRANT SELECT,USAGE ON SEQUENCE public.qp_log_id_seq TO service_role;
GRANT ALL ON TABLE public.qp_loja TO service_role;
GRANT SELECT ON TABLE public.qp_no TO anon;
GRANT SELECT ON TABLE public.qp_no TO authenticated;
GRANT ALL ON TABLE public.qp_no TO service_role;
GRANT ALL ON TABLE public.qp_pimenta TO service_role;
GRANT ALL ON TABLE public.qp_preco TO service_role;
GRANT ALL ON TABLE public.qp_premio TO service_role;
GRANT ALL ON TABLE public.qp_segredo TO service_role;
GRANT ALL ON TABLE public.qp_sessao TO service_role;
GRANT ALL ON TABLE public.qp_trava TO service_role;

-- no Supabase, tabela nova já nasce liberada para anon/authenticated: fecha tudo, como nas se_*
revoke all on public.qp_aviso, public.qp_cartao_seg, public.qp_copia, public.qp_estoque, public.qp_estoque_mov, public.qp_fiscal, public.qp_limite, public.qp_log, public.qp_loja, public.qp_no, public.qp_pimenta, public.qp_preco, public.qp_premio, public.qp_segredo, public.qp_sessao, public.qp_trava, public.qp_vitrine_chave from anon, authenticated;
revoke all on sequence public.qp_estoque_mov_id_seq, public.qp_log_id_seq from anon, authenticated;
grant select on public.qp_no to anon, authenticated;

-- ---------- funções: cópia das se_* que estão no ar, com o nome trocado ----------
do $copia$
declare f record; d text; a record; sig text;
begin
  perform set_config('check_function_bodies', 'off', true);
  for f in select p.oid, p.proacl, p.proowner from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where ((n.nspname = 'public' and p.proname like 'se\_%') or n.nspname = 'se_priv') and p.prokind = 'f' loop
    d := pg_get_functiondef(f.oid);
    d := regexp_replace(d, '\mse_', 'qp_', 'g');
    d := replace(d, 'se-vitrine', 'qp-vitrine');
    if d ~* 'saborespeto' then raise exception 'função com a loja do Sabor escrita dentro: %', f.oid::regprocedure; end if;
    execute d;
    sig := regexp_replace(f.oid::regprocedure::text, '\mse_', 'qp_', 'g');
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
CREATE TRIGGER qp_estoque_baixa_del AFTER DELETE ON public.qp_no FOR EACH ROW WHEN ((split_part(old.caminho, '/'::text, 1) = 'pedidos'::text)) EXECUTE FUNCTION public.qp_estoque_gatilho();
CREATE TRIGGER qp_estoque_baixa_ins AFTER INSERT ON public.qp_no FOR EACH ROW WHEN ((split_part(new.caminho, '/'::text, 1) = 'pedidos'::text)) EXECUTE FUNCTION public.qp_estoque_gatilho();

-- ---------- vitrine (fotos e vídeos que o dono sobe): pasta própria qp-vitrine ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  select 'qp-vitrine', 'qp-vitrine', public, file_size_limit, allowed_mime_types from storage.buckets where id = 'se-vitrine'
  on conflict (id) do nothing;
create policy qp_vitrine_subir on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'qp-vitrine' and public.qp_vitrine_pode(name));
create policy qp_vitrine_ver on storage.objects for select to anon, authenticated
  using (bucket_id = 'qp-vitrine' and public.qp_vitrine_pode(name));
create policy qp_vitrine_apagar on storage.objects for delete to anon, authenticated
  using (bucket_id = 'qp-vitrine' and public.qp_vitrine_pode(name));

-- ---------- tempo real: as telas ouvem as mudanças de qp_no ----------
do $rt$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'qp_no') then
    alter publication supabase_realtime add table public.qp_no;
  end if;
end $rt$;

-- ---------- cópia de segurança diária de todas as casas (4h de Brasília, últimos 14 dias) ----------
select cron.unschedule(jobid) from cron.job where jobname = 'qp-copia-diaria';
select cron.schedule('qp-copia-diaria', '0 7 * * *', $$select qp_priv.copiar(loja) from public.qp_loja$$);

-- =====================================================================
--  QUEIROZ GESTÃO · O QUE OS PLANOS TÊM A MAIS (prefixo qp_)
--  Vem depois da estrutura (10-criar-no-supabase.sql com o prefixo do plano).
--  1. o dono muda o cardápio e a cara da casa pelo painel (coleções cardapio e casa, só o dono grava);
--  2. os preços que o servidor confere saem do cardápio que o dono gravou (gatilho);
--  3. casa nova: qp_priv.nova_casa (só quem administra o banco chama);
--  4. delivery (só no Premium): pedido sem mesa, com os dados do cliente guardados à parte.
-- =====================================================================

-- ---------- 1. gravar: cardápio e cadastro da casa, só o dono ----------
do $g$ declare d text; n int; begin
  d := pg_get_functiondef('public.qp_gravar(text,jsonb,text)'::regprocedure);
  n := length(d);
  d := replace(d, 'pode text[] := array[''pedidos''', 'pode text[] := array[''cardapio'',''casa'',''pedidos''');
  d := replace(d, E'\n    if ses.papel = ''cozinha'' and', E'\n    if segs[1] in (''cardapio'', ''casa'') and ses.papel <> ''dono'' then raise exception ''sem permissão''; end if;\n    if ses.papel = ''cozinha'' and');
  if d !~ 'array\[''cardapio'',''casa'',''pedidos''' or d !~ 'in \(''cardapio'', ''casa''\) and ses.papel' then
    raise exception 'não achei onde mudar o qp_gravar'; end if;
  execute d;
end $g$;

-- leitura pública: só o que o cliente precisa ver de qualquer mesa (cardápio, cara da casa, esgotados, equipe, vitrine).
-- Pedidos, chamados, contas, solicitações e quem está em cada mesa saem só pela função qp_ler (40-leitura.sql).
drop policy if exists qp_no_ler on public.qp_no;
CREATE POLICY qp_no_ler ON public.qp_no FOR SELECT TO anon, authenticated USING ((colecao = ANY (ARRAY['esgotados'::text, 'equipe'::text, 'vitrine'::text, 'casa'::text, 'cardapio'::text])));

-- ---------- 2. preços, mesas e prêmios saem do que o dono gravou ----------
create or replace function qp_priv.cardapio_sinc() returns trigger language plpgsql as $$
declare pr numeric;
begin
  if tg_op in ('DELETE', 'UPDATE') and split_part(old.caminho, '/', 1) = 'cardapio' then
    delete from public.qp_preco where loja = old.loja and id = split_part(old.caminho, '/', 2);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and split_part(new.caminho, '/', 1) = 'cardapio' then
    if jsonb_typeof(new.valor) <> 'object' or coalesce(trim(new.valor ->> 'nome'), '') = '' then raise exception 'item sem nome'; end if;
    if jsonb_typeof(new.valor -> 'preco') <> 'number' then raise exception 'item sem preço'; end if;
    pr := round((new.valor ->> 'preco')::numeric, 2);
    if pr < 0 or pr > 100000 then raise exception 'preço inválido'; end if;
    insert into public.qp_preco (loja, id, nome, preco, area)
    values (new.loja, split_part(new.caminho, '/', 2), left(trim(new.valor ->> 'nome'), 80), pr, coalesce(nullif(left(new.valor ->> 'area', 40), ''), 'cozinha'))
    on conflict (loja, id) do update set nome = excluded.nome, preco = excluded.preco, area = excluded.area;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.caminho = 'casa/config' then
    if jsonb_typeof(new.valor -> 'mesas') = 'number' then
      update public.qp_loja set mesas = least(300, greatest(1, floor((new.valor ->> 'mesas')::numeric)::int)) where loja = new.loja;
    end if;
    if jsonb_typeof(new.valor #> '{fidelidade,premios}') = 'array' then
      delete from public.qp_premio where loja = new.loja;
      insert into public.qp_premio (loja, id, pontos)
      select new.loja, left(x ->> 'id', 60), floor((x ->> 'pontos')::numeric)::int
      from jsonb_array_elements(new.valor #> '{fidelidade,premios}') x
      where jsonb_typeof(x -> 'pontos') = 'number' and (x ->> 'pontos')::numeric >= 1 and coalesce(x ->> 'id', '') <> ''
      on conflict (loja, id) do update set pontos = excluded.pontos;
    end if;
  end if;
  return null;
end $$;
drop trigger if exists qp_cardapio_sinc on public.qp_no;
create trigger qp_cardapio_sinc after insert or update or delete on public.qp_no for each row execute function qp_priv.cardapio_sinc();

-- ---------- 3. casa nova (só o administrador do banco chama; ninguém de fora) ----------
-- código já usado neste plano: recusa, para uma casa nova nunca apagar o cardápio e os ajustes de outra.
-- Para atualizar de propósito uma casa que já existe, passe p_atualizar => true.
drop function if exists qp_priv.nova_casa(text, jsonb, jsonb, text, text, text);
create or replace function qp_priv.nova_casa(p_loja text, p_config jsonb, p_cardapio jsonb,
  p_pin_dono text, p_pin_garcom text, p_pin_cozinha text, p_atualizar boolean default false) returns void language plpgsql as $$
declare k text; x jsonb;
begin
  if p_loja !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' or p_loja in ('api', 'img', 'fotos', 'fontes', 'vendor', '_casas') then raise exception 'nome de casa inválido'; end if;
  perform pg_advisory_xact_lock(hashtext('qp-nova-casa:' || p_loja));
  if not coalesce(p_atualizar, false) and (exists (select 1 from public.qp_loja where loja = p_loja)
     or exists (select 1 from public.qp_no where loja = p_loja)) then
    raise exception 'já existe uma casa com o código "%" neste plano: escolha outro código (ou passe p_atualizar => true para atualizar essa casa)', p_loja;
  end if;
  insert into public.qp_loja (loja, mesas) values (p_loja, coalesce((p_config ->> 'mesas')::int, 12)) on conflict (loja) do nothing;
  insert into public.qp_pimenta (loja) values (p_loja) on conflict do nothing;
  insert into public.qp_segredo (loja, uid, pin_hash, papel, t, padrao) values
    (p_loja, 'dono', extensions.crypt(p_pin_dono, extensions.gen_salt('bf', 8)), 'dono', 1, true),
    (p_loja, 'g1', extensions.crypt(p_pin_garcom, extensions.gen_salt('bf', 8)), 'garcom', 1, true),
    (p_loja, 'c1', extensions.crypt(p_pin_cozinha, extensions.gen_salt('bf', 8)), 'cozinha', 1, true)
  on conflict (loja, uid) do nothing;
  insert into public.qp_no (loja, caminho, valor) values
    (p_loja, 'equipe/dono', '{"nome":"Dono","papel":"dono","t":1}'),
    (p_loja, 'equipe/g1', '{"nome":"Garçom","papel":"garcom","t":1}'),
    (p_loja, 'equipe/c1', '{"nome":"Cozinha","papel":"cozinha","t":1}')
  on conflict (loja, caminho) do nothing;
  insert into public.qp_no (loja, caminho, valor) values (p_loja, 'casa/config', p_config)
  on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qp_priv.agora();
  for k, x in select * from jsonb_each(coalesce(p_cardapio, '{}'::jsonb)) loop
    insert into public.qp_no (loja, caminho, valor) values (p_loja, 'cardapio/' || k, x)
    on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qp_priv.agora();
  end loop;
end $$;
revoke all on function qp_priv.nova_casa(text, jsonb, jsonb, text, text, text, boolean) from public, anon, authenticated;
revoke all on function qp_priv.cardapio_sinc() from public, anon, authenticated;

-- =====================================================================
--  QUEIROZ GESTÃO · DELIVERY (só no plano Premium, prefixo qp_)
--  O cliente pede pelo mesmo cardápio, sem mesa. Nome, celular e endereço ficam numa tabela
--  que ninguém de fora lê (qp_entrega); o pedido (que as telas leem) leva só o primeiro nome.
--  O pedido chega como "aguardando": o garçom (ou o caixa) confere e aprova antes de ir para a cozinha e a impressora.
-- =====================================================================
create table if not exists public.qp_entrega (
  loja text not null, id text not null, criado bigint not null, dados jsonb not null,
  primary key (loja, id)
);
revoke all on public.qp_entrega from anon, authenticated;
alter table public.qp_entrega enable row level security;

create or replace function qp_priv.novo_delivery(p_loja text, v jsonb) returns jsonb language plpgsql as $$
declare e jsonb := v -> 'entrega'; it record; gid text; nome text; tel text; ender text; forma text; troco text; obs text; agora bigint := qp_priv.agora();
begin
  if jsonb_typeof(e) <> 'object' then raise exception 'entrega inválida'; end if;
  gid := e ->> 'id';
  if gid is null or gid !~ '^[a-z0-9]{6,24}$' then raise exception 'entrega inválida'; end if;
  nome := qp_priv.texto(e -> 'nome', 40);
  if nome is null or length(nome) < 2 then raise exception 'diga seu nome'; end if;
  tel := regexp_replace(coalesce(e ->> 'tel', ''), '\D', '', 'g');
  if length(tel) not between 10 and 13 then raise exception 'celular inválido'; end if;
  ender := qp_priv.texto(e -> 'endereco', 200);
  if ender is null or length(ender) < 8 then raise exception 'diga o endereço completo'; end if;
  forma := e ->> 'forma';
  if forma is null or forma not in ('Pix', 'Cartão', 'Dinheiro') then raise exception 'escolha como vai pagar'; end if;
  troco := qp_priv.texto(e -> 'troco', 20);
  obs := qp_priv.texto(e -> 'obs', 140);
  if not qp_priv.limite(p_loja, 'entrega:' || tel, 12, 600000) or not qp_priv.limite(p_loja, 'entrega', 300, 600000) then
    raise exception 'muitos pedidos agora, tente de novo em alguns minutos'; end if;
  select * into it from qp_priv.itens_ok(p_loja, v -> 'itens');
  insert into public.qp_entrega (loja, id, criado, dados)
  values (p_loja, gid, agora, jsonb_strip_nulls(jsonb_build_object('nome', nome, 'tel', tel, 'endereco', ender, 'forma', forma, 'troco', troco, 'obs', obs)))
  on conflict (loja, id) do nothing; -- a mesma entrega chega em um pedido por área
  return jsonb_build_object('mesa', 'Delivery', 'itens', it.itens, 'criado', agora, 'area', it.area, 'origem', 'delivery',
    'status', 'aguardando', 'pago', false, 'entrega', jsonb_build_object('id', gid, 'nome', qp_priv.primeiro(nome), 'forma', forma));
end $$;
revoke all on function qp_priv.novo_delivery(text, jsonb) from public, anon, authenticated;

-- o pedido do cliente com "entrega" vira delivery; o resto continua igual
do $d$ declare d text; begin
  d := pg_get_functiondef('qp_priv.novo_do_cliente(text,text,jsonb)'::regprocedure);
  d := replace(d, E'if jsonb_typeof(v) <> ''object'' then raise exception ''valor inválido''; end if;',
    E'if jsonb_typeof(v) <> ''object'' then raise exception ''valor inválido''; end if;\n  if p_col = ''pedidos'' and v ? ''entrega'' then return qp_priv.novo_delivery(p_loja, v); end if;');
  if d !~ 'novo_delivery' then raise exception 'não achei onde mudar o novo_do_cliente'; end if;
  execute d;
end $d$;

-- a equipe (garçom, gerente, dono) lê nome, celular e endereço das entregas dos últimos 3 dias
create or replace function public.qp_entregas(p_loja text, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ses record;
begin
  select * into ses from qp_priv.sessao(p_loja, p_token);
  if ses.uid is null or ses.papel not in ('garcom', 'gerente', 'dono') then raise exception 'sem permissão'; end if;
  delete from public.qp_entrega where loja = p_loja and criado < qp_priv.agora() - 30 * 86400000::bigint;
  return coalesce((select jsonb_object_agg(id, dados) from public.qp_entrega where loja = p_loja and criado > qp_priv.agora() - 3 * 86400000::bigint), '{}'::jsonb);
end $$;
revoke all on function public.qp_entregas(text, text) from public, anon, authenticated;
grant execute on function public.qp_entregas(text, text) to anon, authenticated;

-- =====================================================================
--  QUEIROZ GESTÃO · LEITURA PROTEGIDA (prefixo qp_)
--  Antes, quem tinha o link lia pedidos, contas e chamados de todas as casas do plano.
--  Agora:
--   - a equipe (com a sessão do PIN) lê tudo da própria casa;
--   - o cliente lê só o que é da mesa dele (pedidos, chamados, solicitações, quem está na mesa);
--   - o delivery lê só os próprios pedidos (pelo número que o celular guardou);
--   - o programa das impressoras lê só os pedidos, com uma chave própria que o dono gera no painel;
--   - contas (o caixa) só a equipe.
--  O tempo real avisa só "mudou tal pedido" (tabela qp_sinal, sem o conteúdo); cada tela busca de novo
--  pelo qp_ler, que confere quem pode ver.
-- =====================================================================

-- chave do programa das impressoras (uma por casa; gerar de novo troca a chave e desliga a antiga)
create table if not exists public.qp_imp_chave (
  loja text primary key, chave_hash text not null, criado bigint not null
);
revoke all on public.qp_imp_chave from anon, authenticated;
alter table public.qp_imp_chave enable row level security;

create or replace function public.qp_impressora_chave(p_loja text, p_token text default null) returns text
language plpgsql security definer set search_path = public as $$
declare ses record; tok text;
begin
  select * into ses from qp_priv.sessao(p_loja, p_token);
  if ses.papel is distinct from 'dono' and ses.papel is distinct from 'gerente' then raise exception 'entre de novo no painel do dono'; end if;
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.qp_imp_chave (loja, chave_hash, criado) values (p_loja, qp_priv.sha(tok), qp_priv.agora())
  on conflict (loja) do update set chave_hash = excluded.chave_hash, criado = excluded.criado;
  perform qp_priv.log(p_loja, ses.uid, 'chave das impressoras', 'gerada');
  return tok;
end $$;
revoke all on function public.qp_impressora_chave(text, text) from public, anon, authenticated;
grant execute on function public.qp_impressora_chave(text, text) to anon, authenticated;

-- ler pedidos, chamados, solicitações, contas e quem está na mesa
create or replace function public.qp_ler(p_loja text, p_col text, p_token text default null, p_mesa text default null,
  p_caminhos text[] default null, p_desde bigint default null, p_offset int default 0, p_imp text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare equipe boolean; m text;
begin
  if p_col is null or p_col not in ('pedidos', 'chamados', 'solicitacoes', 'fidmesa', 'contas') then raise exception 'sem permissão'; end if;
  if p_caminhos is not null and cardinality(p_caminhos) > 300 then raise exception 'pedido grande demais'; end if;
  equipe := exists (select 1 from qp_priv.sessao(p_loja, p_token))
    or (p_col = 'pedidos' and p_imp is not null and length(p_imp) between 40 and 100
        and exists (select 1 from public.qp_imp_chave c where c.loja = p_loja and c.chave_hash = qp_priv.sha(p_imp)));
  if not equipe then
    if p_col = 'contas' then raise exception 'sem permissão'; end if;
    if p_mesa ~ '^[0-9]{1,3}$' then m := (p_mesa::int)::text; end if;
    if m is null and p_caminhos is null then raise exception 'sem permissão'; end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('caminho', x.caminho, 'valor', x.valor, 'atualizado', x.atualizado) order by x.caminho)
    from (select n.caminho, n.valor, n.atualizado from public.qp_no n
      where n.loja = p_loja and n.colecao = p_col
        and (p_caminhos is null or n.caminho = any (p_caminhos))
        and (p_desde is null or n.atualizado >= p_desde or (p_col = 'pedidos' and n.valor ->> 'pago' = 'false'))
        and (equipe
          or (p_col = 'fidmesa' and m is not null and n.caminho = 'fidmesa/' || m)
          or (p_col <> 'fidmesa' and m is not null and n.valor ->> 'mesa' = m)
          or (p_col = 'pedidos' and p_caminhos is not null and n.valor ->> 'mesa' = 'Delivery'))
      order by n.caminho offset greatest(coalesce(p_offset, 0), 0) limit 1000) x), '[]'::jsonb);
end $$;
revoke all on function public.qp_ler(text, text, text, text, text[], bigint, int, text) from public, anon, authenticated;
grant execute on function public.qp_ler(text, text, text, text, text[], bigint, int, text) to anon, authenticated;

-- aviso de mudança para o tempo real: só o caminho e a hora (sem o conteúdo)
create table if not exists public.qp_sinal (
  loja text not null, caminho text not null, atualizado bigint not null,
  primary key (loja, caminho)
);
alter table public.qp_sinal enable row level security;
drop policy if exists qp_sinal_ler on public.qp_sinal;
create policy qp_sinal_ler on public.qp_sinal for select to anon, authenticated using (true);
grant select on public.qp_sinal to anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'qp_sinal') then
    alter publication supabase_realtime add table public.qp_sinal;
  end if;
end $$;

create or replace function qp_priv.sinal() returns trigger language plpgsql security definer set search_path = public as $$
declare r record := coalesce(new, old); agora bigint := qp_priv.agora();
begin
  if split_part(r.caminho, '/', 1) not in ('pedidos', 'chamados', 'solicitacoes', 'fidmesa', 'contas') then return null; end if;
  insert into public.qp_sinal (loja, caminho, atualizado) values (r.loja, r.caminho, agora)
  on conflict (loja, caminho) do update set atualizado = excluded.atualizado;
  -- limpeza: no máximo 1 vez por hora tira os avisos de mais de 2 dias
  if qp_priv.limite(r.loja, 'limpa-sinal', 1, 3600000) then
    delete from public.qp_sinal where loja = r.loja and atualizado < agora - 2 * 86400000::bigint;
  end if;
  return null;
end $$;
revoke all on function qp_priv.sinal() from public, anon, authenticated;
drop trigger if exists qp_sinal on public.qp_no;
create trigger qp_sinal after insert or update or delete on public.qp_no for each row execute function qp_priv.sinal();

-- ---------- PIN: cada casa nasce com PIN próprio, e o PIN de fábrica tem que ser trocado na primeira entrada ----------
-- a própria pessoa troca o PIN (precisa do PIN atual); sai do "de fábrica"
create or replace function public.qp_trocar_meu_pin(p_loja text, p_atual text, p_novo text, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare ses record; seg record;
begin
  -- aqui vale também a sessão de quem ainda está com o PIN de fábrica (é justamente para trocá-lo)
  select s.uid into ses from public.qp_sessao s
  where p_token is not null and length(p_token) between 40 and 100 and s.token_hash = qp_priv.sha(p_token) and s.loja = p_loja and s.expira > qp_priv.agora();
  if ses.uid is null then raise exception 'entre de novo com o PIN'; end if;
  select * into seg from public.qp_segredo where loja = p_loja and uid = ses.uid;
  if seg.pin_hash is null or p_atual !~ '^[0-9]{4,6}$' or extensions.crypt(p_atual, seg.pin_hash) <> seg.pin_hash then raise exception 'PIN atual errado'; end if;
  if p_novo is null or p_novo !~ '^[0-9]{4}$' then raise exception 'PIN precisa ter 4 números'; end if;
  if p_novo = p_atual then raise exception 'escolha um PIN diferente do atual'; end if;
  if p_novo in ('0000','1111','2222','3333','4444','5555','6666','7777','8888','9999','1234','4321','1212','0123','2580','1122','1010','2020','0101') then
    raise exception 'PIN fácil demais, escolha outro'; end if;
  update public.qp_segredo set pin_hash = extensions.crypt(p_novo, extensions.gen_salt('bf', 8)), padrao = false where loja = p_loja and uid = ses.uid;
  -- os outros aparelhos dessa pessoa saem (este continua)
  delete from public.qp_sessao where loja = p_loja and uid = ses.uid and token_hash <> qp_priv.sha(p_token);
  perform qp_priv.log(p_loja, ses.uid, 'trocou o próprio PIN', null);
end $$;
revoke all on function public.qp_trocar_meu_pin(text, text, text, text) from public, anon, authenticated;
grant execute on function public.qp_trocar_meu_pin(text, text, text, text) to anon, authenticated;

-- enquanto o PIN for o de fábrica, a sessão só serve para trocar o PIN (não lê nem grava nada)
do $s$ declare d text; begin
  d := pg_get_functiondef('qp_priv.sessao(text,text)'::regprocedure);
  if d !~ 'padrao' then
    d := replace(d, 'and s.expira > qp_priv.agora()',
      E'and s.expira > qp_priv.agora()\n    and not exists (select 1 from public.qp_segredo g where g.loja = s.loja and g.uid = s.uid and g.padrao)');
    if d !~ 'padrao' then raise exception 'não achei onde mudar a qp_priv.sessao'; end if;
    execute d;
  end if;
end $s$;

-- =====================================================================
--  QUEIROZ GESTÃO · REFORÇO DE SEGURANÇA E LGPD (prefixo qp_)  ·  2/1/2027
--  Vem depois de 40-leitura.sql. Pode rodar de novo sem estragar nada (tudo "create or replace").
--  Linhas que começam com "--@premium ", "--@clube " ou "--@basico " só valem nesses planos
--  (o gerar-plano.mjs tira o marcador no plano certo e apaga a linha nos outros).
--
--  O que muda:
--   1. fotos e vídeos: só sobe ou apaga quem pediu uma licença de 10 minutos com o PIN do dono
--      (antes a chave da pasta ia no próprio link público da foto);
--   2. mesa: cada plaquinha tem um código (t) que só o dono vê no painel; sem ele ninguém de fora lê
--      os pedidos, chamados e quem está na mesa. O celular sempre vê o que ele mesmo mandou (recibo);
--   3. tempo real: o aviso diz só "mudou algo na mesa 5" (antes mostrava o número de cada pedido);
--   4. cancelar chamado: só o celular que chamou ou quem está na mesa (com o código da plaquinha);
--   5. PIN: a trava conta por aparelho (IP) e, no total, no máximo 20 erros por hora para cada pessoa;
--      ninguém de fora consegue mais travar o dono errando o PIN de um lugar só;
--   6. clube: celular + nome abre a comanda, mas só o celular que criou o cartão (ou o garçom) troca
--      pontos e apaga o cartão. Promoções guardam a prova do aceite (hora, IP e versão do texto);
--   7. garçom e cozinha: preço do pedido sai sempre do cardápio; pontos só até o que a comanda gastou;
--   8. Básico: troca de pontos e estoque fechados no banco (antes só escondidos na tela);
--   9. registro de acesso (Marco Civil, art. 15): quem fez o quê, quando e de que IP, por 6 meses;
--  10. limpeza diária automática (nome nos pedidos, cartões parados, registros antigos, entregas) e
--      "apagar meus dados" também tira a pessoa das cópias de segurança.
-- =====================================================================

-- ---------- ajudantes ----------
-- IP de quem chamou (o Supabase passa os cabeçalhos da requisição; fora dele fica "sem-ip")
create or replace function qp_priv.ip() returns text language sql stable as $$
  select left(coalesce(nullif(h ->> 'cf-connecting-ip', ''), nullif(h ->> 'x-real-ip', ''),
    nullif(btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''), 'sem-ip'), 60)
  from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json h) x $$;

-- registro de acesso (Marco Civil): guardado 6 meses, ninguém de fora lê
create table if not exists public.qp_acesso (
  id bigint generated always as identity primary key,
  loja text not null, quando timestamptz not null default now(), ip text not null, acao text not null
);
create index if not exists qp_acesso_loja on public.qp_acesso (loja, quando desc);
alter table public.qp_acesso enable row level security;
revoke all on public.qp_acesso from anon, authenticated;
create or replace function qp_priv.acesso(p_loja text, p_acao text) returns void language sql as $$
  insert into public.qp_acesso (loja, ip, acao) values (p_loja, qp_priv.ip(), left(p_acao, 120)) $$;

-- código da plaquinha de cada mesa (não dá para adivinhar: sai do segredo da casa)
create or replace function qp_priv.mesa_t(p_loja text, p_mesa text) returns text language sql stable as $$
  select left(encode(extensions.hmac('mesa:' || p_loja || ':' || p_mesa, (select segredo from public.qp_pimenta where loja = p_loja), 'sha256'), 'hex'), 16) $$;
create or replace function qp_priv.mesa_t_ok(p_loja text, p_mesa text, p_t text) returns boolean language sql stable as $$
  select p_t is not null and p_t ~ '^[a-f0-9]{16}$' and p_mesa is not null and p_t = qp_priv.mesa_t(p_loja, p_mesa) $$;
-- recibo do celular: o aparelho guarda um código aleatório e manda junto; o banco guarda só o embaralhado
create or replace function qp_priv.rh(p_rc text) returns text language sql immutable as $$
  select case when p_rc ~ '^[a-f0-9]{32,64}$' then qp_priv.sha(p_rc) end $$;

-- ---------- 2. links das plaquinhas (só o dono ou gerente) ----------
create or replace function public.qp_mesas_links(p_loja text, p_token text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ses record;
begin
  select * into ses from qp_priv.sessao(p_loja, p_token);
  if ses.papel is distinct from 'dono' and ses.papel is distinct from 'gerente' then raise exception 'entre de novo no painel do dono'; end if;
  return (select jsonb_object_agg(m::text, qp_priv.mesa_t(p_loja, m::text)) from generate_series(1, (select mesas from qp_loja where loja = p_loja)) m);
end $$;
revoke all on function public.qp_mesas_links(text, text) from public, anon, authenticated;
grant execute on function public.qp_mesas_links(text, text) to anon, authenticated;

-- ---------- pedido, chamado e solicitação do cliente: leva o recibo do celular ----------
create or replace function qp_priv.novo_do_cliente(p_loja text, p_col text, v jsonb) returns jsonb language plpgsql as $$
declare m text; it record; cm record; r jsonb; tipo text; pg text; fp jsonb; x jsonb; rh text := qp_priv.rh(v ->> 'rc');
begin
  if jsonb_typeof(v) <> 'object' then raise exception 'valor inválido'; end if;
  if p_col = 'pedidos' and v ? 'entrega' then r := qp_priv.novo_delivery(p_loja, v) || jsonb_strip_nulls(jsonb_build_object('rh', rh)); perform qp_priv.acesso(p_loja, 'delivery novo'); return r; end if;
  m := qp_priv.mesa_ok(p_loja, v -> 'mesa');
  select * into cm from qp_priv.comanda_ok(p_loja, v);
  if not qp_priv.limite(p_loja, 'mesa:' || m, 40, 600000) then raise exception 'muitos envios nesta mesa, chame o garçom'; end if;
  if p_col in ('pedidos', 'solicitacoes') then
    select * into it from qp_priv.itens_ok(p_loja, v -> 'itens');
    r := jsonb_build_object('mesa', m, 'itens', it.itens, 'criado', qp_priv.agora());
    if p_col = 'pedidos' then
      r := r || jsonb_build_object('area', it.area, 'origem', 'mesa', 'status', 'novo', 'pago', false);
    else
      r := r || jsonb_build_object('status', 'aberto') || jsonb_strip_nulls(jsonb_build_object('obs', qp_priv.texto(v -> 'obs', 140)));
    end if;
  else
    tipo := v ->> 'tipo';
    if tipo not in ('garcom', 'conta') then raise exception 'chamado inválido'; end if;
    r := jsonb_build_object('mesa', m, 'tipo', tipo, 'status', 'aberto', 'criado', qp_priv.agora());
    if tipo = 'garcom' then r := r || jsonb_strip_nulls(jsonb_build_object('motivo', qp_priv.texto(v -> 'motivo', 60))); end if;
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
  -- o pedido foi feito com o código da plaquinha? (o garçom vê; sem ele pode ser alguém de fora)
  r := r || jsonb_strip_nulls(jsonb_build_object('rh', rh, 'naMesa', case when qp_priv.mesa_t_ok(p_loja, m, v ->> 'mt') then true end));
  perform qp_priv.acesso(p_loja, p_col || ' novo · mesa ' || m);
  return r;
end $$;
revoke all on function qp_priv.novo_do_cliente(text, text, jsonb) from public, anon, authenticated;

-- ---------- 3 e 4 e 7. gravar ----------
create or replace function public.qp_gravar(p_loja text, p_ops jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  op jsonb; c text; v jsonb; segs text[]; linha text; atual jsonb; k text; x jsonb; ses record; velho jsonb;
  pode text[] := array['cardapio','casa','pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','cartoes'];
  publicas text[] := array['pedidos','chamados','contas','solicitacoes','fidmesa'];
  antes jsonb := '{}'::jsonb; cfg jsonb; janela bigint; teto numeric; agora bigint := qp_priv.agora();
  i jsonb; pr record; its jsonb; livre boolean;
begin
  if not exists (select 1 from qp_loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 400 then raise exception 'pedido inválido'; end if;
  select * into ses from qp_priv.sessao(p_loja, p_token);
  if ses.uid is null and jsonb_array_length(p_ops) > 6 then raise exception 'sem permissão'; end if;
  livre := ses.papel in ('dono', 'gerente');
  for op in select * from jsonb_array_elements(p_ops) loop
    c := op ->> 'c'; v := op -> 'v';
    if v = 'null'::jsonb then v := null; end if;
    if c is null or c !~ '^[A-Za-z0-9_-]{1,60}(/[A-Za-z0-9_ -]{1,60}){0,5}$' then raise exception 'caminho inválido'; end if;
    if v is not null and length(v::text) > 20000 then raise exception 'valor grande demais'; end if;
    segs := string_to_array(c, '/');
    if not segs[1] = any(pode) then raise exception 'sem permissão'; end if;

    if ses.uid is null then
      if cardinality(segs) = 2 and segs[1] in ('pedidos', 'chamados', 'solicitacoes') and v is not null then
        if exists (select 1 from qp_no where loja = p_loja and caminho = c) then raise exception 'sem permissão'; end if;
        if jsonb_typeof(v) = 'object' then v := v || jsonb_strip_nulls(jsonb_build_object('mt', op ->> 'mt', 'rc', coalesce(v ->> 'rc', op ->> 'rc'))); end if;
        insert into qp_no (loja, caminho, valor) values (p_loja, c, qp_priv.novo_do_cliente(p_loja, segs[1], v));
      elsif cardinality(segs) = 2 and segs[1] = 'chamados' and v is null then
        -- cancelar o chamado: só o celular que chamou (recibo) ou quem está na mesa (código da plaquinha)
        select valor into velho from qp_no where loja = p_loja and caminho = c;
        if velho is null or velho ->> 'status' <> 'aberto' then continue; end if;
        if not coalesce(velho ->> 'rh' = qp_priv.rh(op ->> 'rc'), false)
           and not coalesce(qp_priv.mesa_t_ok(p_loja, velho ->> 'mesa', op ->> 'mt'), false) then raise exception 'sem permissão'; end if;
        delete from qp_no where loja = p_loja and caminho = c and valor ->> 'status' = 'aberto';
      else
        raise exception 'sem permissão';
      end if;
      continue;
    end if;

    if segs[1] in ('cardapio', 'casa') and ses.papel <> 'dono' then raise exception 'sem permissão'; end if;
    if ses.papel = 'cozinha' and segs[1] not in ('pedidos', 'esgotados') then raise exception 'sem permissão'; end if;
    if cardinality(segs) = 1 and ses.papel <> 'dono' then raise exception 'sem permissão'; end if;

    -- garçom e cozinha: o preço do pedido sai do cardápio (ninguém lança item por R$ 0 ou muda o valor)
    if segs[1] = 'pedidos' and not livre then
      if cardinality(segs) >= 3 and segs[3] = 'itens' then raise exception 'só o dono ou o gerente muda os itens de um pedido já feito'; end if;
      if cardinality(segs) = 2 and v is not null then
        if jsonb_typeof(v -> 'itens') <> 'array' or jsonb_array_length(v -> 'itens') > 60 then raise exception 'itens inválidos'; end if;
        select valor into velho from qp_no where loja = p_loja and caminho = c;
        its := '[]'::jsonb;
        for i in select * from jsonb_array_elements(v -> 'itens') loop
          select * into pr from qp_preco where loja = p_loja and id = i ->> 'id';
          if found then
            i := i || jsonb_build_object('preco', pr.preco, 'nome', coalesce(nullif(i ->> 'nome', ''), pr.nome));
          elsif velho is not null and exists (select 1 from jsonb_array_elements(velho -> 'itens') o where o ->> 'id' = i ->> 'id' and o -> 'preco' = i -> 'preco') then
            null; -- item que já estava no pedido (ex.: prêmio lançado pelo servidor) continua como estava
          else
            raise exception 'item fora do cardápio: %', left(i ->> 'id', 40);
          end if;
          its := its || jsonb_build_array(i);
        end loop;
        v := jsonb_set(v, '{itens}', its);
      end if;
    end if;

    -- clube de pontos: o garçom só dá pontos até o que a comanda gastou, uma vez a cada intervalo da casa
    if segs[1] = 'cartoes' and not livre then
      if cardinality(segs) <> 3 or segs[3] not in ('pontos', 'visitas', 'tSelo') then raise exception 'sem permissão'; end if;
      k := segs[2];
      if not antes ? k then
        antes := antes || jsonb_build_object(k, coalesce((select valor from qp_no where loja = p_loja and caminho = 'cartoes/' || k), 'null'::jsonb));
      end if;
      velho := antes -> k;
      if velho is null or velho = 'null'::jsonb then raise exception 'cartão não encontrado'; end if;
      select valor -> 'fidelidade' into cfg from qp_no where loja = p_loja and caminho = 'casa/config';
      janela := floor(coalesce((cfg ->> 'intervaloHoras')::numeric, 12) * 3600000)::bigint;
      if coalesce((velho ->> 'tSelo')::bigint, 0) + janela > agora then raise exception 'este cartão já ganhou pontos agora há pouco'; end if;
      if segs[3] = 'pontos' then
        select floor(coalesce(sum((it2 ->> 'preco')::numeric * (it2 ->> 'qtd')::numeric), 0) * coalesce((cfg ->> 'pontosPorReal')::numeric, 1)) + 1 into teto
        from qp_no n, jsonb_array_elements(n.valor -> 'itens') it2
        where n.loja = p_loja and n.colecao = 'pedidos' and n.valor ->> 'comanda' = k and n.atualizado > agora - 86400000 and coalesce(it2 ->> 'premio', '') <> 'true';
        if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric < 0
           or (v #>> '{}')::numeric > coalesce((velho ->> 'pontos')::numeric, 0) + teto then raise exception 'pontos acima do que a comanda gastou'; end if;
      elsif segs[3] = 'visitas' then
        if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric > coalesce((velho ->> 'visitas')::numeric, 0) + 1 then raise exception 'sem permissão'; end if;
      elsif segs[3] = 'tSelo' then
        if jsonb_typeof(v) <> 'number' or abs((v #>> '{}')::numeric - agora) > 600000 then raise exception 'hora inválida'; end if;
      end if;
    end if;

    if segs[1] = any(publicas) then
      if cardinality(segs) = 2 then v := qp_priv.publico_col(segs[1], v);
      elsif cardinality(segs) = 3 and segs[1] <> 'fidmesa' and segs[3] in ('final', 's', 'tel', 'celular', 'rh') then continue;
      elsif cardinality(segs) = 3 and segs[3] = 'cliente' and v is not null then v := to_jsonb(qp_priv.primeiro(v #>> '{}'));
      elsif cardinality(segs) = 3 and segs[1] = 'fidmesa' then v := qp_priv.publico(v);
      elsif cardinality(segs) = 4 and segs[1] = 'fidmesa' and segs[4] in ('final', 's', 'tel', 'celular') then continue;
      elsif cardinality(segs) = 4 and segs[1] = 'fidmesa' and segs[4] = 'nome' and v is not null then v := to_jsonb(qp_priv.primeiro(v #>> '{}'));
      end if;
    end if;

    if cardinality(segs) = 1 then
      delete from qp_no where loja = p_loja and colecao = segs[1];
      if jsonb_typeof(v) = 'object' then
        for k, x in select * from jsonb_each(v) loop
          insert into qp_no (loja, caminho, valor) values (p_loja, segs[1] || '/' || k, case when segs[1] = any(publicas) then qp_priv.publico_col(segs[1], x) else x end);
        end loop;
      end if;
    elsif cardinality(segs) = 2 then
      if v is null then
        delete from qp_no where loja = p_loja and caminho = c;
      else
        -- a equipe regravou o pedido inteiro: o recibo do celular do cliente continua valendo
        select valor ->> 'rh' into k from qp_no where loja = p_loja and caminho = c;
        if k is not null and jsonb_typeof(v) = 'object' then v := v || jsonb_build_object('rh', k); end if;
        insert into qp_no (loja, caminho, valor) values (p_loja, c, v)
        on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qp_priv.agora();
      end if;
    else
      linha := segs[1] || '/' || segs[2];
      select valor into atual from qp_no where loja = p_loja and caminho = linha for update;
      atual := qp_jset(coalesce(atual, '{}'::jsonb), segs[3:], v);
      if atual = '{}'::jsonb then
        delete from qp_no where loja = p_loja and caminho = linha;
      else
        insert into qp_no (loja, caminho, valor) values (p_loja, linha, atual)
        on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = qp_priv.agora();
      end if;
    end if;
  end loop;
end $$;
revoke all on function public.qp_gravar(text, jsonb, text) from public, anon, authenticated;
grant execute on function public.qp_gravar(text, jsonb, text) to anon, authenticated;

-- ---------- 2. ler: de fora, só com o código da plaquinha (a mesa toda) ou o recibo (o que o celular mandou) ----------
drop function if exists public.qp_ler(text, text, text, text, text[], bigint, integer, text);
create or replace function public.qp_ler(p_loja text, p_col text, p_token text default null, p_mesa text default null,
  p_caminhos text[] default null, p_desde bigint default null, p_offset int default 0, p_imp text default null,
  p_mt text default null, p_rc text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare equipe boolean; m text; rh text;
begin
  if p_col is null or p_col not in ('pedidos', 'chamados', 'solicitacoes', 'fidmesa', 'contas') then raise exception 'sem permissão'; end if;
  if p_caminhos is not null and cardinality(p_caminhos) > 300 then raise exception 'pedido grande demais'; end if;
  equipe := exists (select 1 from qp_priv.sessao(p_loja, p_token))
    or (p_col = 'pedidos' and p_imp is not null and length(p_imp) between 40 and 100
        and exists (select 1 from public.qp_imp_chave c where c.loja = p_loja and c.chave_hash = qp_priv.sha(p_imp)));
  if not equipe then
    if p_col = 'contas' then raise exception 'sem permissão'; end if;
    if p_mesa ~ '^[0-9]{1,3}$' and qp_priv.mesa_t_ok(p_loja, (p_mesa::int)::text, p_mt) then m := (p_mesa::int)::text; end if;
    rh := qp_priv.rh(p_rc);
    if m is null and rh is null then return '[]'::jsonb; end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('caminho', x.caminho, 'valor', x.valor, 'atualizado', x.atualizado) order by x.caminho)
    from (select n.caminho, case when equipe then n.valor else n.valor - 'rh' end valor, n.atualizado from public.qp_no n
      where n.loja = p_loja and n.colecao = p_col
        and (p_caminhos is null or n.caminho = any (p_caminhos))
        and (p_desde is null or n.atualizado >= p_desde or (p_col = 'pedidos' and n.valor ->> 'pago' = 'false'))
        and (equipe
          or (p_col = 'fidmesa' and m is not null and n.caminho = 'fidmesa/' || m)
          or (p_col <> 'fidmesa' and m is not null and n.valor ->> 'mesa' = m)
          or (p_col <> 'fidmesa' and rh is not null and n.valor ->> 'rh' = rh))
      order by n.caminho offset greatest(coalesce(p_offset, 0), 0) limit 1000) x), '[]'::jsonb);
end $$;
revoke all on function public.qp_ler(text, text, text, text, text[], bigint, int, text, text, text) from public, anon, authenticated;
grant execute on function public.qp_ler(text, text, text, text, text[], bigint, int, text, text, text) to anon, authenticated;

-- ---------- 3. tempo real: só "mudou algo na mesa N" ----------
create or replace function qp_priv.grupo(p_caminho text, v jsonb) returns text language sql immutable as $$
  select case when g ~ '^([0-9]{1,3}|Delivery)$' then g else '_' end
  from (select case when split_part(p_caminho, '/', 1) = 'fidmesa' then split_part(p_caminho, '/', 2) else coalesce(v ->> 'mesa', '') end g) x $$;
create or replace function qp_priv.sinal() returns trigger language plpgsql security definer set search_path = public as $$
declare r record := coalesce(new, old); agora bigint := qp_priv.agora(); col text := split_part(r.caminho, '/', 1); g text;
begin
  if col not in ('pedidos', 'chamados', 'solicitacoes', 'fidmesa', 'contas') then return null; end if;
  for g in select distinct x from unnest(array[
      case when tg_op <> 'DELETE' then qp_priv.grupo(new.caminho, new.valor) end,
      case when tg_op <> 'INSERT' then qp_priv.grupo(old.caminho, old.valor) end]) x where x is not null loop
    insert into public.qp_sinal (loja, caminho, atualizado) values (r.loja, col || '/' || g, agora)
    on conflict (loja, caminho) do update set atualizado = excluded.atualizado;
  end loop;
  return null;
end $$;
revoke all on function qp_priv.sinal() from public, anon, authenticated;
delete from public.qp_sinal where caminho !~ '^[a-z]+/([0-9]{1,3}|Delivery|_)$';
-- ninguém de fora escreve no aviso (a regra já barrava; agora nem a permissão existe)
revoke insert, update, delete, truncate on public.qp_sinal from anon, authenticated;

-- ---------- 1. fotos e vídeos: licença de 10 minutos, pedida com o PIN do dono ----------
create table if not exists public.qp_vitrine_envio (
  nome text not null, tipo text not null check (tipo in ('subir', 'apagar')), loja text not null, expira bigint not null,
  primary key (nome, tipo)
);
alter table public.qp_vitrine_envio enable row level security;
revoke all on public.qp_vitrine_envio from anon, authenticated;

-- p_tipo: 'testar' (só confere o PIN), 'subir' (devolve o nome do arquivo novo) ou 'apagar' (p_nome do arquivo)
create or replace function public.qp_vitrine_pedir(p_loja text, p_pin text, p_tipo text, p_nome text default null, p_ext text default null, p_token text default null)
returns text language plpgsql security definer set search_path = public as $$
declare nm text; ext text := lower(coalesce(p_ext, ''));
begin
  if not qp_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if p_tipo = 'testar' then return 'ok'; end if;
  if not qp_priv.limite(p_loja, 'vitrine', 300, 3600000) then raise exception 'muitos envios agora, tente de novo em uma hora'; end if;
  delete from qp_vitrine_envio where expira < qp_priv.agora();
  if p_tipo = 'subir' then
    if ext = 'jpeg' then ext := 'jpg'; end if;
    if ext not in ('jpg', 'png', 'webp', 'mp4', 'webm', 'mov') then raise exception 'tipo de arquivo não aceito'; end if;
    nm := p_loja || '/' || encode(extensions.gen_random_bytes(12), 'hex') || '.' || ext;
  elsif p_tipo = 'apagar' then
    if p_nome is null or p_nome !~ ('^' || p_loja || '/[A-Za-z0-9._/-]{1,120}$') or p_nome ~ '\.\.' then raise exception 'arquivo inválido'; end if;
    nm := p_nome;
  else raise exception 'pedido inválido'; end if;
  insert into qp_vitrine_envio (nome, tipo, loja, expira) values (nm, p_tipo, p_loja, qp_priv.agora() + 600000)
  on conflict (nome, tipo) do update set expira = excluded.expira;
  perform qp_priv.acesso(p_loja, 'vitrine ' || p_tipo);
  return nm;
end $$;
revoke all on function public.qp_vitrine_pedir(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.qp_vitrine_pedir(text, text, text, text, text, text) to anon, authenticated;

create or replace function public.qp_vitrine_pode_tipo(p_nome text, p_tipo text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from qp_vitrine_envio where nome = p_nome and (p_tipo is null or tipo = p_tipo)
    and expira > (extract(epoch from clock_timestamp()) * 1000)::bigint) $$;
revoke all on function public.qp_vitrine_pode_tipo(text, text) from public;
grant execute on function public.qp_vitrine_pode_tipo(text, text) to anon, authenticated;
-- a função antiga (chave no link) não libera mais nada
create or replace function public.qp_vitrine_pode(p_nome text) returns boolean language sql stable security definer set search_path = public as $$
  select public.qp_vitrine_pode_tipo(p_nome, null) $$;
revoke all on function public.qp_vitrine_chave(text, text, text) from public, anon, authenticated;
drop policy if exists qp_vitrine_subir on storage.objects;
drop policy if exists qp_vitrine_ver on storage.objects;
drop policy if exists qp_vitrine_apagar on storage.objects;
create policy qp_vitrine_subir on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'qp-vitrine' and public.qp_vitrine_pode_tipo(name, 'subir'));
create policy qp_vitrine_ver on storage.objects for select to anon, authenticated
  using (bucket_id = 'qp-vitrine' and public.qp_vitrine_pode_tipo(name, null));
create policy qp_vitrine_apagar on storage.objects for delete to anon, authenticated
  using (bucket_id = 'qp-vitrine' and public.qp_vitrine_pode_tipo(name, 'apagar'));

-- ---------- 5. entrar com PIN: trava por aparelho + teto por pessoa ----------
create or replace function public.qp_entrar(p_loja text, p_uid text, p_tela text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare seg record; tr record; tok text; agora bigint := qp_priv.agora(); bloq bigint; ip text := qp_priv.ip(); v_ch text; hora bigint; total int;
  podem jsonb := '{"garcom":["garcom","gerente","dono"],"cozinha":["cozinha","gerente","dono"],"dono":["dono","gerente"]}';
begin
  if p_tela not in ('garcom', 'cozinha', 'dono') or p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then return jsonb_build_object('erro', 'pedido'); end if;
  v_ch := left(p_uid || '@' || ip, 110);
  hora := (agora / 3600000) * 3600000;
  select * into tr from qp_trava where loja = p_loja and uid = v_ch;
  if tr.ate > agora then return jsonb_build_object('erro', 'travado', 'ate', tr.ate); end if;
  -- muitas tentativas erradas para esta pessoa na última hora, de qualquer lugar: espera a hora virar
  select coalesce(n, 0) into total from qp_limite l where l.loja = p_loja and l.chave = 'falha:' || p_uid and l.janela = hora;
  if coalesce(total, 0) >= 20 then return jsonb_build_object('erro', 'travado', 'ate', hora + 3600000); end if;
  select * into seg from qp_segredo where loja = p_loja and uid = p_uid;
  if seg.pin_hash is null or p_pin is null or p_pin !~ '^[0-9]{4,6}$' or extensions.crypt(p_pin, seg.pin_hash) <> seg.pin_hash
     or not (podem -> p_tela) ? seg.papel then
    if seg.uid is null then return jsonb_build_object('erro', 'pin'); end if;
    perform qp_priv.limite(p_loja, 'falha:' || p_uid, 1000000, 3600000);
    insert into qp_trava (loja, uid, falhas, ate) values (p_loja, v_ch, 1, 0)
    on conflict (loja, uid) do update set falhas = qp_trava.falhas + 1 returning * into tr;
    perform qp_priv.acesso(p_loja, 'pin errado · ' || p_uid || ' · ' || p_tela);
    if tr.falhas % 5 = 0 then
      bloq := agora + least(86400000, 900000 * (2 ^ (tr.falhas / 5 - 1))::bigint);
      update qp_trava set ate = bloq where loja = p_loja and uid = v_ch;
      perform qp_priv.log(p_loja, p_uid, 'travado', p_tela || ' · ' || tr.falhas || ' erros · ' || ip);
      return jsonb_build_object('erro', 'travado', 'ate', bloq);
    end if;
    perform qp_priv.log(p_loja, p_uid, 'pin errado', p_tela || ' · ' || ip);
    return jsonb_build_object('erro', 'pin', 'restam', 5 - tr.falhas % 5);
  end if;
  delete from qp_trava where loja = p_loja and uid in (p_uid, v_ch);
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  delete from qp_sessao where expira < agora;
  insert into qp_sessao values (qp_priv.sha(tok), p_loja, p_uid, seg.papel, p_tela, agora,
    agora + case when p_tela = 'dono' then 12 * 3600000 else 30 * 86400000::bigint end);
  perform qp_priv.log(p_loja, p_uid, 'entrou', p_tela || ' · ' || ip);
  perform qp_priv.acesso(p_loja, 'entrou · ' || p_uid || ' · ' || p_tela);
  if qp_priv.limite(p_loja, 'limpeza', 1, 3600000) then perform qp_priv.limpar(p_loja); end if;
  return jsonb_build_object('token', tok, 'papel', seg.papel, 'padrao', seg.padrao);
end $$;
revoke all on function public.qp_entrar(text, text, text, text) from public, anon, authenticated;
grant execute on function public.qp_entrar(text, text, text, text) to anon, authenticated;

-- ---------- 6. clube: segredo "forte" só no celular que criou o cartão ----------
alter table public.qp_cartao_seg add column if not exists fortes text[] not null default '{}';
alter table public.qp_cartao_seg add column if not exists promo_em bigint;
alter table public.qp_cartao_seg add column if not exists promo_ip text;
alter table public.qp_cartao_seg add column if not exists promo_texto text;
update public.qp_cartao_seg set fortes = segredos where fortes = '{}' and segredos <> '{}';
create or replace function qp_priv.dono_forte(p_loja text, p_k text, p_s text) returns boolean language sql stable as $$
  select p_k is not null and p_s is not null and length(p_s) between 32 and 100 and exists (
    select 1 from public.qp_cartao_seg where loja = p_loja and k = p_k and qp_priv.sha(p_s) = any(fortes)) $$;

drop function if exists public.qp_cartao_abrir(text, text, text, boolean);
create or replace function public.qp_cartao_abrir(p_loja text, p_nome text, p_tel text, p_promo boolean default false, p_s text default null, p_texto text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare dig text := qp_priv.cel_normal(p_tel); nm text := qp_priv.nome_limpo(p_nome);
  v_k text; c jsonb; s text; agora bigint := qp_priv.agora(); ant record; dono text; novo boolean; forte boolean; promo_antes boolean;
begin
  if not exists (select 1 from qp_loja where loja = p_loja) then return jsonb_build_object('erro', 'loja'); end if;
  if dig is null then return jsonb_build_object('erro', 'Confira o celular. Pode ser com ou sem DDD'); end if;
  if nm is null or length(nm) < 2 then return jsonb_build_object('erro', 'Digite o seu nome'); end if;
  if not qp_priv.limite(p_loja, 'abrir', 60, 60000) then return jsonb_build_object('erro', 'Muita gente entrando agora. Tente de novo em 1 minuto'); end if;
  v_k := qp_priv.chave_cel(p_loja, dig);
  if not qp_priv.limite(p_loja, 'abrir:' || v_k, 8, 3600000) then return jsonb_build_object('erro', 'Muitas tentativas com este celular. Chame o garçom'); end if;
  select valor into c from qp_no where loja = p_loja and caminho = 'cartoes/' || v_k;
  dono := coalesce(c ->> 'nome', (select valor ->> 'nome' from qp_no where loja = p_loja
    and caminho = any(select 'cartoes/' || x from unnest(qp_priv.chaves_antigas(p_loja, dig)) x) order by atualizado desc limit 1));
  if dono is not null and qp_priv.comparavel(dono) <> qp_priv.comparavel(nm) then
    return jsonb_build_object('erro', 'Este celular já tem cartão com outro nome. Use o mesmo primeiro nome ou chame o garçom');
  end if;
  novo := dono is null;
  forte := novo or qp_priv.dono_forte(p_loja, v_k, p_s);
  for ant in select caminho, valor from qp_no where loja = p_loja
      and caminho = any(select 'cartoes/' || x from unnest(qp_priv.chaves_antigas(p_loja, dig)) x) for update loop
    if qp_priv.comparavel(ant.valor ->> 'nome') <> qp_priv.comparavel(dono) then continue; end if;
    if c is null then
      c := (ant.valor - 'promo' - 'promoEm') || jsonb_build_object('final', right(dig, 4));
    else
      c := c || jsonb_build_object(
        'pontos', coalesce((c ->> 'pontos')::numeric, 0) + coalesce((ant.valor ->> 'pontos')::numeric, 0),
        'visitas', coalesce((c ->> 'visitas')::int, 0) + coalesce((ant.valor ->> 'visitas')::int, 0),
        'tSelo', greatest(coalesce((c ->> 'tSelo')::bigint, 0), coalesce((ant.valor ->> 'tSelo')::bigint, 0)),
        'criado', least(coalesce((c ->> 'criado')::bigint, agora), coalesce((ant.valor ->> 'criado')::bigint, agora)));
    end if;
    delete from qp_no where loja = p_loja and caminho = ant.caminho;
    delete from qp_cartao_seg where loja = p_loja and k = substr(ant.caminho, 9);
  end loop;
  if c is null then
    c := jsonb_build_object('nome', nm, 'final', right(dig, 4), 'pontos', 0, 'visitas', 0, 'tSelo', 0, 'criado', agora, 'avisoEm', agora);
  end if;
  insert into qp_no (loja, caminho, valor) values (p_loja, 'cartoes/' || v_k, c) on conflict (loja, caminho) do nothing;
  promo_antes := coalesce((c ->> 'promo')::boolean, false);
  -- aceitar promoções: só no cartão novo ou no celular que criou o cartão. Tirar o aceite: sempre pode.
  if p_promo and (forte or promo_antes) then c := c || jsonb_build_object('promo', true, 'promoEm', case when promo_antes then coalesce((c ->> 'promoEm')::bigint, agora) else agora end);
  elsif not p_promo and promo_antes then c := c || jsonb_build_object('promo', false, 'promoEm', agora);
  end if;
  update qp_no set valor = c, atualizado = agora where loja = p_loja and caminho = 'cartoes/' || v_k;
  s := encode(extensions.gen_random_bytes(24), 'hex');
  insert into qp_cartao_seg as cs (loja, k, segredos, tel, fortes, promo_em, promo_ip, promo_texto)
  values (p_loja, v_k, array[qp_priv.sha(s)], case when (c ->> 'promo') = 'true' then dig end,
    case when forte then array[qp_priv.sha(s)] else '{}'::text[] end,
    case when (c ->> 'promo') = 'true' then agora end, case when (c ->> 'promo') = 'true' then qp_priv.ip() end,
    case when (c ->> 'promo') = 'true' then left(coalesce(p_texto, 'promo-v1'), 60) end)
  on conflict (loja, k) do update set segredos = (array[qp_priv.sha(s)] || cs.segredos)[1:5],
    fortes = case when forte then (array[qp_priv.sha(s)] || cs.fortes)[1:5] else cs.fortes end,
    tel = case when (c ->> 'promo') = 'true' then dig else null end,
    promo_em = case when (c ->> 'promo') = 'true' and not promo_antes then agora when (c ->> 'promo') = 'true' then cs.promo_em end,
    promo_ip = case when (c ->> 'promo') = 'true' and not promo_antes then qp_priv.ip() when (c ->> 'promo') = 'true' then cs.promo_ip end,
    promo_texto = case when (c ->> 'promo') = 'true' and not promo_antes then left(coalesce(p_texto, 'promo-v1'), 60) when (c ->> 'promo') = 'true' then cs.promo_texto end;
  if (c ->> 'promo') = 'true' and not promo_antes then perform qp_priv.log(p_loja, 'cliente', 'aceitou promoções', left(v_k, 6)); end if;
  perform qp_priv.acesso(p_loja, 'abriu comanda');
  return jsonb_build_object('k', v_k, 's', s, 'nome', c ->> 'nome', 'final', c ->> 'final', 'promo', coalesce((c ->> 'promo')::boolean, false), 'forte', forte);
end $$;
revoke all on function public.qp_cartao_abrir(text, text, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.qp_cartao_abrir(text, text, text, boolean, text, text) to anon, authenticated;

-- apagar os dados: o celular que criou o cartão, ou o dono/gerente no painel. Tira também das cópias de segurança.
drop function if exists public.qp_cartao_apagar(text, text, text);
create or replace function public.qp_cartao_apagar(p_loja text, p_k text, p_s text default null, p_token text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare ses record;
begin
  select * into ses from qp_priv.sessao(p_loja, p_token);
  if not qp_priv.dono_forte(p_loja, p_k, p_s) and ses.papel is distinct from 'dono' and ses.papel is distinct from 'gerente' then return false; end if;
  delete from qp_no where loja = p_loja and caminho = 'cartoes/' || p_k;
  delete from qp_cartao_seg where loja = p_loja and k = p_k;
  update qp_no set valor = valor - p_k, atualizado = qp_priv.agora() where loja = p_loja and colecao = 'fidmesa' and valor ? p_k;
  delete from qp_no where loja = p_loja and colecao = 'fidmesa' and valor = '{}'::jsonb;
  update qp_no set valor = (valor - 'cliente') || jsonb_build_object('comanda', 'apagado-' || left(md5(p_k), 8)), atualizado = qp_priv.agora()
    where loja = p_loja and colecao in ('pedidos', 'chamados', 'solicitacoes') and valor ->> 'comanda' = p_k;
  update qp_copia set dados = dados
    || jsonb_build_object('qp_no', coalesce((select jsonb_agg(case
          when e #>> '{valor,comanda}' = p_k then jsonb_set(e, '{valor}', ((e -> 'valor') - 'cliente') || jsonb_build_object('comanda', 'apagado-' || left(md5(p_k), 8)))
          when e ->> 'colecao' = 'fidmesa' or e ->> 'caminho' like 'fidmesa/%' then jsonb_set(e, '{valor}', (e -> 'valor') - p_k)
          else e end)
        from jsonb_array_elements(dados -> 'qp_no') e where e ->> 'caminho' <> 'cartoes/' || p_k), '[]'::jsonb))
    || jsonb_build_object('qp_cartao_seg', coalesce((select jsonb_agg(e) from jsonb_array_elements(dados -> 'qp_cartao_seg') e where e ->> 'k' <> p_k), '[]'::jsonb))
    where loja = p_loja;
  perform qp_priv.log(p_loja, coalesce(ses.uid, 'cliente'), 'apagou os dados', left(p_k, 6));
  perform qp_priv.acesso(p_loja, 'apagou dados de cartão');
  return true;
end $$;
revoke all on function public.qp_cartao_apagar(text, text, text, text) from public, anon, authenticated;
grant execute on function public.qp_cartao_apagar(text, text, text, text) to anon, authenticated;

-- marcar presença na mesa: precisa estar na mesa (código da plaquinha)
drop function if exists public.qp_mesa_marcar(text, text, text, text, text);
create or replace function public.qp_mesa_marcar(p_loja text, p_mesa text, p_k text, p_s text, p_quer text default null, p_mt text default null)
returns void language plpgsql security definer set search_path = public as $$
declare m text := qp_priv.mesa_ok(p_loja, to_jsonb(p_mesa)); nm text;
begin
  if not qp_priv.dono_cartao(p_loja, p_k, p_s) then raise exception 'abra a comanda de novo'; end if;
  -- sem o código da plaquinha não marca presença (de longe ninguém aparece na mesa dos outros)
  if not qp_priv.mesa_t_ok(p_loja, m, p_mt) then return; end if;
  if p_quer is not null and not exists (select 1 from qp_premio where loja = p_loja and id = p_quer) then raise exception 'prêmio inválido'; end if;
  select qp_priv.primeiro(valor ->> 'nome') into nm from qp_no where loja = p_loja and caminho = 'cartoes/' || p_k;
  perform qp_gravar_interno(p_loja, 'fidmesa/' || m || '/' || p_k, jsonb_strip_nulls(jsonb_build_object('nome', nm, 't', qp_priv.agora(), 'quer', p_quer)));
end $$;
revoke all on function public.qp_mesa_marcar(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.qp_mesa_marcar(text, text, text, text, text, text) to anon, authenticated;

-- trocar pontos: a equipe, ou o celular que criou o cartão e está na mesa
drop function if exists public.qp_resgatar(text, text, text, text, text, text);
create or replace function public.qp_resgatar(p_loja text, p_mesa text, p_k text, p_premio text, p_s text default null, p_token text default null, p_mt text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m text := qp_priv.mesa_ok(p_loja, to_jsonb(p_mesa)); c jsonb; pr record; custo int; base int; venc boolean; v_id text; agora bigint := qp_priv.agora(); val int; equipe boolean;
begin
  equipe := exists (select 1 from qp_priv.sessao(p_loja, p_token));
  if not equipe then
    if not qp_priv.dono_forte(p_loja, p_k, p_s) then
      if qp_priv.dono_cartao(p_loja, p_k, p_s) then raise exception 'neste celular a troca de pontos é pelo garçom: chame o garçom'; end if;
      raise exception 'abra a comanda de novo';
    end if;
    if not qp_priv.mesa_t_ok(p_loja, m, p_mt) then raise exception 'leia o QR da mesa de novo'; end if;
  end if;
  select x.pontos into custo from qp_premio x where x.loja = p_loja and x.id = p_premio;
  select * into pr from qp_preco x where x.loja = p_loja and x.id = p_premio;
  if custo is null or pr.id is null then raise exception 'prêmio inválido'; end if;
  select valor into c from qp_no where loja = p_loja and caminho = 'cartoes/' || p_k for update;
  if c is null then raise exception 'cartão não encontrado'; end if;
  select validade_dias into val from qp_loja where loja = p_loja;
  venc := coalesce((c ->> 'tSelo')::bigint, 0) > 0 and agora - (c ->> 'tSelo')::bigint > val * 86400000::bigint;
  base := case when venc then 0 else greatest(0, floor(coalesce((c ->> 'pontos')::numeric, 0))::int) end;
  if base < custo then return jsonb_build_object('ok', false); end if;
  update qp_no set valor = c || jsonb_build_object('pontos', base - custo, 'resgates', coalesce((c ->> 'resgates')::int, 0) + 1), atualizado = agora
    where loja = p_loja and caminho = 'cartoes/' || p_k;
  v_id := to_hex(agora) || substr(md5(random()::text), 1, 5);
  insert into qp_no (loja, caminho, valor) values (p_loja, 'pedidos/' || v_id, jsonb_build_object(
    'mesa', m, 'area', pr.area, 'comanda', p_k, 'cliente', qp_priv.primeiro(c ->> 'nome'), 'origem', 'premio', 'premio', true,
    'itens', jsonb_build_array(jsonb_build_object('id', pr.id, 'nome', 'Prêmio: ' || pr.nome, 'preco', 0, 'qtd', 1, 'premio', true, 'obs', 'Clube de pontos · ' || custo || ' pontos')),
    'status', 'novo', 'criado', agora, 'pago', false));
  perform qp_gravar_interno(p_loja, 'fidmesa/' || m || '/' || p_k || '/quer', null);
  perform qp_priv.acesso(p_loja, 'trocou pontos · mesa ' || m);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
revoke all on function public.qp_resgatar(text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.qp_resgatar(text, text, text, text, text, text, text) to anon, authenticated;

-- ---------- 8. Básico: troca de pontos e estoque não existem para quem está de fora ----------

-- ---------- 10. limpeza diária e registros ----------
create or replace function qp_priv.limpar(p_loja text) returns void language plpgsql as $$
declare dia bigint := qp_priv.agora() - 86400000;
begin
  update public.qp_no set valor = valor - 'cliente' - 'comanda' - 'final' - 'rh'
    where loja = p_loja and colecao in ('pedidos', 'chamados', 'solicitacoes') and atualizado < dia
      and (valor ? 'cliente' or valor ? 'comanda' or valor ? 'final' or valor ? 'rh') and (colecao <> 'pedidos' or (valor ->> 'pago') = 'true');
  delete from public.qp_no where loja = p_loja and colecao = 'fidmesa' and atualizado < dia;
  with velhos as (
    select split_part(caminho, '/', 2) k from public.qp_no where loja = p_loja and colecao = 'cartoes'
      and greatest(coalesce((valor ->> 'tSelo')::bigint, 0), coalesce((valor ->> 'criado')::bigint, 0)) < qp_priv.agora() - 730 * 86400000::bigint)
  , a as (delete from public.qp_cartao_seg s using velhos where s.loja = p_loja and s.k = velhos.k)
  delete from public.qp_no n using velhos where n.loja = p_loja and n.caminho = 'cartoes/' || velhos.k;
  delete from public.qp_log where loja = p_loja and quando < now() - interval '1 year';
  delete from public.qp_acesso where loja = p_loja and quando < now() - interval '190 days';
  delete from public.qp_limite where loja = p_loja and janela < qp_priv.agora() - 86400000;
  delete from public.qp_sinal where loja = p_loja and atualizado < qp_priv.agora() - 2 * 86400000::bigint;
  delete from public.qp_trava where loja = p_loja and ate < qp_priv.agora() - 86400000 and falhas % 5 <> 0;
  delete from public.qp_vitrine_envio where loja = p_loja and expira < qp_priv.agora();
  delete from public.qp_entrega where loja = p_loja and criado < qp_priv.agora() - 30 * 86400000::bigint;
end $$;
revoke all on function qp_priv.limpar(text) from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'qp-limpeza-diaria';
select cron.schedule('qp-limpeza-diaria', '30 7 * * *', $$select qp_priv.limpar(loja) from public.qp_loja$$);
