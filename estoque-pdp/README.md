# Estoque Pão Doce Pão

Site: **https://estoque-pdp.vercel.app**. Abre no celular e no computador, sem senha.

## Como usar

1. **Contar:** abre no dia de hoje com os fornecedores do dia. Toque no fornecedor e use − e + (ou digite).
   Produto em branco = não contado. No fim, toque em **Enviar contagem**.
   Sem internet, a contagem fica guardada no celular e é enviada sozinha quando a conexão volta.
2. **Pedidos:** aparece cada contagem que ainda não virou pedido, com Tem, Ideal e Pedir (sugestão já preenchida).
   Ajuste o Pedir, toque em **Copiar pedido** e cole no WhatsApp do fornecedor. Depois, **Marcar como pedido**.
3. **Produtos:** mude nome, unidade (un/cx) e estoque ideal; adicione ou remova produtos; mude os dias de cada fornecedor.

**Sugestão de pedido** = ideal − quanto tem. Sem ideal preenchido, o sistema usa a média de (tinha + pediu) das
últimas 4 vezes ("média" aparece embaixo do número). Na primeira semana não há sugestão: o tio preenche.

Dica: no celular, use "Adicionar à tela inicial" para abrir como um aplicativo.

## Para quem mexe no código

- Arquivos do site: `index.html`, `css/`, `js/`, `img/`. Sem build.
- Banco: projeto Supabase `dbsxytxwakxfcespitll`, tabelas `estoque_*`. Estrutura em `db/schema.sql`;
  produtos iniciais em `db/produtos.json` (gera `db/seed.sql` com `python3 db/gerar_seed.py`).
  Aplicar SQL: `./db/aplicar.sh arquivo.sql`.
- Testes: `npm test` (regras) e `node test/tela.spec.mjs <url>` / `node test/offline.spec.mjs <url>`
  (navegador; criam contagens marcadas como teste — limpe com `./db/aplicar.sh db/limpar-testes.sql`, que apaga só essas).
- Publicar: `python3 publicar.py`.
