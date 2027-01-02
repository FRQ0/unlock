// =====================================================================
//  QUEIROZ GESTÃO · MONTADOR DOS PLANOS
//  Um programa só (pasta base/) vira três sites, um por plano, cada um com as suas tabelas no banco:
//    Mesa (qm_)      cardápio QR/NFC, chamar garçom, comanda no celular, cozinha, painel do dono, nota fiscal
//    Completo (qc_)  tudo do Mesa + estoque, clube de pontos e promoções
//    Premium (qp_)   tudo do Completo + delivery próprio
//  Cada site atende várias casas: /<casa>/ é a tela do cliente, /<casa>/garcom.html a do garçom, etc.
//  Nome, logo, cores, áreas e cardápio de cada casa ficam no banco (o dono muda pelo painel).
//  Consertou algo em base/? Vale para todas as casas dos três planos na próxima publicação.
//
//  QS_PLANO=mesa node montar.mjs      monta saida/ do plano (mesa, completo ou premium)
//  node montar.mjs --vercel           também regrava vercel.json (endereços e cabeçalhos, iguais nos três)
// =====================================================================
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const RAIZ = new URL(".", import.meta.url).pathname;
const BASE = join(RAIZ, "base"), CASAS = join(RAIZ, "casas");
const versao = (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_URL || String(Date.now())).slice(0, 64);

export const PLANOS = {
  mesa:     { nome: "Mesa",     prefixo: "qm", preco: 397, recursos: { notaFiscal: true, fidelidade: false, estoque: false, promocoes: false, delivery: false } },
  completo: { nome: "Completo", prefixo: "qc", preco: 497, recursos: { notaFiscal: true, fidelidade: true,  estoque: true,  promocoes: true,  delivery: false } },
  premium:  { nome: "Premium",  prefixo: "qp", preco: 697, recursos: { notaFiscal: true, fidelidade: true,  estoque: true,  promocoes: true,  delivery: true } },
};
const TEXTO = /\.(html|js|css|json|webmanifest|svg|txt)$/;
const arquivos = dir => readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? arquivos(p) : [p]; });

// troca o prefixo do programa (qs_) pelo do plano em tudo que fala com o banco
export const doPlano = (texto, p) => texto.replace(/\bqs_/g, `${p}_`).replace(/\bqs-vitrine\b/g, `${p}-vitrine`).replaceAll("__VERSAO__", versao);

export function montar(plano, saida = join(RAIZ, "saida")) {
  const P = PLANOS[plano];
  if (!P) throw new Error(`Plano desconhecido: ${plano} (use mesa, completo ou premium)`);
  rmSync(saida, { recursive: true, force: true });
  mkdirSync(saida, { recursive: true });
  cpSync(BASE, saida, { recursive: true });
  for (const f of arquivos(saida)) {
    if (!TEXTO.test(f) || f.includes("/vendor/")) continue;
    const antes = readFileSync(f, "utf8"), depois = doPlano(antes, P.prefixo);
    if (depois !== antes) writeFileSync(f, depois);
  }
  writeFileSync(join(saida, "plano.js"), `// Gerado pelo montar.mjs. Não editar aqui.\nexport default ${JSON.stringify({ plano, ...P }, null, 2)};\n`);
  writeFileSync(join(saida, "versao.json"), JSON.stringify({ v: versao }) + "\n");
  // fotos e logos das casas de exemplo (as de verdade sobem pelo painel do dono)
  if (existsSync(CASAS)) for (const slug of readdirSync(CASAS)) for (const pasta of ["fotos", "img"]) {
    const de = join(CASAS, slug, pasta); if (existsSync(de)) cpSync(de, join(saida, "_casas", slug, pasta), { recursive: true });
  }
  return P;
}

export function vercelJson() {
  const sb = "https://qpeczcshneodlxqfqtso.supabase.co";
  // fotos das casas de exemplo que ainda vêm do site atual delas (o Sushi Höuze)
  const extras = " https://sushi-houze-cardapio.vercel.app";
  const csp = `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: ${sb}${extras}; media-src 'self' blob: ${sb}${extras}; connect-src 'self' ${sb} wss://qpeczcshneodlxqfqtso.supabase.co; frame-src 'self' about: blob:; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`;
  const casa = ":casa([a-z0-9][a-z0-9-]{1,38}[a-z0-9])";
  return {
    $schema: "https://openapi.vercel.sh/vercel.json",
    // os testes rodam antes: se algum falhar, a publicação para e nada muda no ar
    buildCommand: "node testes/planos.mjs && node montar.mjs",
    outputDirectory: "saida",
    installCommand: "npm install --omit=dev",
    regions: ["gru1"],
    redirects: [
      { source: `/${casa}`, destination: "/:casa/", permanent: false },
      ...["garcom", "cozinha", "dono", "equipe"].map(t => ({ source: `/${casa}/${t}`, destination: `/:casa/${t}.html`, permanent: false })),
    ],
    rewrites: [
      { source: `/${casa}/api/:fn`, destination: "/api/:fn" },
      { source: `/${casa}/`, destination: "/index.html" },
      { source: `/${casa}/delivery`, destination: "/delivery.html" },
      { source: `/${casa}/:arq*`, destination: "/:arq*" },
    ],
    headers: [
      { source: "/(.*)", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        { key: "Permissions-Policy", value: "camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=(), payment=(), usb=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Robots-Tag", value: "noindex" },
      ] },
      { source: "/_casas/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/fontes/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/(.*)\\.(js|html|css|json|txt)", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      { source: "/api/(.*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ],
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = process.argv.find(a => a.startsWith("--plano="))?.slice(8);
  const plano = arg || process.env.QS_PLANO || "completo";
  const P = montar(plano);
  console.log(`Plano ${P.nome} (tabelas ${P.prefixo}_) montado em saida/`);
  if (process.argv.includes("--vercel")) {
    writeFileSync(join(RAIZ, "vercel.json"), JSON.stringify(vercelJson(), null, 2) + "\n");
    console.log("vercel.json regravado");
  }
}
