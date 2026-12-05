# Estoque Pão Doce Pão: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site único (contar, pedidos, produtos) para o estoque da padaria Pão Doce Pão, com ~300 produtos já cadastrados e sugestão de pedido.

**Architecture:** Página estática em HTML/CSS/JS puros (módulos ES, sem build) na pasta `estoque-pdp/`, publicada na Vercel como projeto `estoque-pdp`. Os dados ficam no projeto Supabase já existente (`dbsxytxwakxfcespitll`), em tabelas com prefixo `estoque_`, com RLS ligado e sem políticas. Todo acesso passa por funções RPC `security definer` que conferem o PIN. A lógica pura (sugestão, ideal aprendido, texto do pedido, fila offline) fica num módulo separado e testado com `node --test`.

**Tech Stack:** HTML/CSS/JS, `@supabase/supabase-js@2` via CDN (esm.sh), Postgres/pgcrypto, Node 20+ `node:test`, Playwright (pré-instalado) para o teste final.

**Spec:** `docs/superpowers/specs/2026-12-05-estoque-padaria-design.md`

## Global Constraints

- Todo texto da interface em português do Brasil.
- Unidades: só `un` e `cx`; o padrão é `un`.
- Dias: seg = Cotuba, Coca-Cola, Ravena Doces, Itambé, Sadia, Sucos Pomares, Império, CAF; qui = Casa Paulista, Cecotti; sex = Líder; sem dia ("quando precisar") = Nestlé, Coppa, Souza Cruz, Pão de queijo, Israel.
- Não usar o "mínimo" da planilha em lugar nenhum; `ideal` começa vazio (null).
- Cores: amarelo `#F6C700`, azul `#074BB7`, preto `#0B1526`, creme `#FAF5EB`, papel `#F0E9DC`, vermelho `#A92B26` (só alertas). Fontes: Newsreader (títulos) e Manrope (texto), via Google Fonts.
- Sugestão = `max(0, ideal − contado)`. Sem ideal: média arredondada de `(contado + pedido)` das últimas 4 contagens com pedido. Sem histórico: sem sugestão.
- Um site só: todas as telas em qualquer aparelho, layout responsivo, botões de no mínimo 44px.
- Nenhuma tabela `estoque_*` acessível sem PIN. A chave anon pode ficar no código.
- Não mexer no site da Unlock: adicionar `estoque-pdp/` ao `.vercelignore` da raiz.

## Review Focus

- Contagem enviada sem internet: vai para a fila, é reenviada quando a conexão volta e não é duplicada (teste na Task 2).
- Produto deixado em branco na contagem conta como "não contado", não como zero: não entra nos itens e aparece com "—" no pedido (testes nas Tasks 2 e 4).
- Contado maior que o ideal: a sugestão é 0, nunca negativa (teste na Task 2).
- PIN errado: aparece a mensagem "PIN incorreto" e nenhum dado é mostrado; o PIN salvo é apagado (teste na Task 3 e no smoke da Task 5).
- Duas contagens do mesmo fornecedor no mesmo dia: a tela Pedidos mostra a mais recente que ainda não foi pedida; a outra fica no histórico (teste na Task 3).

---

### Task 1: Produtos limpos e banco de dados

**Files:**
- Create: `estoque-pdp/db/produtos.json`: lista limpa, `[{fornecedor, dias:[1..5], produtos:[{nome, unidade}]}]` na ordem da planilha
- Create: `estoque-pdp/db/schema.sql`: tabelas, RLS e funções RPC
- Create: `estoque-pdp/db/gerar_seed.py`: lê `produtos.json` e escreve `seed.sql`
- Create: `estoque-pdp/db/seed.sql` (gerado)
- Create: `estoque-pdp/db/aplicar.sh`: envia um `.sql` para `POST https://api.supabase.com/v1/projects/dbsxytxwakxfcespitll/database/query`
- Create: `estoque-pdp/db/smoke.sql`: chamadas RPC de verificação

