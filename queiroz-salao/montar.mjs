// =====================================================================
//  QUEIROZ GESTÃO · MONTADOR DAS CASAS
//  Um programa só (pasta base/) + o cadastro de cada casa (pasta casas/<casa>/).
//  Na publicação (npm run build) monta saida/<casa>/ para cada casa:
//    1. copia o programa (base/);
//    2. põe por cima os arquivos da casa (logo, fotos, cardápio, impressoras);
//    3. troca as marcas do modelo pelo nome, pelo logo e pelas cores da casa;
//    4. grava o cadastro (casa.js) e a versão (para as telas se atualizarem sozinhas).
//  Consertou algo em base/? Vale para todas as casas na próxima publicação.
//
//  Segurança da mudança: enquanto uma casa não estiver na lista QS_CASAS_NO_AR (variável de ambiente
//  da Vercel, ex.: "bar-do-gato,sushi-houze"), ela usa uma loja de PRÉVIA no banco ("previa-<loja>"),
//  separada dos pedidos e clientes de verdade.
//
//  node montar.mjs            monta saida/
//  node montar.mjs --vercel   também regrava vercel.json (cabeçalhos e endereços de cada casa)
// =====================================================================
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const RAIZ = new URL(".", import.meta.url).pathname;
const BASE = join(RAIZ, "base"), CASAS = join(RAIZ, "casas"), SAIDA = join(RAIZ, "saida");
const NO_AR = new Set((process.env.QS_CASAS_NO_AR || "").split(",").map(s => s.trim()).filter(Boolean));
const versao = (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_URL || String(Date.now())).slice(0, 64);

// cores do modelo (as do Sabor do Espeto, de onde o programa veio) → chave do cadastro
const PALETA_MODELO = {
  fundo: "#16110D", fundo2: "#201812", fundo3: "#2A2018", fundo4: "#33271D",
  acento: "#CC9338", acento2: "#EBCD94", tinta: "#F7EFE2", apagado: "#B9A993",
  sombra: "#0C0907", erro: "#FF5470", fogo: "#C9500F", fogoEscuro: "#A8400B", brasa: "#66330A",
  tintaSuave: "#D6C8B2", bege: "#C9B9A0", fundoQuente: "#241B14", acentoEscuro: "#A8752A",
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const TEXTO = /\.(html|js|css|json|webmanifest|svg)$/;

export function trocarCores(texto, cores = {}) {
  let t = texto;
  for (const [k, de] of Object.entries(PALETA_MODELO)) {
    const para = cores[k];
    if (!para || para.toUpperCase() === de.toUpperCase()) continue;
    t = t.replace(new RegExp(de + "(?![0-9A-Fa-f])", "gi"), para);
    const [r, g, b] = rgb(de), [R, G, B] = rgb(para);
    t = t.replace(new RegExp(`rgba\\(\\s*${r}\\s*,\\s*${g}\\s*,\\s*${b}\\s*,`, "g"), `rgba(${R},${G},${B},`);
    t = t.replace(new RegExp(`rgb\\(\\s*${r}\\s*,\\s*${g}\\s*,\\s*${b}\\s*\\)`, "g"), `rgb(${R},${G},${B})`);
  }
  return t;
}

export function trocarMarcas(texto, cfg) {
  return texto
    .replaceAll("__NOME_MAIUSC__", cfg.nome.toUpperCase())
    .replaceAll("__NOME__", cfg.nome)
    .replaceAll("__SUBTITULO__", cfg.subtitulo || "")
    .replaceAll("__CIDADE__", cfg.cidade || "")
    .replaceAll("__RESPONSAVEL__", cfg.responsavel || "")
    .replaceAll("__LOGO_CLARO__", cfg.logoClaro || cfg.logo)
    .replaceAll("__LOGO__", cfg.logo)
    .replaceAll("__LOJA__", cfg.loja)
    .replaceAll("__VERSAO__", versao);
}

const arquivos = dir => readdirSync(dir).flatMap(f => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? arquivos(p) : [p];
});

export async function lerCasas() {
  const lista = [];
  for (const slug of readdirSync(CASAS).sort()) {
    const arq = join(CASAS, slug, "casa.js");
    if (!existsSync(arq)) continue;
    const cfg = structuredClone((await import(pathToFileURL(arq).href + `?t=${Date.now()}`)).default);
    cfg.slug = slug;
    cfg.lojaReal = cfg.loja;
    cfg.noAr = NO_AR.has(slug);
    if (!cfg.noAr) cfg.loja = `previa-${cfg.loja}`;   // loja de prévia: nunca mexe nos dados de verdade
    lista.push(cfg);
  }
  return lista;
}

