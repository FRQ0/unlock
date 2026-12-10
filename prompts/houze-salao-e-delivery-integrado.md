# Prompt: Sushi Höuze, salão e delivery num site só (projeto de integração)

> Para colar numa sessão nova do Claude Code. Feito pela Queiroz Gestão (Frutal-MG): sistema sob medida, não SaaS.

---

## Quem você é e a regra de ouro

Você é um desenvolvedor sênior. Vai criar **um terceiro projeto, novo**, chamado **Höuze Integrado**. Ele junta dois sistemas que já funcionam num site só, para o cliente e para o dono.

**Regra de ouro: não altere nada nos dois sistemas que já existem.** Nenhum arquivo, nenhuma configuração, nenhum deploy, nenhuma tabela, nenhuma regra de banco. Você só pode **ler** dos dois e **conversar** com eles pelos caminhos que já existem: o endereço público, o banco de cada um e as APIs públicas do banco. Se em algum momento parecer que só dá para resolver mexendo num deles, **pare e me pergunte**. Não contorne.

Toda mensagem para mim, todo texto de tela e todo comentário de código em português do Brasil, simples e direto. Sem jargão para o dono do restaurante.

---

## O que já existe (não mexer)

### Sistema A: cardápio do salão (Sushi Höuze)

- No ar em `https://sushi-houze-cardapio.vercel.app`. É um projeto Vercel **estático, sem Git** (projeto `sushi-houze-cardapio`). O código só existe no deploy: baixe os arquivos pela API do Vercel (`/v6/deployments/{id}/files` e `/v7/deployments/{id}/files/{uid}`) para **ler**, nunca para publicar.
- HTML e JavaScript puros (ES modules), sem build. As páginas são:
  - `index.html`: cliente na mesa, aberto por `?mesa=N` (QR ou NFC).
  - `garcom.html`, `cozinha.html` e `dono.html`: telas da equipe.
  - `equipe.html`: entrada da equipe por PIN.
  - `identidade.html`.
- Arquivos de apoio:
  - `sistema.js`: configuração e camada de banco.
  - `cardapio-dados.js`: os 204 itens, que são a **fonte da verdade** do cardápio.
  - `sugestao.js`, `fidelidade.js`, `avisos.js`, `gestos.js`, `sw.js` e `manifest.json` (com `start_url: ./index.html`).
  - Função `api/avisar.js`, que manda Web Push.
- Todos os caminhos internos são **relativos** (`fotos/c07.jpg`, `api/avisar`, `./sistema.js`).
- Banco: **Firebase Realtime Database**, projeto `unlock-cardapio`, raiz `lojas/sushihouse/`. Os caminhos usados são:

  | Caminho | Conteúdo |
  |---|---|
  | `pedidos/{id}` | `{ mesa: "3", itens: [{id:"c07", nome, preco, qtd, obs?, sug?}], status: "novo"\|"preparando"\|"pronto"\|"entregue", criado: ms, pago: bool, tPreparo?, tPronto? }`. A **cozinha lê daqui**, toca som e imprime. |
  | `esgotados/{idItem}` | `true` quando o item está esgotado (o dono liga e desliga). |
  | `contas/{id}` | Contas fechadas com `pagoEm`. O "faturamento de hoje" do dono vem daqui, não de `pedidos`. |
  | `chamados`, `solicitacoes`, `equipe`, `fidmesa` | Uso interno do salão: **não escrever**. |

- PINs ficam no código do cliente (`dono 1234`, `garçom 1111`, `cozinha 2222`).

### Sistema B: delivery Pede Direto

- No ar em `https://pede-direto.vercel.app`. Código no repositório `FRQ0/unlock`, pasta `pede-direto/` (Next.js 15, App Router).
- Rotas na raiz do domínio:
  - Loja: `/{slug}`, mais `/{slug}/pedido/{token}`.
  - Painel e acesso: `/painel/*`, `/entrar`, `/admin`.
  - Internas: `/api/*` e `/_next/*`.
