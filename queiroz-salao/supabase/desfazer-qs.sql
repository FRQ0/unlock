-- Desfaz 10-criar-no-supabase.sql: apaga SÓ o que é do programa único (qs_*). Nada mais.
select cron.unschedule(jobid) from cron.job where jobname = 'qs-copia-diaria';
drop policy if exists qs_vitrine_subir on storage.objects;
drop policy if exists qs_vitrine_ver on storage.objects;
drop policy if exists qs_vitrine_apagar on storage.objects;
delete from storage.buckets where id = 'qs-vitrine' and not exists (select 1 from storage.objects where bucket_id = 'qs-vitrine');
do $d$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'qs\_%' loop
    execute format('drop function %s cascade', f.sig);
  end loop;
end $d$;
drop table if exists public.qs_aviso, public.qs_cartao_seg, public.qs_copia, public.qs_estoque, public.qs_estoque_mov, public.qs_fiscal, public.qs_limite, public.qs_log, public.qs_loja, public.qs_no, public.qs_pimenta, public.qs_preco, public.qs_premio, public.qs_segredo, public.qs_sessao, public.qs_trava, public.qs_vitrine_chave cascade;
drop schema if exists qs_priv cascade;