async function montar() {
  const casas = await lerCasas();
  rmSync(SAIDA, { recursive: true, force: true });
  mkdirSync(SAIDA, { recursive: true });
  for (const cfg of casas) {
    const dest = join(SAIDA, cfg.slug);
    cpSync(BASE, dest, { recursive: true });
    cpSync(join(CASAS, cfg.slug), dest, { recursive: true, filter: s => !/casa\.js$/.test(s) && !/\.bat$/.test(s) });
    for (const f of arquivos(dest)) {
      if (!TEXTO.test(f)) continue;
      const antes = readFileSync(f, "utf8");
      const depois = trocarMarcas(trocarCores(antes, cfg.cores), cfg);
      if (depois !== antes) writeFileSync(f, depois);
    }
    const { cores, responsavel, imagensDe, lojaReal, noAr, ...publico } = cfg;
    writeFileSync(join(dest, "casa.js"),
      `// Gerado pelo montar.mjs a partir de casas/${cfg.slug}/casa.js. Não editar aqui.\nexport default ${JSON.stringify({ ...publico, cores }, null, 2)};\n`);
    writeFileSync(join(dest, "versao.json"), JSON.stringify({ v: versao }) + "\n");
    console.log(`${cfg.slug}: loja ${cfg.loja}${cfg.noAr ? " (no ar)" : " (prévia)"}`);
  }
  // página de entrada da prévia: um link para cada tela de cada casa
  const linhas = casas.map(c => `<section><h2>${c.nome}</h2><p>${c.noAr ? "No ar" : "Prévia (dados de teste)"}</p>
    <a href="${c.slug}/?mesa=1">Mesa 1 (cliente)</a><a href="${c.slug}/garcom.html">Garçom</a><a href="${c.slug}/cozinha.html">Cozinha</a><a href="${c.slug}/dono.html">Dono</a></section>`).join("\n");
  writeFileSync(join(SAIDA, "index.html"), `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Queiroz Gestão · casas</title>
<style>body{font-family:system-ui,sans-serif;background:#0E1116;color:#F4EFE6;margin:0;padding:24px;max-width:640px;margin:auto}h1{color:#FF6A3D}
section{background:#1A1E25;border-radius:16px;padding:16px;margin:12px 0}h2{margin:0 0 4px}p{margin:0 0 10px;color:#aab}a{display:inline-block;margin:4px 8px 4px 0;padding:10px 14px;border-radius:10px;background:#FF6A3D;color:#0E1116;text-decoration:none;font-weight:700}</style>
<h1>Queiroz Gestão</h1><p>Um programa só, com a cara de cada casa.</p>
${linhas}</html>\n`);
  return casas;
}

function vercelJson(casas) {
  const lista = casas.map(c => c.slug).join("|");
  const comExtras = casas.filter(c => c.imagensDe?.length);
  const sb = "https://qpeczcshneodlxqfqtso.supabase.co";
  const csp = extras => `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: ${sb}${extras}; media-src 'self' blob: ${sb}${extras}; connect-src 'self' ${sb} wss://qpeczcshneodlxqfqtso.supabase.co; frame-src 'self' about: blob:; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`;
  const seg = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "Permissions-Policy", value: "camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  return {
    $schema: "https://openapi.vercel.sh/vercel.json",
    // os testes rodam antes: se algum falhar, a publicação para e nada muda no ar
    buildCommand: "node testes/casas.mjs && node montar.mjs",
    outputDirectory: "saida",
    installCommand: "npm install --omit=dev",
    regions: ["gru1"],
    rewrites: [
      // o celular pede /<casa>/api/avisar: é a mesma função para todas as casas
      { source: `/:casa(${lista})/api/:fn`, destination: "/api/:fn" },
    ],
    redirects: casas.flatMap(c => ["garcom", "cozinha", "dono", "equipe"].map(t => ({ source: `/${c.slug}/${t}`, destination: `/${c.slug}/${t}.html`, permanent: false }))),
    headers: [
      { source: "/(.*)", headers: seg },
      // uma regra de segurança do navegador (CSP) por página: a casa que mostra imagens de outro site tem a sua
      { source: comExtras.length ? `/((?!${comExtras.map(c => c.slug + "/").join("|")}).*)` : "/(.*)", headers: [{ key: "Content-Security-Policy", value: csp("") }] },
      ...comExtras.map(c => ({
        source: `/${c.slug}/(.*)`, headers: [{ key: "Content-Security-Policy", value: csp(" " + c.imagensDe.join(" ")) }],
      })),
      { source: "/:casa/(fotos|img)/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/:casa/fontes/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/:casa/vendor/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
      { source: "/(.*)\\.(js|html|css|json)", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      { source: "/api/(.*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ],
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const casas = await montar();
  if (process.argv.includes("--vercel")) {
    writeFileSync(join(RAIZ, "vercel.json"), JSON.stringify(vercelJson(casas), null, 2) + "\n");
    console.log("vercel.json regravado");
  }
}
