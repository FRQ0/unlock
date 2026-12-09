# Pede Direto · Queiroz Gestão

> **A Queiroz Gestão não faz SaaS.** Fazemos **sistemas sob medida** para empresas de **Frutal-MG**.
> Cada cliente recebe o sistema montado e ajustado do jeito do negócio dele, implantado e acompanhado pela Queiroz.
> Não tem página de vendas, cadastro aberto, teste grátis nem tabela de planos: é **um plano só**, com valor combinado direto com o cliente.
>
> A Queiroz Gestão presta serviço para empresas da cidade crescerem sem depender de sistema de terceiro.
> Elas contam com o nosso sistema, que tem diferenciais que os sistemas convencionais não entregam.

Delivery próprio para restaurantes: o cliente pede direto, sem taxa por pedido, e volta toda semana.
O iFood vira vitrine; o sistema faz o desmame.

## O que tem
- **Cardápio da loja** (`/nome-da-loja`): cardápio simples e rápido, até 5 destaques animados (vídeo ou 3D), carrinho, entrega por bairro ou retirada, cupom, cliente reconhecido no segundo pedido ("Pedir de novo").
- **Pix copia e cola** com o valor certo, direto na conta da loja (sem API, sem taxa). A loja confirma no painel.
- **Acompanhamento do pedido** em tempo real, avaliação depois da entrega e botão para o Google.
- **Cartão fidelidade** (selos ou cashback), só no pedido direto. Prêmio vira cupom sozinho.
- **Painel do dono** (`/painel`): "quanto você deixou de pagar ao iFood", pedidos ao vivo com som, impressão de comanda, cardápio, clientes (CSV), desmame (QR por origem + panfleto da sacola), promoções prontas, lembretes do dia, clientes sumindo, cupons, entrega/horário, configurações, equipe.
- **Área da Queiroz** (`/admin`): lista de clientes, pedidos e vendas do mês de cada um, colocar no ar ou pausar, "Abrir painel" do cliente e implantar cliente novo.
- **Endereço principal** (`/`): abre direto a loja do cliente (variável `LOJA_PRINCIPAL`) ou o login do painel. Não existe página de vendas.

WhatsApp: sem API paga. Os botões usam links `wa.me` (grátis): o sistema monta a mensagem e o dono toca para enviar.

## Rodar
```bash
npm install
cp .env.example .env.local   # preencha
npm run dev
```
Variáveis: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET` (32+ caracteres), `SITE_URL` e `LOJA_PRINCIPAL` (opcionais; `LOJA_PRINCIPAL` é o endereço da loja que abre no `/`, ex.: `pizzaria-do-beto`).

Banco: rode `supabase/schema.sql` no SQL Editor do Supabase (tabelas com prefixo `pd_`, RLS ligado; só o servidor acessa).
Loja de demonstração: `node --env-file=.env.local scripts/seed.mjs` (Pizzaria do Beto, dono `beto@demo.com` / `demo1234`).

## Implantar um cliente novo
1. Entre no `/admin` com o acesso da Queiroz e preencha **Implantar cliente novo** (loja, dono, e-mail e senha inicial).
2. Clique em **Abrir painel** e monte com o cliente, seguindo "Começar": logo e cor, cardápio, bairros e horário, chave Pix, link do Google.
3. Imprima os panfletos em **Desmame do iFood** e coloque em toda sacola.
4. Passe o acesso para o dono. Se precisar, pause os pedidos pelo site no `/admin`.

## Mostrar para um cliente
Abra a loja de exemplo (`/pizzaria-do-beto`) no celular, faça um pedido e mostre ele chegando no painel (`/entrar`, `beto@demo.com` / `demo1234`).

## Testes
`npm test` (preço, cupom, cashback, Pix com CRC oficial, horário que passa da meia-noite, telefone).
