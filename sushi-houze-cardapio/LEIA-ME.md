# Sushi Höuze · segurança, LGPD e troca do Firebase pelo Supabase (23/12/2026)

Arquivos que mudam no projeto `sushi-houze-cardapio` (a pasta do computador do Flávio).
Os outros arquivos (fotos, vídeo, cozinha.html, dono.html, equipe.html, sw.js, cardapio-dados.js…) continuam iguais.

## Onde ficam os dados agora
No projeto Supabase da padaria (`qpeczcshneodlxqfqtso`), em tabelas e funções só do Sushi Höuze (prefixo `sh_`,
ver `supabase/sushi.sql`). Nada da padaria nem do Sabor do Espeto é lido ou mexido.
- `sh_no`: pedidos, chamados, contas, pedidos pelo cardápio, esgotados, equipe e presença do clube na mesa.
  As telas só **leem** (com a chave pública) e recebem as mudanças em tempo real.
- `sh_privado`: cartões do clube, PINs embaralhados, notificações, travas e registro. Ninguém de fora lê.
- Só o servidor (`api/salao.js`) grava, pelas funções `sh_ler`/`sh_gravar`, com a chave `SH_CHAVE`.
  O banco guarda só o embaralhado dela (`sh_chave`) e cada chave só vale para a loja dela.

| Arquivo | O que mudou |
|---|---|
| `api/salao.js` (novo) | O servidor que grava tudo e confere quem pede; traz do Firebase o que ainda estiver lá |
| `api/_banco.js` (novo) | Acesso do servidor ao Supabase (e leitura do Firebase antigo durante a mudança) |
| `api/avisar.js` | Lê as inscrições de notificação pelo servidor |
| `clube-regras.js` (novo) | Regras e prêmios do clube, iguais na tela e no servidor |
| `sistema.js` | Lê do Supabase em tempo real; grava pelo servidor; loja de teste na prévia; PINs de fábrica tirados |
| `fidelidade.js` | Clube de pontos pelo servidor; botão de apagar os dados |
| `equipe.js` | Entrada com PIN pelo servidor (trava depois de 5 erros) e sessão assinada |
| `avisos.js` | Inscrição das notificações pelo servidor |
| `garcom.html` | Final do celular só para a equipe |
| `index.html` | Texto de privacidade e "Apagar meus dados do clube" |
| `vercel.json`, `.vercelignore` | Cabeçalhos de segurança; PDFs, SQL e regras fora do site |
| `regras-firebase.json` | Para fechar o Sushi Höuze no Firebase **no fim** |

## Variáveis na Vercel (Settings → Environment Variables, só Production)
- `SH_CHAVE`: a chave do servidor no banco (criada junto com a linha `producao` em `sh_chave`).
- `SEGREDO_SALAO`: um texto aleatório longo (64 letras/números). **Nunca troque depois**: os códigos dos cartões saem dele.
- `VAPID_PRIVATE`: já existe.

## Ordem para colocar no ar
1. Criar a chave de produção no banco e pôr `SH_CHAVE` e `SEGREDO_SALAO` em Production. (Feito em 23/12.)
2. Publicar estes arquivos (do computador do Flávio, como sempre).
3. A primeira pessoa da equipe que entrar já traz do Firebase a equipe, os esgotados, os pedidos e as contas (só uma vez).
4. Cada pessoa da equipe entra com o PIN de sempre: no primeiro acerto o PIN vem do Firebase e fica embaralhado aqui.
   Os cartões do clube vêm na primeira vez que o cliente entra de novo (e saem do Firebase).
   As notificações do celular têm que ser ligadas de novo.
5. Trocar os PINs que ainda forem 1234, 1111 ou 2222.
6. Quando todos tiverem entrado: colar `regras-firebase.json` junto com as regras das outras lojas no Firebase.

Testes (sem banco de verdade): `node testes/teste.mjs`, `node testes/cli-teste.mjs`, `node testes/prod.mjs`.

## 24/12/2026 · só a parte da mesa, para apresentar
Esta pasta já junta a correção de segurança acima com o que estava no ar (arquivos que não estão aqui continuam iguais aos do ar: fotos, vídeo, cozinha.html, equipe.html, garçom etc.).
- `index.html`: botão **Ver em vídeo** ao lado de **Ver cardápio** (abre os Reels); na entrada, quem ainda não tem cartão vê primeiro o pedido de **nome e WhatsApp** para o clube de pontos (dá para pular: "Agora não, só ver o cardápio"); link para a página de privacidade.
- `privacidade.html` (novo): aviso de privacidade (LGPD) do cardápio e do clube.
- `dono.html`: o cartão **Estoque** abre o estoque dentro do painel (dono e gerente), sem sair do sistema.
- `estoque/` (novo): o estoque (antes só em sushi-houze-estoque.vercel.app), agora lendo as contas fechadas do Supabase (`sh_no`) em vez do Firebase. Continua com o PIN próprio do estoque.
- Os PDFs (proposta e contrato) não vão mais para o site (estavam abertos para qualquer um no ar).