- Banco: **Supabase** (projeto `dbsxytxwakxfcespitll`, sa-east-1). Tabelas `pd_*`: `pd_lojas`, `pd_produtos`, `pd_categorias`, `pd_pedidos`, `pd_clientes`, `pd_bairros`, `pd_cupons` e outras.
  - `pd_produtos` tem `esgotado`, `foto_url`, `modelo_url` (3D), `tamanho_cm` e `sugestoes`.
  - `pd_pedidos` tem `numero`, `status`, `itens` (json com `produto_id`, `nome`, `qtd`, `preco_unit`, `total`, `escolhas`, `sug?`) e `total`.
  - **Não tocar em tabelas sem o prefixo `pd_`**: o projeto Supabase é compartilhado com outros sistemas.
- Proteção de deploy do Vercel ligada em `all_except_custom_domains`. O endereço `.vercel.app` pede login até o dono desligar a proteção, ou até usar domínio próprio.

---

## A solução: um site só, sem reescrever nada

Não se reconstrói o que já funciona: **conecta**. O projeto novo tem três peças.

### 1. A porta única (um endereço só)

Um projeto Vercel novo, `houze-integrado`, que é o único endereço que o cliente e o dono usam. Ele **repassa** cada caminho para o sistema certo com *rewrites* (proxy). O navegador continua vendo um site só.

| Caminho no site novo | Vai para | Por quê |
|---|---|---|
| `/` | página inicial nova (deste projeto) | "Estou no restaurante" e "Pedir em casa", mais horário, endereço e Instagram. É o link da bio. |
| `/mesa/:path*` | `sushi-houze-cardapio.vercel.app/:path*` | O cardápio usa caminhos relativos, então funciona dentro de `/mesa/`. A mesa 3 fica `/mesa/?mesa=3`. |
| `/sushi-houze`, `/sushi-houze/:path*` | `pede-direto/sushi-houze/...` | Loja do delivery (slug `sushi-houze`). |
| `/_next/:path*`, `/api/:path*`, `/painel/:path*`, `/entrar` | `pede-direto/...` | Arquivos e telas do Next do delivery, que usam caminhos absolutos. |
| `/central`, `/ponte/*` | este projeto | Central do dono e a ponte (abaixo). |

Regras desta peça:

- **Este projeto não pode usar `/_next` nem `/api`**, porque esses caminhos são do delivery. Faça a porta como **site estático + funções serverless em `/ponte/*`**, só com `vercel.json` e sem Next. Se precisar de framework, use um com prefixo próprio de arquivos.
- As placas QR já impressas apontam para `sushi-houze-cardapio.vercel.app/?mesa=N` e **continuam funcionando**. As placas novas apontam para `/mesa/?mesa=N`.

Testes obrigatórios desta peça (escreva um teste de ponta a ponta para cada um):

1. Os **server actions** do Next passam pelo proxy: fazer um pedido completo no delivery pelo endereço novo. O Next confere o `Origin` contra `x-forwarded-host`.
2. Pela porta nova, o **Service Worker e o manifest** do cardápio (`/mesa/sw.js`, escopo `/mesa/`) registram sem erro.
3. **Web Push** (`/mesa/api/avisar`) chega.
4. Os **cookies** de sessão do painel do delivery funcionam no endereço novo.

**Plano B, se algum desses falhar sem mexer nos sistemas:** subdomínios do mesmo domínio próprio, ligados direto nos projetos que já existem. Isso é só configuração de domínio no Vercel, sem código:

- `houze.com.br` é a porta.
- `mesa.houze.com.br` vai para o projeto do cardápio.
- `pedir.houze.com.br` vai para o projeto do delivery. Com domínio próprio, a proteção do Vercel também deixa de bloquear.

**Me pergunte antes de comprar ou configurar domínio.**

### 2. A ponte (os dados conversam)

