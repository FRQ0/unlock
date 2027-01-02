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
create or replace function qp_priv.nova_casa(p_loja text, p_config jsonb, p_cardapio jsonb,
  p_pin_dono text, p_pin_garcom text, p_pin_cozinha text) returns void language plpgsql as $$
declare k text; x jsonb;
begin
  if p_loja !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' or p_loja in ('api', 'img', 'fotos', 'fontes', 'vendor', '_casas') then raise exception 'nome de casa inválido'; end if;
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
revoke all on function qp_priv.nova_casa(text, jsonb, jsonb, text, text, text) from public, anon, authenticated;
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