**Interfaces:**
- Produces (tabelas): `estoque_fornecedores(id, nome, dias int[], ordem)`, `estoque_produtos(id, fornecedor_id, nome, unidade check in ('un','cx'), ideal int null, ordem, ativo bool default true)`, `estoque_contagens(id, fornecedor_id, criado_em timestamptz default now(), pedido_em timestamptz null)`, `estoque_itens(contagem_id, produto_id, contado int not null, pedido int null, primary key(contagem_id, produto_id))`, `estoque_config(chave text pk, valor text)` com `pin_hash` (bcrypt via `crypt()`).
- Produces (RPC, todas recebem `p_pin text` primeiro e levantam `PIN incorreto` se ele não confere):
  - `estoque_checar_pin(p_pin) → boolean`: não levanta erro, só devolve false
  - `estoque_dados(p_pin) → json` `{fornecedores:[{id,nome,dias,ordem}], produtos:[{id,fornecedor_id,nome,unidade,ideal,ordem}], contagens:[{id,fornecedor_id,criado_em,pedido_em,itens:[{produto_id,contado,pedido}]}]}`, com as últimas 6 contagens de cada fornecedor e só os produtos ativos
  - `estoque_enviar_contagem(p_pin, p_fornecedor int, p_itens json, p_chave text) → int`: `p_chave` é um id gerado no aparelho; se já existir uma contagem com essa chave, devolve o id dela sem criar outra (para não duplicar o reenvio offline). A coluna é `estoque_contagens.chave text unique`.
  - `estoque_salvar_pedido(p_pin, p_contagem int, p_itens json [{produto_id,pedido}], p_feito boolean) → void`: `p_feito=true` grava `pedido_em=now()`
  - `estoque_salvar_produto(p_pin, p_produto json {id?,fornecedor_id,nome,unidade,ideal}) → int`: upsert
  - `estoque_remover_produto(p_pin, p_id int) → void`: grava `ativo=false`
  - `estoque_salvar_fornecedor(p_pin, p_id int, p_dias int[]) → void`
  - `estoque_trocar_pin(p_pin, p_novo text) → void`
- `grant execute` só nas funções, para `anon`. Tabelas com RLS ligado e sem políticas.

- [ ] **Step 1: Montar `produtos.json`** a partir da planilha (`/root/.claude/uploads/.../COMPRAS_PADARIA.xlsx`), seguindo as regras de nomes do spec: corrigir a grafia, juntar a subcategoria ao nome (CAF: "Saco 20x30", "Sacola média", "Bandeja isopor pequena"; Coca: "Suco litro caju"), Sadia uma vez só, ignorar a coluna de mínimo e linhas como "VALOR TOTAL". Unidade `cx` onde a planilha diz "cx"; o resto `un`.
- [ ] **Step 2: Conferir:** `python3 -c` que conta fornecedores (= 18) e produtos (entre 290 e 320) e confirma que não há nome repetido dentro do mesmo fornecedor.
- [ ] **Step 3: Escrever `schema.sql`** (idempotente: `create table if not exists`, `create or replace function`) e `smoke.sql`, que chama `estoque_dados('errado')` e espera o erro `PIN incorreto`; com o PIN certo, envia uma contagem com a chave `smoke-1` duas vezes e confere que o id é o mesmo; depois apaga a contagem de teste.
- [ ] **Step 4: Aplicar** `schema.sql`, depois `seed.sql` (o PIN inicial vem de `ESTOQUE_PIN`, nunca gravado no repositório), depois `smoke.sql`. Esperado: o smoke termina sem erro; `select count(*) from estoque_produtos` no intervalo do Step 2.
- [ ] **Step 5: Commit** de `estoque-pdp/db/`.

### Task 2: Lógica pura (`logica.js`)

**Files:**
- Create: `estoque-pdp/js/logica.js`
- Test: `estoque-pdp/test/logica.test.js`
- Create: `estoque-pdp/package.json` (`{"type":"module","scripts":{"test":"node --test test/"}}`)

