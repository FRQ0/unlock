// Roda na publicação (npm run build): grava a versão em sistema.js,
// para as telas abertas perceberem a versão nova e se atualizarem sozinhas (atualizar.js).
import { readFileSync, writeFileSync } from "node:fs";

const v = (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_URL || String(Date.now())).slice(0, 64);
const js = readFileSync("sistema.js", "utf8");
writeFileSync("sistema.js", js.replace('vigiarVersao("__VERSAO__")', `vigiarVersao(${JSON.stringify(v)})`));
writeFileSync("versao.json", JSON.stringify({ v }) + "\n");
console.log("versão", v);
