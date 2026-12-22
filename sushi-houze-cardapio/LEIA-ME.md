# Sushi Höuze · correção de segurança e LGPD (22/12/2026)

Arquivos que mudam no projeto `sushi-houze-cardapio` (a pasta do computador do Flávio).
Os outros arquivos (fotos, vídeo, cozinha.html, dono.html, equipe.html, sw.js, cardapio-dados.js…) continuam iguais.

| Arquivo | O que mudou |
|---|---|
| `api/salao.js` (novo) | O servidor que grava tudo no banco e confere quem pede |
| `api/_firebase.js` (novo) | Acesso do servidor ao Firebase com a chave de serviço |
| `api/avisar.js` | Lê as inscrições de notificação com a chave (o navegador não lê mais) |
| `clube-regras.js` (novo) | Regras e prêmios do clube, iguais na tela e no servidor |
| `sistema.js` | Gravações vão para o servidor; cartões lidos pelo servidor; loja de teste na prévia; PINs de fábrica tirados |
| `fidelidade.js` | Clube de pontos pelo servidor; botão de apagar os dados |
| `equipe.js` | Entrada com PIN pelo servidor (trava depois de 5 erros) e sessão assinada |
| `avisos.js` | Inscrição das notificações pelo servidor |
| `garcom.html` | Final do celular só para a equipe |
| `index.html` | Texto de privacidade e "Apagar meus dados do clube" |
| `vercel.json`, `.vercelignore` | Cabeçalhos de segurança; PDFs e regras fora do site |
| `regras-firebase.json` | Regras novas do banco (colar no console do Firebase) |

## Variáveis na Vercel (Settings → Environment Variables)
- `FIREBASE_CONTA`: o conteúdo do arquivo JSON da conta de serviço do Firebase
  (Firebase → Configurações do projeto → Contas de serviço → Gerar nova chave privada).
- `SEGREDO_SALAO`: um texto aleatório longo (64 letras/números). **Nunca troque depois**: os códigos dos cartões saem dele.
- `VAPID_PRIVATE`: já existe.

## Ordem para colocar no ar
1. Pôr as variáveis acima em Production.
2. Publicar estes arquivos.
3. Colar `regras-firebase.json` em Firebase → Realtime Database → Regras (juntando com as regras das outras lojas do mesmo banco).
4. O dono entra no painel e roda a arrumação uma vez (embaralha PINs antigos e limpa as presenças antigas).
5. Trocar os PINs da equipe que ainda forem 1234, 1111 ou 2222.

Testes (sem banco de verdade): `node testes/teste.mjs`, `node testes/cli-teste.mjs`, `node testes/prod.mjs`.
