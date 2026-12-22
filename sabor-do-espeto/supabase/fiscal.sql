-- dados da nota fiscal do Sabor do Espeto: fora da tabela pública, só o dono lê e grava com o PIN
create table if not exists se_fiscal (
  loja text primary key references se_loja(loja) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado bigint not null default (extract(epoch from clock_timestamp()) * 1000)::bigint
);
alter table se_fiscal enable row level security;
revoke all on se_fiscal from anon, authenticated;
create or replace function se_fiscal_ler(p_loja text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  if not exists (select 1 from se_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  return coalesce((select dados from se_fiscal where loja = p_loja), '{}'::jsonb);
end $$;
create or replace function se_fiscal_gravar(p_loja text, p_pin text, p_dados jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from se_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  if jsonb_typeof(p_dados) <> 'object' or length(p_dados::text) > 8000 then raise exception 'dados inválidos'; end if;
  insert into se_fiscal (loja, dados) values (p_loja, p_dados)
  on conflict (loja) do update set dados = excluded.dados, atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
end $$;
grant execute on function se_fiscal_ler(text, text), se_fiscal_gravar(text, text, jsonb) to anon, authenticated;
grant all on se_fiscal to service_role;
