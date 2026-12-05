# Controle de estoque da padaria: design

Data: 2026-12-05

## Por que existe

Hoje a contagem de estoque é feita em folha impressa: imprime a lista de produtos, conta na padaria, manda pro tio, e o tio decide quanto pedir de cada fornecedor para deixar o estoque "num tanto bom". Funciona, mas é trabalhoso. Uma tentativa anterior com outra IA morreu porque exigia cadastrar produto por produto.

**Sucesso:** contar no celular, a contagem aparecer na hora no computador do tio já com uma sugestão de pedido, e ninguém ter que cadastrar os ~300 produtos à mão.

## Objetivos

- Contagem pelo celular, já separada pelos fornecedores do dia.
- Contagem visível na hora no computador do tio, sem precisar mandar nada.
- Sugestão de pedido automática por produto; o tio confere e ajusta.
- Todos os produtos já cadastrados a partir da planilha `COMPRAS_PADARIA.xlsx`.
- Abrir direto no navegador, por um endereço próprio, sem login em conta de terceiros.

## Fora do escopo

- Preços, valores e notas fiscais.
- Integração com caixa ou vendas.
- Contas de usuário individuais.
- Enviar o pedido automaticamente para o fornecedor.

## O que faria isso dar errado mesmo funcionando

- Ter que cadastrar ou configurar muita coisa antes de usar.
- Contar no celular ser mais lento do que na folha (botões pequenos, muita rolagem, digitação).
- Perder uma contagem por falta de internet.
- Sugestões absurdas que o tio precise refazer do zero.

## Restrições

- A pessoa que conta usa o celular; o tio usa um computador.
- A planilha tem um "mínimo" que **não** deve ser usado como base. Os estoques ideais virão depois.
- Custo zero ou perto disso.

## Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| A. Página dentro do Claude com banco compartilhado | Pronta no mesmo dia, sem contas novas | O tio precisaria de conta no Claude e de convite |
| **B. Site próprio (Vercel + Supabase)** | Endereço próprio, abre direto no navegador | Precisa criar contas gratuitas na Vercel e no Supabase |
| C. Planilha Google compartilhada | Familiar | Ruim de usar no celular, sem sugestão de pedido amigável |

**Escolhida: B**, por decisão do dono da padaria.

## Decisões já tomadas com o dono

- Site próprio (abordagem B).
- Dias de contagem:
  - **Segunda:** Cotuba, Coca-Cola, Ravena Doces, Itambé (Canto de Minas), Sadia, Sucos Pomares, Império, CAF
  - **Terça e quarta:** nenhum
  - **Quinta:** Casa Paulista, Cecotti
  - **Sexta:** Líder
- Produtos: todos os da planilha, sem usar o mínimo dela.

## Decisões do Claude (podem ser corrigidas)

- **Fornecedores sem dia informado** (Nestlé, Coppa, Souza Cruz, Pão de queijo/Casa Panificador, Israel/Casa Panificador) vão para uma lista "quando precisar", acessível em qualquer dia.
- **Sadia** aparece duas vezes na planilha (entrega terça e quinta). Vira uma lista só, contada na segunda.
- **Coppa e Cecotti** têm itens parecidos e continuam como fornecedores separados, igual à planilha.
- **Nomes** são corrigidos (castalha → castanha, shueeps → Schweppes, fominhas → forminhas etc.) e as subcategorias da planilha entram no nome (CAF: "sacolas / média" vira "Sacola média"; Coca: "suco litro / caju" vira "Suco litro caju").
- **Unidade** por produto: só **unidade (un)** ou **caixa (cx)**, editável; o padrão é "un". (Decisão do dono.)
- **Sugestão de pedido:**
  - Cada produto tem um **estoque ideal**: sugestão = ideal − contado (nunca negativa).
  - Sem ideal definido, o sistema usa a **média de (contado + pedido)** das últimas 4 contagens daquele produto.
  - Sem histórico, não há sugestão e o tio preenche.
- **Proteção:** um PIN da padaria, digitado uma vez por aparelho e guardado nele. Sem o PIN não se lê nem grava nada. Isso é feito com funções no Supabase que conferem o PIN; as tabelas não ficam abertas.
- **Sem internet:** a contagem em andamento fica salva no próprio celular e é enviada quando a conexão volta.
- **Tecnologia:** HTML, CSS e JavaScript puros, sem etapa de build, no mesmo estilo do resto do repositório. Supabase como banco. Hospedado na Vercel como um projeto separado, com a pasta `padaria-estoque/` como raiz. A pasta entra no `.vercelignore` do site da Unlock.

## Identidade visual (decisão do dono: mesma do site padaria-pdp.vercel.app, amarelo, preto e azul)

Padaria **Pão Doce Pão**, Av. José de Alencar, 385, Frutal-MG. A fachada é amarela, com o nome em letras serifadas azuis; a logo é um sol amarelo com um círculo azul, um trigo e uma plantação.

- Amarelo-sol `#F6C700` (fachada e logo): faixa do topo e destaques.
- Azul `#074BB7` (letreiro): botões principais e links.
- Preto/azul-noite `#0B1526`: textos e barra de navegação.
- Creme `#FAF5EB` (fundo do site de referência) e papel `#F0E9DC` nos cartões.
- Vermelho `#A92B26` só para alertas (ex.: "abaixo do ideal").
- Fontes: **Newsreader** (serifada, títulos, como no letreiro) e **Manrope** (textos e números).
- Logo: `logo-mark-pao-doce-pao.png`, copiada do site de referência.

## Telas (decisão do dono: um site só, tudo junto)

Todas as telas abrem em qualquer aparelho, sem separação entre celular e computador, e o layout se adapta ao tamanho da tela.

1. **Contar.** Abre no dia de hoje e mostra os fornecedores do dia. Ao tocar num fornecedor, vê a lista de produtos com botões −/+ grandes e um número editável. No fim, "Enviar contagem".
2. **Pedidos.** Mostra as últimas contagens por fornecedor. Por produto: contado, ideal, sugestão e um campo de pedido já preenchido com a sugestão. Botões para "Copiar pedido", que gera o texto pronto para mandar ao fornecedor pelo WhatsApp, e "Marcar como pedido".
3. **Produtos (ajustes).** Editar nome, unidade, estoque ideal e fornecedor; adicionar e remover produtos; editar os dias de cada fornecedor.

```
 Contar · Segunda              Pedido · Coca-Cola (seg 14:02)
 ┌──────────────────────┐      Produto        Contado Ideal Pedir
 │ Coca 2 L      [−] 4 [+]│      Coca 2 L          4    12  [ 8]
 │ Coca 3 L      [−] 1 [+]│      Coca 3 L          1     6  [ 5]
 │ Coca lata     [−] 9 [+]│      ...
 │      [ Enviar contagem ] │      [Copiar pedido] [Marcar como pedido]
 └──────────────────────┘
```

## Fica a critério de quem constrói

- Visual e layout, desde que botões grandes no celular e leitura fácil no computador.
- Estrutura das tabelas e funções no Supabase.
- Ordem dos produtos dentro de cada fornecedor (padrão: a ordem da planilha).