**Interfaces:**
- Produces:
  - `idealDoProduto(produto: {ideal:number|null}, historico: Array<{contado:number, pedido:number|null}>) → number|null`: `historico` vai do mais novo para o mais velho
  - `sugestao(contado: number|null, ideal: number|null) → number|null`
  - `fornecedoresDoDia(fornecedores, diaSemana: 0..6) → {doDia: [], quandoPrecisar: []}`: `diaSemana` no formato do `Date.getDay()` (1 = segunda); os dois grupos ordenados por `ordem`
  - `itensDaContagem(valores: Record<produtoId, string>) → Array<{produto_id:number, contado:number}>`: ignora valores em branco e inválidos
  - `textoPedido(nomeFornecedor: string, linhas: Array<{nome, unidade, pedido}>) → string`
  - `novaChave() → string` (`crypto.randomUUID()`)
  - `criarFila(storage) → {adicionar(item), pendentes(): item[], remover(chave), async enviarTodos(enviar: (item)=>Promise)}`: `storage` tem a interface do `localStorage` e a fila é guardada na chave `estoque-fila`

- [ ] **Step 1: Escrever os testes que falham:**

```js
test('ideal definido vence o histórico', () => assert.equal(idealDoProduto({ideal:12}, [{contado:1,pedido:30}]), 12));
test('ideal aprendido = média das últimas 4 com pedido', () =>
  assert.equal(idealDoProduto({ideal:null}, [{contado:2,pedido:8},{contado:4,pedido:null},{contado:1,pedido:9},{contado:3,pedido:9},{contado:0,pedido:11},{contado:50,pedido:50}]), 11)); // (10+10+12+11)/4 = 10.75 → 11
test('sem histórico, sem ideal', () => assert.equal(idealDoProduto({ideal:null}, []), null));
test('sugestão nunca negativa', () => assert.equal(sugestao(15, 12), 0));
test('sugestão normal', () => assert.equal(sugestao(4, 12), 8));
test('não contado não tem sugestão', () => assert.equal(sugestao(null, 12), null));
test('segunda traz os fornecedores de segunda; os sem dia vão para quandoPrecisar', ...);
test('em branco não entra na contagem, zero entra', () =>
  assert.deepEqual(itensDaContagem({1:'', 2:'0', 3:'5', 4:'abc'}), [{produto_id:2,contado:0},{produto_id:3,contado:5}]));
test('texto do pedido ignora zeros e mostra a unidade', () =>
  assert.equal(textoPedido('Coca-Cola', [{nome:'Coca 2 L',unidade:'un',pedido:8},{nome:'Fanta lata',unidade:'cx',pedido:2},{nome:'Sprite',unidade:'un',pedido:0}]),
  'Pedido Pão Doce Pão: Coca-Cola\n8 un: Coca 2 L\n2 cx: Fanta lata'));
test('fila: falha mantém o item, sucesso remove, reenvio com a mesma chave', async () => { /* storage em memória; enviar falha na 1ª vez e funciona na 2ª; pendentes() vazio no fim; enviar recebeu a mesma chave as duas vezes */ });
```

- [ ] **Step 2: Rodar** `cd estoque-pdp && npm test`. Esperado: FAIL (módulo não existe).
- [ ] **Step 3: Implementar `logica.js`** com as assinaturas acima.
- [ ] **Step 4: Rodar** `npm test`. Esperado: todos passam.
- [ ] **Step 5: Commit.**

### Task 3: Acesso aos dados (`api.js`) e o PIN

**Files:**
- Create: `estoque-pdp/js/config.js`: `export const SUPABASE_URL = 'https://dbsxytxwakxfcespitll.supabase.co'; export const SUPABASE_ANON_KEY = '…'` (a chave anon vem da Management API, em `/v1/projects/{ref}/api-keys`)
- Create: `estoque-pdp/js/api.js`
- Test: `estoque-pdp/test/api.test.js`

**Interfaces:**
- Consumes: as funções RPC da Task 1.
- Produces: `criarApi(cliente, storage) → {temPin(), async entrar(pin) → boolean, sair(), async dados(), async enviarContagem(fornecedorId, itens, chave), async salvarPedido(contagemId, itens, feito), async salvarProduto(p), async removerProduto(id), async salvarFornecedor(id, dias), async trocarPin(novo)}`. O PIN fica no `storage` na chave `estoque-pin`. Quando a resposta traz o erro `PIN incorreto`, a função apaga o PIN e lança `Error('PIN incorreto')`.
- Produces: `contagemEmAberto(contagens, fornecedorId) → contagem|null`: a mais recente com `pedido_em == null`.

