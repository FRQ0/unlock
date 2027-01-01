// Monta o banco do programa único (tabelas e funções qs_*) a partir do banco do Sabor do Espeto (se_*),
// que é o modelo. Só cria coisas qs_* / qs_priv / qs-vitrine. Não toca na padaria nem nas tabelas
// se_* (Sabor), bg_* (Bar do Gato) e sh_* (Sushi) que estão em uso.
//   node supabase/montar-sql.mjs <pasta com os .sql do modelo>   → grava supabase/01-estrutura.sql
//   node supabase/montar-sql.mjs --precos                         → grava supabase/02-lojas-previa.sql
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const AQUI = fileURLToPath(new URL(".", import.meta.url));
const q = s => `'${String(s).replace(/'/g, "''")}'`;

if (process.argv[2] && process.argv[2] !== "--precos") {
  const pasta = process.argv[2];
  const ordem = ["sabor", "vitrine", "fiscal", "seguranca", "celular", "estoque", "copia-diaria"];
  let sql = ordem.map(n => `-- ===================== ${n}.sql (modelo: Sabor do Espeto) =====================\n` + readFileSync(join(pasta, `${n}.sql`), "utf8")).join("\n\n");
  // 1) os dados iniciais do Sabor não vêm: as lojas são criadas à parte (02-lojas-previa.sql ou na mudança de cada casa)
  sql = sql.replace(/-- loja do Sabor do Espeto e PINs iniciais[\s\S]*?on conflict \(loja, caminho\) do nothing;/, "-- (lojas e PINs iniciais: ver 02-lojas-previa.sql)");
  sql = sql.replace("update se_segredo set padrao = true where loja = 'saborespeto' and uid in ('dono','g1','c1') and t = 1;",
    "update se_segredo set padrao = true where uid in ('dono','g1','c1') and t = 1;");
  sql = sql.replace(/-- dados que já estavam no banco: tira o final do celular[\s\S]*?colecao in \('pedidos','chamados','contas','solicitacoes','fidmesa'\);/, "-- (banco novo: não há dados antigos para limpar)");
  // 2) a cópia diária vale para todas as casas
  // (troca com função: num texto de troca, "$$" viraria "$")
  sql = sql.replace("select cron.schedule('se-copia-diaria', '0 7 * * *', $$select se_priv.copiar('saborespeto')$$);",
    () => "select cron.schedule('se-copia-diaria', '0 7 * * *', $$select se_priv.copiar(loja) from public.se_loja$$);");
  sql = sql.replace("-- primeira cópia já agora\nselect se_priv.copiar('saborespeto');", () => "-- primeira cópia já agora\nselect se_priv.copiar(loja) from public.se_loja;");
  // 3) o nome novo: se_ → qs_ (tabelas, funções, esquema), se-vitrine → qs-vitrine
  sql = sql.replace(/\bse_/g, "qs_").replaceAll("se-vitrine", "qs-vitrine").replaceAll("se-copia-diaria", "qs-copia-diaria");
  sql = sql.replaceAll("Sabor do Espeto", "casa (programa único)").replace(/^(--.*)'saborespeto'/gm, "$1'<loja>'");
  if (/saborespeto/.test(sql)) throw new Error("sobrou 'saborespeto' no SQL: " + sql.match(/.*saborespeto.*/g).join("\n"));
  writeFileSync(join(AQUI, "01-estrutura.sql"), `-- GERADO por montar-sql.mjs a partir do banco do Sabor do Espeto. Não editar à mão.\n-- Só cria coisas qs_* / qs_priv / qs-vitrine. Nada da padaria nem das tabelas em uso das casas.\n\n${sql}`);
  console.log("01-estrutura.sql", sql.length, "letras");
} else {
  // lojas de PRÉVIA de cada casa (dados de teste) com os preços do cardápio e os prêmios do clube
  const { lerCasas } = await import(pathToFileURL(join(AQUI, "..", "montar.mjs")).href);
  const casas = await lerCasas();
  let out = "-- GERADO por montar-sql.mjs --precos. Lojas de PRÉVIA (dados de teste) de cada casa.\nbegin;\n";
  for (const c of casas) {
    const loja = `previa-${c.lojaReal}`;
    const menu = (await import(pathToFileURL(join(AQUI, "..", "casas", c.slug, "cardapio-dados.js")).href)).default;
    const area = p => (c.areas[p.area] ? p.area : Object.keys(c.areas)[0]);
    out += `\n-- ${c.nome}\ninsert into qs_loja (loja, mesas) values (${q(loja)}, ${c.mesas}) on conflict (loja) do update set mesas = excluded.mesas;\n`;
    out += `insert into qs_pimenta (loja) values (${q(loja)}) on conflict do nothing;\n`;
    // PINs de teste da prévia (o painel pede para trocar no primeiro uso)
    out += `insert into qs_segredo (loja, uid, pin_hash, papel, t, padrao) values\n` +
      [["dono", "1234", "dono"], ["g1", "1111", "garcom"], ["c1", "2222", "cozinha"]].map(([u, pin, papel]) =>
        `  (${q(loja)}, ${q(u)}, extensions.crypt(${q(pin)}, extensions.gen_salt('bf', 8)), ${q(papel)}, 1, true)`).join(",\n") +
      `\non conflict (loja, uid) do nothing;\n`;
    out += `insert into qs_no (loja, caminho, valor) values\n  (${q(loja)}, 'equipe/dono', '{"nome":"Dono","papel":"dono","t":1}'),\n  (${q(loja)}, 'equipe/g1', '{"nome":"Garçom","papel":"garcom","t":1}'),\n  (${q(loja)}, 'equipe/c1', '{"nome":"Cozinha","papel":"cozinha","t":1}')\non conflict (loja, caminho) do nothing;\n`;
    out += `delete from qs_preco where loja = ${q(loja)};\ninsert into qs_preco (loja, id, nome, preco, area) values\n` +
      menu.map(p => `  (${q(loja)}, ${q(p.id)}, ${q(p.nome)}, ${Number(p.preco).toFixed(2)}, ${q(area(p))})`).join(",\n") + ";\n";
    const premios = c.fidelidade?.premios || [];
    out += `delete from qs_premio where loja = ${q(loja)};\n` + (premios.length ? `insert into qs_premio (loja, id, pontos) values\n` +
      premios.map(p => `  (${q(loja)}, ${q(p.id)}, ${p.pontos})`).join(",\n") + ";\n" : "");
  }
  out += "commit;\n";
  writeFileSync(join(AQUI, "02-lojas-previa.sql"), out);
  console.log("02-lojas-previa.sql", casas.length, "casas");
}