São funções em `/ponte/*` mais um agendador. A ponte é a **única** peça que escreve nos dois bancos, e só nos caminhos abaixo:

1. **Cardápio único, do salão para o delivery.** O dono continua cuidando do cardápio só no salão.
   - Lê `https://sushi-houze-cardapio.vercel.app/cardapio-dados.js` e grava em `pd_produtos` e `pd_categorias` da loja `sushi-houze`: nome, descrição, preço, categoria e foto (URL absoluta do cardápio).
   - Usa o `id` do item do salão (`c07`) como chave de ligação. Crie a tabela nova `pd_vinculo_houze(item_salao text pk, produto_id uuid)`: é uma tabela nova, não altera as existentes.
   - Item que sumiu do salão fica **inativo** no delivery, nunca apagado, porque pedidos antigos apontam para ele.
   - Preço de delivery diferente do salão: tabela nova `pd_ajuste_delivery_houze(item_salao, preco_delivery?, so_salao bool)`, editada na Central.
2. **Esgotado em um toque, valendo para os dois.**
   - Lê `lojas/sushihouse/esgotados` do Firebase pela API REST (`.../esgotados.json`) e copia para `pd_produtos.esgotado`.
   - O caminho contrário só se eu pedir.
   - Frequência: a cada 1 minuto com `pg_cron` + `pg_net` no Supabase, ou com uma Edge Function agendada. O Vercel grátis só roda cron 1 vez por dia, então não use ele.
3. **Pedido do delivery cai na mesma cozinha.**
   - Quando entra um `pd_pedidos` novo da loja `sushi-houze`, use um Database Webhook do Supabase chamando `/ponte/pedido`. A ponte cria em `lojas/sushihouse/pedidos` o pedido no formato exato do salão:
     ```js
     { mesa: "🛵 51", itens: [{ id: "c07", nome, preco, qtd, obs? }], status: "novo", criado: Date.now(), pago: true, origem: "delivery", pdId: "<uuid>" }
     ```
     O campo `mesa` com o número do pedido faz a cozinha mostrar "MESA 🛵 51", tocar o som e imprimir igual a um pedido do salão. `pago: true` evita que o pedido entre na comanda de alguma mesa.
   - **Volta do status:** quando a cozinha marcar `preparando` ou `pronto`, a ponte atualiza o `pd_pedidos.status` (`preparando` e `pronto`/`saiu`, conforme o fluxo do delivery). O cliente vê o andamento no acompanhamento do delivery. Use o mesmo agendador de 1 minuto lendo os pedidos com `origem: "delivery"`, ou um listener num processo leve.
   - **Não deixar entrar duas vezes:** guarde o `pdId` e confira antes de criar.
   - Verifique se o pedido do delivery aparece no "vendas por hora" e nos "mais vendidos" do salão. **Me avise** para eu decidir se isso é bom (visão do dia inteiro) ou ruim. O faturamento do dono não muda, porque ele vem de `contas`.
4. **3D e 360 iguais nos dois.** O mesmo arquivo `.glb` do prato serve para o `modelo_url` do delivery. A Central mostra quais pratos têm 3D no salão e ainda não têm no delivery.

Regras da ponte:

- A ponte é **idempotente**: rodar duas vezes não duplica nada.
- Cada execução registra o que fez numa tabela nova `pd_ponte_log_houze`: quando, o quê, ok ou erro.
- Chaves (Supabase service role, Firebase) **só no servidor**, em variáveis de ambiente do projeto novo. Nunca no navegador, nunca no Git.
- Se o Firebase não aceitar escrita sem login, **pare e me pergunte**. Não mude as regras do Firebase.

### 3. A Central do dono (`/central`)

