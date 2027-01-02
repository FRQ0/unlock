-- Desfaz 10-criar-no-supabase.sql: apaga SÓ o que é do programa único (qm_*). Nada mais.
select cron.unschedule(jobid) from cron.job where jobname = 'qm-copia-diaria';
drop policy if exists qm_vitrine_subir on storage.objects;
drop policy if exists qm_vitrine_ver on storage.objects;
drop policy if exists qm_vitrine_apagar on storage.objects;
delete from storage.buckets where id = 'qm-vitrine' and not exists (select 1 from storage.objects where bucket_id = 'qm-vitrine');
do $d$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'qm\_%' loop
    execute format('drop function %s cascade', f.sig);
  end loop;
end $d$;
drop table if exists public.qm_aviso, public.qm_cartao_seg, public.qm_copia, public.qm_estoque, public.qm_estoque_mov, public.qm_fiscal, public.qm_limite, public.qm_log, public.qm_loja, public.qm_no, public.qm_pimenta, public.qm_preco, public.qm_premio, public.qm_segredo, public.qm_sessao, public.qm_trava, public.qm_vitrine_chave cascade;
drop schema if exists qm_priv cascade;
drop table if exists public.qm_entrega cascade;
drop table if exists public.qm_sinal cascade;
drop table if exists public.qm_imp_chave cascade;
