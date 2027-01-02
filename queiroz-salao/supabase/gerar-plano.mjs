// Gera o SQL de um plano (estrutura + extras [+ delivery]) com o prefixo do plano.
//   node supabase/gerar-plano.mjs          gera supabase/planos/{qm,qc,qp}.sql e os desfazer
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const D = new URL(".", import.meta.url).pathname;
export const PLANOS = { basico: "qm", completo: "qc", premium: "qp" };
const ler = f => readFileSync(D + f, "utf8");
export function sqlDoPlano(plano) {
  const p = PLANOS[plano];
  let base = ler("10-criar-no-supabase.sql")
    .replace(/\bqs_/g, `${p}_`).replace(/\bqs-/g, `${p}-`)
    .replace(/programa único/gi, `plano ${plano}`).replace("desfazer-qs.sql", `planos/desfazer-${p}.sql`);
  // a leitura pública é refeita nos extras (com o cardápio e a cara da casa)
  base = base.replace(/CREATE POLICY \w+_no_ler[^\n]*\n/, "");
  let sql = `-- GERADO por supabase/gerar-plano.mjs: plano ${plano} (prefixo ${p}_). Não editar aqui.\n` + base + "\n" + ler("20-extras-planos.sql").replaceAll("__P__", p);
  if (plano === "premium") sql += "\n" + ler("30-delivery.sql").replaceAll("__P__", p);
  sql += "\n" + ler("40-leitura.sql").replaceAll("__P__", p);
  return sql;
}
export function desfazerDoPlano(plano) {
  const p = PLANOS[plano];
  return ler("desfazer-qs.sql").replace(/\bqs_/g, `${p}_`).replace(/\bqs-/g, `${p}-`).replace(/'qs\\_%'/g, `'${p}\\_%'`)
    + `drop table if exists public.${p}_entrega cascade;\ndrop table if exists public.${p}_sinal cascade;\ndrop table if exists public.${p}_imp_chave cascade;\n`;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(D + "planos", { recursive: true });
  for (const plano of Object.keys(PLANOS)) {
    writeFileSync(D + `planos/${PLANOS[plano]}.sql`, sqlDoPlano(plano));
    writeFileSync(D + `planos/desfazer-${PLANOS[plano]}.sql`, desfazerDoPlano(plano));
  }
  console.log("ok");
}
