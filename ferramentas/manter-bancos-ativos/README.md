# Manter bancos Supabase ativos

O Supabase grátis **pausa o projeto depois de 7 dias sem uso** (e o site para de funcionar).
Esta ferramenta é um projeto na Vercel (`manter-bancos-ativos`) que, **todo dia às 8h23 (Brasília)**,
chama uma função mínima em cada banco da lista. Assim o banco nunca fica 7 dias parado.

- Não usa serviço de terceiros e não guarda senha: só a chave *publishable*, que já é pública.
- A função `manter_ativo()` só devolve a hora atual: não lê nem grava nenhuma tabela.
- A chamada agendada é protegida pelo `CRON_SECRET` da Vercel.

## Projeto Supabase novo? (2 passos)

1. No banco novo, rode no SQL Editor:

```sql
create or replace function public.manter_ativo() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;
revoke all on function public.manter_ativo() from public;
grant execute on function public.manter_ativo() to anon, authenticated;
```

2. Adicione o banco em `projetos.js` (nome, URL e a chave *publishable*) e rode `python3 publicar.py`.

Testes: `npm test`. Para ver se está rodando: Vercel → projeto `manter-bancos-ativos` → Logs.