- Um login só, por PIN do dono, com sessão em cookie `httpOnly` assinado e limite de tentativas.
- Mostra numa tela:
  - **Vendas de hoje:** salão (de `contas`) + delivery (de `pd_pedidos`) = total do dia, com ticket médio de cada um.
  - **Agora:** mesas abertas e chamados (do Firebase, só leitura) e pedidos de delivery em andamento.
  - **"Ficou no caixa":** a comissão que o delivery próprio deixou de pagar ao iFood este mês (usar a mesma conta da tela de Resultados do delivery).
  - **Saúde da ponte:** última sincronização, itens com erro e botão "sincronizar agora".
  - **Atalhos** que abrem as telas que já existem, dentro do mesmo site: `/mesa/dono.html`, `/mesa/garcom.html`, `/mesa/cozinha.html` e `/painel` do delivery.
- Mesma identidade do Sushi Höuze: preto e verde, logo, fonte em itálico pesado nos títulos.

---

## Ordem de trabalho

1. **Ler e mapear.**
   - Baixar os arquivos do cardápio pela API do Vercel e ler o Pede Direto.
   - Escrever `MAPA.md` com tudo o que a integração vai usar: caminhos, formatos e riscos.
   - Não escrever código de produção ainda.
2. **Porta.**
   - Montar o `vercel.json` com os rewrites e a página inicial.
   - Rodar os 4 testes obrigatórios no deploy de prévia.
   - Se um falhar, parar e me apresentar o plano B.
3. **Loja `sushi-houze` no delivery.**
   - Criar a loja pelo fluxo de "Implantar cliente novo" do `/admin`, que já existe: é uso do sistema, não alteração.
   - Rodar a sincronização do cardápio e conferir os 204 itens, preços e fotos.
4. **Esgotado sincronizado:** testar marcar e desmarcar no `dono.html` e ver mudar no delivery em até 1 minuto.
5. **Pedido do delivery na cozinha.**
   - Fazer um pedido de teste e ver: chega na `cozinha.html`, toca, imprime e volta o status.
   - Usar `?local=1` só para testes de tela. O teste de ponta a ponta usa o Firebase real com uma loja de teste `sushihouse-teste`.
   - Apagar os dados de teste no fim.
6. **Central do dono.**
7. **Teste geral no celular** (Pixel 5 e iPhone 13 no Playwright, CPU 4x mais lenta). Para cada uma das telas, medir o tempo até aparecer o conteúdo; a meta é menos de 1,5 s:
   - `/`
   - `/mesa/?mesa=1`
   - `/sushi-houze`
   - `/central`
8. **README.md** em português: o que é, como as três peças funcionam, como rodar, as variáveis de ambiente e "o que fazer se a ponte parar".

---

## Pronto quando

- [ ] Nenhum arquivo, deploy, tabela ou regra dos sistemas A e B foi alterado. Mostre o `git status` do B e o id do deploy do A antes e depois, iguais.
- [ ] Um endereço só abre a página inicial, a mesa, o delivery, o painel do delivery e a Central.
- [ ] Mudar preço ou foto no `cardapio-dados.js` aparece no delivery na sincronização seguinte.
- [ ] Esgotado no salão some do delivery em até 1 minuto.
- [ ] Pedido do delivery chega na cozinha do salão com som e impressão, e o status volta para o cliente.
- [ ] A Central soma salão + delivery do dia corretamente: confira com uma conta feita à mão.
- [ ] Testes automáticos passando, sem chave no Git e sem erro no console.

## Riscos que você me conta antes de decidir

- **Segurança do salão:** PINs no código do navegador e o banco Firebase com regras possivelmente abertas. Não corrija, só **relate** com o risco e a sugestão.
- **Duas fontes de cliente:** a fidelidade do salão e o cashback do delivery são separados. A unificação fica para uma fase 2, com a minha aprovação.
- **Pedido de delivery nos relatórios do salão** (item 3 da ponte).
- Qualquer coisa que pareça exigir mudança nos sistemas A ou B.

Qualquer erro ou dúvida: pare, me explique em uma frase simples e proponha duas saídas. A gente decide junto.
