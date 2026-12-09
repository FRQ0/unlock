# Pede Direto · Queiroz Gestão

Delivery próprio para restaurantes: o cliente pede direto, sem taxa por pedido, e volta toda semana.
O iFood vira vitrine; o Pede Direto faz o desmame.

## O que tem
- **Cardápio da loja** (`/nome-da-loja`): cardápio simples e rápido, até 5 destaques animados (vídeo ou 3D), carrinho, entrega por bairro ou retirada, cupom, cliente reconhecido no segundo pedido ("Pedir de novo").
- **Pix copia e cola** com o valor certo, direto na conta da loja (sem API, sem taxa). A loja confirma no painel.
- **Acompanhamento do pedido** em tempo real, avaliação depois da entrega e botão para o Google.
- **Cartão fidelidade** (selos ou cashback), só no pedido direto. Prêmio vira cupom sozinho.
- **Painel do dono** (`/painel`): "quanto você deixou de pagar ao iFood", pedidos ao vivo com som, impressão de comanda, cardápio, clientes (CSV), desmame (QR por origem + panfleto da sacola), promoções prontas, lembretes do dia, clientes sumindo, cupons, entrega/horário, configurações, equipe.
- **Admin da Queiroz** (`/admin`): lojas, planos, situação da assinatura, MRR, "entrar como".
- **Página de vendas** (`/`) com calculadora de economia e planos.

WhatsApp: sem API paga. Os botões usam links `wa.me` (grátis): o sistema monta a mensagem e o dono toca para enviar.

## Rodar
```bash
npm install
cp .env.example .env.local   # preencha
npm run dev
```
Variáveis: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET` (32+ caracteres), `SITE_URL` (opcional).

Banco: rode `supabase/schema.sql` no SQL Editor do Supabase (tabelas com prefixo `pd_`, RLS ligado; só o servidor acessa).
Loja de demonstração: `node --env-file=.env.local scripts/seed.mjs` (Pizzaria do Beto, dono `beto@demo.com` / `demo1234`).

## Cadastrar uma loja nova
1. A loja entra em `/cadastro` (14 dias grátis) **ou** você cria por lá e passa o acesso.
2. No painel, siga "Começar": logo e cor, cardápio, bairros e horário, chave Pix, link do Google.
3. Imprima os panfletos em **Desmame do iFood** e coloque em toda sacola.
4. No `/admin`, quando pagar, mude a situação para **ativa** e ajuste o vencimento.

## Testes
`npm test` (preço, cupom, cashback, Pix com CRC oficial, horário que passa da meia-noite, telefone).
