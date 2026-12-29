-- =====================================================================
--  SABOR DO ESPETO · CÓPIA DE SEGURANÇA DIÁRIA (dentro do próprio banco)
--  O plano grátis do Supabase não guarda cópia. Isto tira uma foto de tudo do Sabor do Espeto
--  (tabelas se_*) todo dia às 4h de Brasília e guarda os últimos 14 dias.
--  Protege contra "apaguei sem querer" e erro de sistema. NÃO protege se o projeto inteiro do
--  Supabase for perdido: para isso, só o plano pago (cópia fora) ou baixar a cópia de vez em quando.
--  Só mexe em tabelas e funções do Sabor do Espeto (se_*). Nada da padaria nem dos outros clientes.
-- =====================================================================
create extension if not exists pg_cron;

create table if not exists public.se_copia (
  loja text not null,
  dia date not null,
  feita timestamptz not null default now(),
  dados jsonb not null,
  primary key (loja, dia)
);
alter table public.se_copia enable row level security;          -- ninguém de fora lê nem grava
revoke all on public.se_copia from anon, authenticated;

create or replace function se_priv.copiar(p_loja text) returns void
language plpgsql security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.se_copia (loja, dia, dados) values (p_loja, hoje, jsonb_build_object(
    -- cartões do clube sempre; o resto, dos últimos 60 dias (o histórico mais velho continua no banco)
    'se_no',         coalesce((select jsonb_agg(to_jsonb(n)) from public.se_no n where n.loja = p_loja
                       and (n.colecao = 'cartoes' or n.atualizado > (extract(epoch from now()) * 1000)::bigint - 60 * 86400000::bigint)), '[]'),
    'se_cartao_seg', coalesce((select jsonb_agg(to_jsonb(c)) from public.se_cartao_seg c where c.loja = p_loja), '[]'),
    'se_segredo',    coalesce((select jsonb_agg(to_jsonb(s)) from public.se_segredo s where s.loja = p_loja), '[]'),
    'se_preco',      coalesce((select jsonb_agg(to_jsonb(x)) from public.se_preco x where x.loja = p_loja), '[]'),
    'se_premio',     coalesce((select jsonb_agg(to_jsonb(x)) from public.se_premio x where x.loja = p_loja), '[]'),
    'se_estoque',    coalesce((select jsonb_agg(to_jsonb(x)) from public.se_estoque x where x.loja = p_loja), '[]')))
  on conflict (loja, dia) do update set dados = excluded.dados, feita = now();
  delete from public.se_copia where loja = p_loja and dia < hoje - 14;
end $$;
revoke all on function se_priv.copiar(text) from public, anon, authenticated;

-- todo dia às 7h UTC (4h em Brasília), depois que o movimento acabou
select cron.unschedule(jobid) from cron.job where jobname = 'se-copia-diaria';
select cron.schedule('se-copia-diaria', '0 7 * * *', $$select se_priv.copiar('saborespeto')$$);
-- primeira cópia já agora
select se_priv.copiar('saborespeto');

-- ---------------------------------------------------------------------
--  COMO VOLTAR UMA CÓPIA (só em caso de perda; troque a data):
--    ver as cópias:   select dia, feita, jsonb_array_length(dados->'se_no') from se_copia where loja = 'saborespeto' order by dia desc;
--    voltar os cartões do clube de um dia:
--      insert into se_no (loja, caminho, valor, atualizado)
--      select r.loja, r.caminho, r.valor, r.atualizado
--      from se_copia c, jsonb_populate_recordset(null::se_no, c.dados->'se_no') r
--      where c.loja = 'saborespeto' and c.dia = '2027-01-10' and r.colecao = 'cartoes'
--      on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = excluded.atualizado;
-- ---------------------------------------------------------------------
