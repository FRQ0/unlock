// Gera supabase/cardapio.sql a partir de cardapio-dados.js e dos prêmios em sistema.js.
// O servidor usa essa tabela para conferir o preço de cada pedido do cliente (o navegador não manda o preço).
// SEMPRE que mudar o cardápio ou os prêmios: node supabase/gerar-cardapio-sql.mjs e rodar cardapio.sql no Supabase.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const pasta = new URL("..", import.meta.url);
const MENU = (await import(new URL("cardapio-dados.js", pasta))).default;
const sis = readFileSync(fileURLToPath(new URL("sistema.js", pasta)), "utf8");
const loja = /loja:\s*"([^"]+)"/.exec(sis)[1];
const blocoPremios = /premios:\s*\[([\s\S]*?)\]/.exec(sis)[1];
const premios = [...blocoPremios.matchAll(/id:\s*"([^"]+)",\s*pontos:\s*(\d+)/g)].map(m => [m[1], +m[2]]);
const q = s => `'${String(s).replace(/'/g, "''")}'`;
const linhas = MENU.map(p => `(${q(loja)}, ${q(p.id)}, ${q(p.nome)}, ${Number(p.preco).toFixed(2)}, ${q(p.area || "porcoes")})`);
const sql = `-- GERADO por gerar-cardapio-sql.mjs (${new Date().toISOString().slice(0, 10)}). Não editar à mão.
begin;
delete from se_preco where loja = ${q(loja)};
insert into se_preco (loja, id, nome, preco, area) values
${linhas.join(",\n")};
delete from se_premio where loja = ${q(loja)};
insert into se_premio (loja, id, pontos) values
${premios.map(([id, p]) => `(${q(loja)}, ${q(id)}, ${p})`).join(",\n")};
commit;
`;
writeFileSync(fileURLToPath(new URL("supabase/cardapio.sql", pasta)), sql);
console.log(`${MENU.length} itens, ${premios.length} prêmios`);
