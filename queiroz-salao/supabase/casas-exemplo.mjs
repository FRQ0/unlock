// Gera o SQL que cadastra a casa padrão da Queiroz Gestão (casa de exemplo) num plano,
// com o cardápio de exemplo e as cores da Queiroz.
// PIN: cada casa nasce com PINs sorteados na hora (nada fica escrito no código). Eles saem só na tela de quem roda
// o comando, e o sistema obriga cada pessoa a trocar o PIN de fábrica na primeira entrada.
//   node supabase/casas-exemplo.mjs qm     (ou qc, qp) → imprime o SQL (e os PINs sorteados, à parte)
import { readdirSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { randomInt } from "node:crypto";
const FACEIS = new Set(["0000","1111","2222","3333","4444","5555","6666","7777","8888","9999","1234","4321","1212","0123","2580","1122","1010","2020","0101"]);
const sortearPin = usados => { for (;;) { const p = String(randomInt(0, 10000)).padStart(4, "0"); if (!FACEIS.has(p) && !usados.has(p)) { usados.add(p); return p; } } };
const CASAS = new URL("../casas/", import.meta.url).pathname;
const lit = v => "'" + String(v).replace(/'/g, "''") + "'";
const caminhoLocal = (slug, u) => !u ? "" : /^(https?:\/\/|\/)/.test(u) ? u : `/_casas/${slug}/${u.replace(/^\.?\//, "")}`;

export async function sqlCasasExemplo(prefixo, pinsSorteados = []) {
  const partes = [];
  for (const slug of readdirSync(CASAS).sort()) {
    if (!existsSync(CASAS + slug + "/casa.js")) continue;
    const cfg = (await import(pathToFileURL(CASAS + slug + "/casa.js").href)).default;
    const menu = (await import(pathToFileURL(CASAS + slug + "/cardapio-dados.js").href)).default;
    const { loja, responsavel, imagensDe, pins, ...resto } = cfg;
    const config = { ...resto, logo: caminhoLocal(slug, cfg.logo), logoClaro: caminhoLocal(slug, cfg.logoClaro || cfg.logo), icone: caminhoLocal(slug, cfg.logo) };
    if (cfg.videoReels) config.videoReels = { video: caminhoLocal(slug, cfg.videoReels.video), poster: caminhoLocal(slug, cfg.videoReels.poster) };
    if (responsavel) config.responsavel = responsavel;
    const cardapio = Object.fromEntries(menu.map((p, i) => {
      const { id, conferir, ...x } = p;
      const item = { ...x, ordem: i + 1 };
      if (item.foto) item.foto = caminhoLocal(slug, item.foto);
      if (item.video) item.video = caminhoLocal(slug, item.video);
      if (!config.areas[item.area]) item.area = Object.keys(config.areas)[0];
      return [id, item];
    }));
    const usados = new Set(), pin = { dono: sortearPin(usados), garcom: sortearPin(usados), cozinha: sortearPin(usados) };
    pinsSorteados.push({ casa: slug, ...pin });
    partes.push(`-- ${cfg.nome}\nselect ${prefixo}_priv.nova_casa(${lit(slug)}, ${lit(JSON.stringify(config))}::jsonb, ${lit(JSON.stringify(cardapio))}::jsonb, ${lit(pin.dono)}, ${lit(pin.garcom)}, ${lit(pin.cozinha)});`);
  }
  return `-- GERADO por supabase/casas-exemplo.mjs: casas de exemplo no plano ${prefixo}_. Não guardar este arquivo (tem PINs).\nbegin;\n${partes.join("\n")}\ncommit;\n`;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pins = [];
  process.stdout.write(await sqlCasasExemplo(process.argv[2] || "qc", pins));
  // os PINs vão para a tela (stderr), não para o arquivo de SQL
  for (const p of pins) process.stderr.write(`${p.casa}: PIN de fábrica do dono ${p.dono}, garçom ${p.garcom}, cozinha ${p.cozinha} (cada um troca na primeira entrada)\n`);
}
