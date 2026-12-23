// Roda na publicação (npm run build): grava a versão em versao.json e nas páginas,
// para as telas abertas perceberem a versão nova e se atualizarem sozinhas (atualizar.js).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const v = (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_URL || String(Date.now())).slice(0, 64);
writeFileSync("versao.json", JSON.stringify({ v }) + "\n");
for (const f of readdirSync(".")) {
  if (!f.endsWith(".html")) continue;
  const html = readFileSync(f, "utf8");
  if (html.includes("__VERSAO__")) writeFileSync(f, html.replaceAll("__VERSAO__", v));
}
console.log("versão", v);