- [ ] **Step 1: Testes que falham**, com um cliente falso (`{rpc: async (nome, args) => ...}`):
  - `entrar('1234')` com `estoque_checar_pin` devolvendo false → retorna false e `temPin()` é false.
  - `dados()` recebendo o erro `PIN incorreto` → lança erro e o PIN é apagado do storage.
  - `contagemEmAberto` com duas contagens abertas do mesmo fornecedor → devolve a de `criado_em` mais recente; com uma já pedida e uma aberta → devolve a aberta.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar** `api.js`, que repassa o PIN como `p_pin` em toda chamada.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit.**

### Task 4: Interface (as três telas, com a identidade visual)

**Files:**
- Create: `estoque-pdp/index.html`, `estoque-pdp/css/estilo.css`, `estoque-pdp/js/app.js`, `estoque-pdp/img/logo.png` (copiada de `padaria-pdp.vercel.app/logo-mark-pao-doce-pao.png`), `estoque-pdp/favicon.png`
- Modify: `.vercelignore` (adicionar `estoque-pdp/`)

**Interfaces:**
- Consumes: Tasks 2 e 3.
- Layout: topo amarelo com a logo e "Pão Doce Pão · Estoque" em Newsreader azul; navegação com as abas **Contar · Pedidos · Produtos**, que vira barra fixa embaixo no celular. Navegação por hash (`#contar`, `#pedidos`, `#produtos`).
- **Entrada:** se não há PIN salvo, um campo de PIN numérico e o botão "Entrar". Com PIN errado: "PIN incorreto".
- **Contar:** título "Hoje é segunda-feira", cartões dos fornecedores do dia e, abaixo, "Quando precisar" (recolhido). No fornecedor: busca, linhas com nome, unidade, botões −/+ de 44px e campo numérico vazio (vazio = não contado). Rascunho salvo no `localStorage` a cada mudança (`estoque-rascunho-<fornecedorId>`). "Enviar contagem" usa a fila da Task 2; mensagens: "Contagem enviada" ou "Sem internet: vai ser enviada quando a conexão voltar". A fila tenta de novo no evento `online` e quando a página abre.
- **Pedidos:** um cartão por fornecedor com contagem em aberto, mostrando data e hora. Tabela com Produto, Contado (ou "—"), Ideal, Pedir (input já preenchido com a sugestão). Contado abaixo do ideal fica em vermelho. Botões "Copiar pedido" (`navigator.clipboard` com `textoPedido`), "Salvar" e "Marcar como pedido". Atualiza a cada 30 s e quando a aba volta ao foco.
- **Produtos:** filtro por fornecedor; editar nome, unidade (un/cx), ideal; "+ Produto"; remover (com `confirm`); editar os dias de cada fornecedor (checkboxes seg–sex); trocar o PIN.

- [ ] **Step 1: Montar as telas** com os dados reais (servidor local `python3 -m http.server` dentro de `estoque-pdp/`).
- [ ] **Step 2: Conferir com Playwright** (`estoque-pdp/test/tela.spec.mjs`, rodado com `node`), num viewport de 390×844 e noutro de 1366×768: entrar com o PIN; em Contar aparecem os 8 fornecedores de segunda (data simulada numa segunda com `page.clock`); contar 2 produtos da Cotuba e deixar o resto em branco; enviar; em Pedidos a contagem da Cotuba aparece com os 2 contados e o resto com "—"; tirar screenshots dos dois tamanhos e olhar. Depois apagar a contagem de teste no banco.
- [ ] **Step 3: Commit.**

### Task 5: Publicar e entregar

**Files:**
- Create: `estoque-pdp/README.md`: como usar, o PIN e onde mudar a lista de produtos

- [ ] **Step 1: Criar o projeto `estoque-pdp` na Vercel** pela API (`api.vercel.com`), enviando os arquivos de `estoque-pdp/` (sem `db/` e `test/`), e publicar em produção.
- [ ] **Step 2: Smoke na URL publicada:** carrega, PIN errado mostra "PIN incorreto", PIN certo carrega os fornecedores. Screenshot no celular.
- [ ] **Step 3: Commit e push** para `claude/hopeful-shannon-ptquzq`.
