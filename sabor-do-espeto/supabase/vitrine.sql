-- Vitrine do tablet do Sabor do Espeto: fotos e vídeos que o dono sobe pelo painel.
-- Tudo com prefixo se_ / se-vitrine: não mexe em nada da padaria.

-- chave secreta da pasta de envio (só o dono, com o PIN, recebe)
create table if not exists se_vitrine_chave (
  loja text primary key references se_loja(loja) on delete cascade,
  chave text not null default replace(gen_random_uuid()::text, '-', '')
);
alter table se_vitrine_chave enable row level security;
revoke all on se_vitrine_chave from anon, authenticated;

-- o dono confirma o PIN e recebe a chave da pasta de envio
create or replace function se_vitrine_chave(p_loja text, p_pin text) returns text
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not exists (select 1 from se_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  insert into se_vitrine_chave (loja) values (p_loja) on conflict (loja) do nothing;
  select chave into k from se_vitrine_chave where loja = p_loja;
  return k;
end $$;

-- o dono grava a lista da vitrine (ordem, foto ou vídeo, prato ligado)
create or replace function se_vitrine_gravar(p_loja text, p_pin text, p_lista jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from se_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) > 60 or length(p_lista::text) > 20000 then
    raise exception 'lista inválida';
  end if;
  insert into se_no (loja, caminho, valor) values (p_loja, 'vitrine/lista', jsonb_build_object('itens', p_lista, 't', (extract(epoch from clock_timestamp()) * 1000)::bigint))
  on conflict (loja, caminho) do update set valor = excluded.valor,
    atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
end $$;

-- envio de arquivo: só na pasta <loja>/<chave>/...
create or replace function se_vitrine_pode(p_nome text) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from se_vitrine_chave
    where loja = (storage.foldername(p_nome))[1] and chave = (storage.foldername(p_nome))[2]
  );
$$;

grant execute on function se_vitrine_chave(text, text), se_vitrine_gravar(text, text, jsonb), se_vitrine_pode(text) to anon, authenticated;

-- balde público (leitura livre), até 60 MB por arquivo, só foto e vídeo
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('se-vitrine', 'se-vitrine', true, 62914560,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;

create policy se_vitrine_subir on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'se-vitrine' and public.se_vitrine_pode(name));
create policy se_vitrine_ver on storage.objects for select to anon, authenticated
  using (bucket_id = 'se-vitrine' and public.se_vitrine_pode(name));
create policy se_vitrine_apagar on storage.objects for delete to anon, authenticated
  using (bucket_id = 'se-vitrine' and public.se_vitrine_pode(name));

-- fotos e vídeos de cada prato (vitrine/pratos) e lista do tablet (vitrine/lista): só o dono grava, com o PIN
create or replace function se_midia_gravar(p_loja text, p_pin text, p_chave text, p_valor jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from se_segredo where loja = p_loja and uid = 'dono' and pin is not null and pin = p_pin) then
    raise exception 'PIN do dono errado';
  end if;
  if p_chave not in ('pratos', 'lista', 'promos') then raise exception 'chave inválida'; end if;
  if p_valor is null or jsonb_typeof(p_valor) <> 'object' or length(p_valor::text) > 30000 then raise exception 'valor inválido'; end if;
  insert into se_no (loja, caminho, valor) values (p_loja, 'vitrine/' || p_chave, p_valor)
  on conflict (loja, caminho) do update set valor = excluded.valor,
    atualizado = (extract(epoch from clock_timestamp()) * 1000)::bigint;
end $$;
grant execute on function se_midia_gravar(text, text, text, jsonb) to anon, authenticated;
update storage.buckets set file_size_limit = 52428800 where id = 'se-vitrine';
