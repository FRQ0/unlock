-- Desfaz 10-criar-no-supabase.sql: apaga SÓ o que é do programa único (qp_*). Nada mais.
select cron.unschedule(jobid) from cron.job where jobname = 'qp-copia-diaria';
drop policy if exists qp_vitrine_subir on storage.objects;
drop policy if exists qp_vitrine_ver on storage.objects;
drop policy if exists qp_vitrine_apagar on storage.objects;
delete from storage.buckets where id = 'qp-vitrine' and not exists (select 1 from storage.objects where bucket_id = 'qp-vitrine');
do $d$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'qp\_%' loop
    execute format('drop function %s cascade', f.sig);
  end loop;
end $d$;
drop table if exists public.qp_aviso, public.qp_cartao_seg, public.qp_copia, public.qp_estoque, public.qp_estoque_mov, public.qp_fiscal, public.qp_limite, public.qp_log, public.qp_loja, public.qp_no, public.qp_pimenta, public.qp_preco, public.qp_premio, public.qp_segredo, public.qp_sessao, public.qp_trava, public.qp_vitrine_chave cascade;
drop schema if exists qp_priv cascade;
drop table if exists public.qp_entrega cascade;
drop table if exists public.qp_sinal cascade;
drop table if exists public.qp_imp_chave cascade;
