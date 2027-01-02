// Gera o SQL que cadastra as casas de exemplo (Sabor do Espeto, Sushi Höuze, Bar do Gato) num plano,
// com o cardápio, as cores e o logo de hoje. Só para a prévia: PINs de teste dono 1234, garçom 1111, cozinha 2222.
//   node supabase/casas-exemplo.mjs qm     (ou qc, qp) → imprime o SQL
import { readdirSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
const CASAS = new URL("../casas/", import.meta.url).pathname;
const lit = v => "'" + String(v).replace(/'/g, "''") + "'";
const caminhoLocal = (slug, u) => !u ? "" : /^https?:\/\//.test(u) ? u : `/_casas/${slug}/${u.replace(/^\.?\//, "")}`;

export async function sqlCasasExemplo(prefixo) {
  const partes = [];
  for (const slug of readdirSync(CASAS).sort()) {
    if (!existsSync(CASAS + slug + "/casa.js")) continue;
    const cfg = (await import(pathToFileURL(CASAS + slug + "/casa.js").href)).default;
    const menu = (await import(pathToFileURL(CASAS + slug + "/cardapio-dados.js").href)).default;
    const { loja, responsavel, imagensDe, pins, ...resto } = cfg;
    const config = { ...resto, logo: caminhoLocal(slug, cfg.logo), logoClaro: caminhoLocal(slug, cfg.logoClaro || cfg.logo), icone: caminhoLocal(slug, cfg.logo) };
    if (cfg.videoReels) config.videoReels = { video: caminhoLocal(slug, cfg.videoReels.video), poster: caminhoLocal(slug, cfg.videoReels.poster) };
    if (responsavel) config.responsavel = responsavel;
    if (slug === "sabor-do-espeto") config.frase = "Peça direto da mesa,<br><em>sai da brasa pra você.</em>";
    const cardapio = Object.fromEntries(menu.map((p, i) => {
      const { id, conferir, ...x } = p;
      const item = { ...x, ordem: i + 1 };
      if (item.foto) item.foto = caminhoLocal(slug, item.foto);
      if (item.video) item.video = caminhoLocal(slug, item.video);
      if (!config.areas[item.area]) item.area = Object.keys(config.areas)[0];
      return [id, item];
    }));
    partes.push(`-- ${cfg.nome}\nselect ${prefixo}_priv.nova_casa(${lit(slug)}, ${lit(JSON.stringify(config))}::jsonb, ${lit(JSON.stringify(cardapio))}::jsonb, '1234', '1111', '2222');`);
  }
  return `-- GERADO por supabase/casas-exemplo.mjs: casas de exemplo no plano ${prefixo}_ (prévia, PINs de teste).\nbegin;\n${partes.join("\n")}\ncommit;\n`;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(await sqlCasasExemplo(process.argv[2] || "qc"));
