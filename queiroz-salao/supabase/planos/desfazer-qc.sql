-- Desfaz 10-criar-no-supabase.sql: apaga SÓ o que é do programa único (qc_*). Nada mais.
select cron.unschedule(jobid) from cron.job where jobname = 'qc-copia-diaria';
drop policy if exists qc_vitrine_subir on storage.objects;
drop policy if exists qc_vitrine_ver on storage.objects;
drop policy if exists qc_vitrine_apagar on storage.objects;
delete from storage.buckets where id = 'qc-vitrine' and not exists (select 1 from storage.objects where bucket_id = 'qc-vitrine');
do $d$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'qc\_%' loop
    execute format('drop function %s cascade', f.sig);
  end loop;
end $d$;
drop table if exists public.qc_aviso, public.qc_cartao_seg, public.qc_copia, public.qc_estoque, public.qc_estoque_mov, public.qc_fiscal, public.qc_limite, public.qc_log, public.qc_loja, public.qc_no, public.qc_pimenta, public.qc_preco, public.qc_premio, public.qc_segredo, public.qc_sessao, public.qc_trava, public.qc_vitrine_chave cascade;
drop schema if exists qc_priv cascade;
drop table if exists public.qc_entrega cascade;
drop table if exists public.qc_sinal cascade;
drop table if exists public.qc_imp_chave cascade;
