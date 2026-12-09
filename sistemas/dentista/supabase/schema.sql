-- Sistema para Dentistas · Queiroz Gestão
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem problema.
-- Cada clínica só enxerga os próprios dados (RLS). O site e a página de estrelas
-- usam só as 4 funções públicas no fim do arquivo, nunca as tabelas direto.

create extension if not exists pgcrypto;

create table if not exists clinicas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null references auth.users(id) on delete cascade,
  nome text not null default 'Minha clínica',
  dados jsonb,                      -- ajustes: nome, whatsapp, mensagens, guias, valores...
  criado_em timestamptz not null default now()
);

create table if not exists pacientes (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  nome text not null,
  whatsapp text not null,           -- só números, com DDD. Não guardamos e-mail.
  saude jsonb not null default '{}',
  pedido jsonb,                     -- pedido feito pelo site: motivo, período, data
  status text not null default 'ativo' check (status in ('novo','ativo')),
  origem text not null default 'manual',
  indicado_por uuid references pacientes(id) on delete set null,
  consentimento_em timestamptz,
  proximo_retorno date,
  ultima_visita date,
  obs text default '',
  criado_em timestamptz not null default now(),
  unique (clinica_id, whatsapp)
);

create table if not exists consultas (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  paciente_id uuid not null references pacientes(id) on delete cascade,
  data date not null,
  hora text not null,
  motivo text,
  status text not null default 'agendada' check (status in ('agendada','confirmada','feita','faltou','desmarcou')),
  origem text not null default 'agenda',
  lembrado_em timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists atendimentos (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  paciente_id uuid not null references pacientes(id) on delete cascade,
  consulta_id uuid references consultas(id) on delete set null,
  data date not null,
  procedimento text not null,
  observacao text default '',
  proximo_retorno date,
  guia_enviada_em timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists orcamentos (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  paciente_id uuid not null references pacientes(id) on delete cascade,
  tratamento text not null,
  valor numeric(12,2) not null default 0,
  status text not null default 'aberto' check (status in ('aberto','fechou','perdido')),
  contatos jsonb not null default '[]',   -- mensagens enviadas: [{etapa, em}]
  fechado_em date,
  criado_em timestamptz not null default now()
);

create table if not exists avaliacoes (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  paciente_id uuid not null references pacientes(id) on delete cascade,
  atendimento_id uuid references atendimentos(id) on delete set null,
  token text not null unique,
  pedido_em timestamptz not null default now(),
  estrelas int check (estrelas between 1 and 5),
  comentario text default '',
  respondida_em timestamptz,
  tratada boolean not null default false
);

create table if not exists assinaturas (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  paciente_id uuid not null references pacientes(id) on delete cascade,
  valor numeric(12,2) not null default 0,
  dia_venc int not null default 10 check (dia_venc between 1 and 28),
  status text not null default 'ativa' check (status in ('ativa','cancelada')),
  pagamentos jsonb not null default '[]', -- meses pagos: ["2026-12", ...]
  inicio date,
  criado_em timestamptz not null default now()
);

create table if not exists encaixes (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  paciente_id uuid not null references pacientes(id) on delete cascade,
  obs text default '',
  chamado_em timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists ganhos (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  paciente_id uuid references pacientes(id) on delete cascade,
  origem text not null check (origem in ('orcamento','retorno','reativacao','encaixe','indicacao','site','plano')),
  descricao text,
  valor numeric(12,2) not null default 0,
  data date not null default current_date,
  ref_id uuid,
  criado_em timestamptz not null default now()
);

create table if not exists contatos (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  paciente_id uuid not null references pacientes(id) on delete cascade,
  tipo text not null,
  ref_id uuid,
  em timestamptz not null default now()
);

create index if not exists consultas_data on consultas (clinica_id, data);
create index if not exists orcamentos_status on orcamentos (clinica_id, status);
create index if not exists ganhos_data on ganhos (clinica_id, data);

-- Segurança: cada login só vê a própria clínica
alter table clinicas enable row level security;
drop policy if exists dono on clinicas;
create policy dono on clinicas for all using (dono = auth.uid()) with check (dono = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['pacientes','consultas','atendimentos','orcamentos','avaliacoes','assinaturas','encaixes','ganhos','contatos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists da_clinica on %I', t);
    execute format('create policy da_clinica on %I for all using (clinica_id in (select id from clinicas where dono = auth.uid())) with check (clinica_id in (select id from clinicas where dono = auth.uid()))', t);
  end loop;
end $$;

-- ---------- Funções públicas (site e página de estrelas) ----------

create or replace function clinica_publica(cid uuid)
returns json language sql security definer set search_path = public stable as $$
  select json_build_object(
    'nome', coalesce(dados->>'nome', nome), 'whatsapp', dados->>'whatsapp', 'endereco', dados->>'endereco',
    'link_google', dados->>'link_google', 'dentista', dados->>'dentista', 'cro', dados->>'cro',
    'horario', dados->>'horario', 'dias', dados->'dias', 'sobre', dados->>'sobre',
    'nota_google', dados->>'nota_google', 'total_google', dados->>'total_google',
    'tratamentos', (select coalesce(json_agg(k), '[]'::json) from jsonb_object_keys(coalesce(dados->'procedimentos', '{}'::jsonb)) k))
  from clinicas where id = cid;
$$;

drop function if exists pre_agendar(uuid, text, text, text, text, jsonb, uuid);
create or replace function pre_agendar(cid uuid, p_nome text, p_whatsapp text, p_motivo text, p_periodo text, p_saude jsonb, p_indicado_por uuid default null, p_dia date default null, p_urgente boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare num text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
        ind uuid;
begin
  if not exists (select 1 from clinicas where id = cid) then raise exception 'clínica não encontrada'; end if;
  if length(trim(coalesce(p_nome, ''))) < 2 or length(p_nome) > 120 then raise exception 'nome inválido'; end if;
  if length(num) <> 11 then raise exception 'whatsapp inválido'; end if;
  select id into ind from pacientes where id = p_indicado_por and clinica_id = cid;
  insert into pacientes (clinica_id, nome, whatsapp, saude, pedido, status, origem, indicado_por, consentimento_em)
  values (cid, trim(p_nome), num, coalesce(p_saude, '{}'),
          jsonb_build_object('motivo', left(p_motivo, 60), 'periodo', left(p_periodo, 20), 'dia', p_dia, 'urgente', coalesce(p_urgente, false), 'em', now()),
          'novo', 'site', ind, now())
  on conflict (clinica_id, whatsapp) do update
    set nome = excluded.nome, saude = excluded.saude, pedido = excluded.pedido,
        status = 'novo', consentimento_em = now();
end $$;

create or replace function avaliacao_publica(p_token text)
returns json language sql security definer set search_path = public stable as $$
  select json_build_object(
    'nome', split_part(p.nome, ' ', 1), 'clinica', coalesce(c.dados->>'nome', c.nome),
    'link_google', c.dados->>'link_google', 'respondida', a.respondida_em is not null)
  from avaliacoes a join pacientes p on p.id = a.paciente_id join clinicas c on c.id = a.clinica_id
  where a.token = p_token;
$$;

create or replace function avaliar(p_token text, p_estrelas int, p_comentario text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_estrelas not between 1 and 5 then raise exception 'nota inválida'; end if;
  update avaliacoes set estrelas = p_estrelas, comentario = left(coalesce(p_comentario, ''), 1000),
         respondida_em = now(), tratada = (p_estrelas >= 4)
  where token = p_token and respondida_em is null;
end $$;

revoke all on function clinica_publica(uuid), pre_agendar(uuid, text, text, text, text, jsonb, uuid, date, boolean), avaliacao_publica(text), avaliar(text, int, text) from public;
grant execute on function clinica_publica(uuid), pre_agendar(uuid, text, text, text, text, jsonb, uuid, date, boolean), avaliacao_publica(text), avaliar(text, int, text) to anon, authenticated;
