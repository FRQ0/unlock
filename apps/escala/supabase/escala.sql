-- Queiroz Escala: cada empresa (ou grupo) é um "espaço" identificado por um UUID secreto.
create table if not exists public.escala_espacos (
  id uuid primary key default gen_random_uuid(),
  nome text,
  dados jsonb not null,
  versao integer not null default 1,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.escala_espacos enable row level security;
revoke all on public.escala_espacos from anon, authenticated;

create or replace function public.escala_criar(p_nome text, p_dados jsonb, p_id uuid default null)
returns table(id uuid, versao integer) language plpgsql security definer set search_path = public as $$
begin
  if pg_column_size(p_dados) > 5000000 then raise exception 'dados grandes demais'; end if;
  if p_id is not null and exists (select 1 from escala_espacos e where e.id = p_id) then
    return query select e.id, e.versao from escala_espacos e where e.id = p_id;
    return;
  end if;
  return query insert into escala_espacos(id, nome, dados) values (coalesce(p_id, gen_random_uuid()), left(p_nome, 120), p_dados)
    returning escala_espacos.id, escala_espacos.versao;
end $$;

create or replace function public.escala_ler(p_id uuid)
returns table(dados jsonb, versao integer, atualizado_em timestamptz) language sql stable security definer set search_path = public as $$
  select e.dados, e.versao, e.atualizado_em from escala_espacos e where e.id = p_id;
$$;

create or replace function public.escala_versao(p_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select e.versao from escala_espacos e where e.id = p_id;
$$;

create or replace function public.escala_salvar(p_id uuid, p_dados jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  if pg_column_size(p_dados) > 5000000 then raise exception 'dados grandes demais'; end if;
  update escala_espacos set dados = p_dados, versao = escala_espacos.versao + 1, atualizado_em = now()
    where escala_espacos.id = p_id returning escala_espacos.versao into v;
  return v;
end $$;

revoke all on function public.escala_criar(text, jsonb, uuid), public.escala_ler(uuid), public.escala_versao(uuid), public.escala_salvar(uuid, jsonb) from public;
grant execute on function public.escala_criar(text, jsonb, uuid), public.escala_ler(uuid), public.escala_versao(uuid), public.escala_salvar(uuid, jsonb) to anon, authenticated;
