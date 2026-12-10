# Sushi Höuze — salão + delivery (site único)

Endereço: **https://sushi-houze.vercel.app** (projeto Vercel `sushi-houze`).
Restaurante fictício de teste. O site antigo (`sushi-houze-cardapio`, no Firebase) não foi mexido.

## O que tem em cada endereço

| Endereço | O que é |
|---|---|
| `/` | Página de entrada: pedir em casa, ver cardápio, link da equipe e do dono |
| `/mesa/?mesa=N` | Cardápio da mesa (QR code), pedido, chamar garçom, pedir a conta |
| `/mesa/garcom.html` · `/mesa/cozinha.html` | Telas da equipe do salão (PIN) |
| `/sushi-houze` | Loja do delivery (vem do Pede Direto por rewrite) |
| `/painel` · `/entrar` | **Painel único do dono**: salão + delivery ao vivo, com som e aviso. Entra com o **PIN do dono** (1234), sem e-mail. `/central` leva para cá |
| `/painel/salao` | Aba Salão: vendas do salão, contas do dia, equipe e PINs, QR Code das mesas |

PINs padrão: dono 1234 · garçom 1111 · cozinha 2222 (trocar no painel, aba Salão → Equipe).

## Como os dois conversam (tudo no mesmo Supabase)

- O salão grava na tabela `hz_no` (mesmo formato de árvore que era o Firebase) pelas funções `hz_*` em `supabase/hz.sql`.
- Pedido feito no delivery → gatilho cria o pedido na **cozinha do salão** (aparece como "🛵 N" ou "Retirada N") e manda o aviso no celular da cozinha.
- Cozinha marca "preparando/pronto" → o delivery vira **Em preparo**; "entregue" → **Saiu**. Cancelar no delivery tira da cozinha.
- Item **esgotado** marcado em qualquer lugar (salão ou Cardápio do painel) vale para os dois (a loja do delivery atualiza em até 1 min).
- O painel do dono lê o salão pela tabela `hz_loja` (loja do salão ↔ loja do delivery). Loja de delivery sem salão não muda nada.
- Drinks e Doses são só do salão (ficam desativados no delivery).

## Manutenção

- Mudou o cardápio do salão (`mesa/cardapio-dados.js`)? Rode, de dentro de `pede-direto/`:
  `node --env-file=.env.local ../houze/scripts/sincronizar-cardapio.mjs`
- Banco: `supabase/hz.sql` é idempotente (pode rodar de novo).
- Variáveis na Vercel: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE` (nunca no Git).
- `dados-firebase-backup.json`: cópia do que havia no Firebase antes da migração.
- `?local=1` em qualquer tela do salão roda sem banco (demonstração offline).
