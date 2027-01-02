// Promoções do painel do dono: cada promoção tem título, frase curta, texto do WhatsApp e uma imagem.
// A imagem é uma ilustração feita aqui mesmo (sem custo) ou uma foto que o dono sobe.
// A lista fica em vitrine/promos: { lista: [ { id, titulo, chamada, texto, arte, foto } ] }.
// Sem nada gravado, aparecem as promoções prontas abaixo (o dono edita, apaga ou cria novas no "+").
import { CONFIG, CORES_CASA, aoTrocarCasa, db } from "./sistema.js";
const rgbaDe = (h, a) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return `rgba(${r},${g},${b},${a})`; };

export const ARTES = {
  combo: "Lanche e bebida",
  happy: "Happy hour",
  porcao: "Porção",
  novidade: "Novidade",
  aniversario: "Aniversário",
  sextou: "Sextou",
};
// nomes antigos de arte (promoções salvas antes) continuam funcionando
const ARTE_ANTIGA = { brasa: "combo", dupla: "combo" };

// Promoções prontas: servem para qualquer casa (lanchonete, bar, restaurante, pizzaria). O dono edita à vontade.
export const PRONTAS = [
  { id: "combo", arte: "combo", titulo: "Combo do dia", chamada: "Lanche + bebida com preço especial",
    texto: "🍔 COMBO DO DIA!\n\nHoje o lanche com bebida sai com preço especial.\n\nMostre esta mensagem na hora de pedir. É só hoje! ⏰" },
  { id: "happy", arte: "happy", titulo: "Happy hour", chamada: "Bebidas com desconto das 18h às 20h",
    texto: "🍹 HAPPY HOUR!\n\nDas 18h às 20h, as bebidas saem com desconto.\n\nChama a turma e vem! 🥂" },
  { id: "porcao", arte: "porcao", titulo: "Porção pra galera", chamada: "Na porção inteira, ganhe um refrigerante",
    texto: "🍟 PORÇÃO PRA GALERA!\n\nPediu a porção inteira, o refrigerante é por nossa conta.\n\nVálido para consumo na casa. Te esperamos! 😉" },
  { id: "novidade", arte: "novidade", titulo: "Novidade no cardápio", chamada: "Vem provar antes de todo mundo",
    texto: "✨ CHEGOU NOVIDADE NO CARDÁPIO!\n\nAcabou de entrar e já virou o queridinho da casa.\n\nVem provar antes de todo mundo!" },
  { id: "aniversario", arte: "aniversario", titulo: "Aniversariante do mês", chamada: "Ganhe uma sobremesa de presente",
    texto: "🎂 FAZ ANIVERSÁRIO ESTE MÊS?\n\nVenha comemorar com a gente e ganhe uma sobremesa de presente. 🎁\n\nÉ só mostrar um documento na hora de pedir." },
  { id: "sextou", arte: "sextou", titulo: "Sextou", chamada: "Bebida gelada e comida boa até tarde",
    texto: "🎶 SEXTOU NO " + CONFIG.nome.toUpperCase() + "!\n\nBebida gelada e comida boa até tarde. 🍻\n\nReserve sua mesa pelo WhatsApp!" },
];

// ---------------- ilustrações (SVG feito por código) ----------------
// cores da casa (as que o dono escolheu no painel)
// (o dono trocou as cores: as próximas imagens já saem com as novas)
const COR = {};
const lerCores = () => Object.assign(COR, { fundo: CORES_CASA.fundo, ouro: CORES_CASA.acento, creme: CORES_CASA.acento2, tinta: CORES_CASA.tinta });
lerCores(); aoTrocarCasa.add(lerCores);
const n = v => Math.round(v * 10) / 10;

// pontinhos de luz no fundo, na cor de destaque da casa
function luzes(seed = 1) {
  let s = seed * 9301, out = "";
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 30; i++) {
    const x = n(r() * 1080), y = n(100 + r() * 600), raio = n(2 + r() * 5), o = n(.18 + r() * .45);
    out += `<circle cx="${x}" cy="${y}" r="${raio}" fill="${r() > .5 ? COR.ouro : COR.creme}" opacity="${o}"/>`;
  }
  return out;
}
const mesa = (y = 690) => `<rect x="60" y="${y}" width="960" height="18" rx="9" fill="#000" opacity=".28"/>`;
// um lanche (pão, alface, queijo, carne, pão)
function lanche(cx, cy, esc = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${esc})" filter="url(#sombra)">
    <path d="M-170 40 h340 q10 0 8 12 q-10 48 -60 48 h-236 q-50 0 -60 -48 q-2 -12 8 -12 Z" fill="#D9933F"/>
    <rect x="-182" y="-10" width="364" height="52" rx="26" fill="#5C2C16"/>
    <path d="M-176 -6 l40 34 l30 -30 l34 34 l32 -32 l34 34 l32 -32 l34 34 l30 -30 l40 30 v-24 h-360 Z" fill="#F2C94C"/>
    <path d="M-186 -16 q30 26 60 0 q30 26 60 0 q30 26 62 0 q30 26 62 0 q30 26 60 0 q30 26 62 0 v-12 h-366 Z" fill="#5FA83A"/>
    <path d="M-176 -24 q0 -150 176 -150 q176 0 176 150 Z" fill="#E3A24A"/>
    <path d="M-120 -90 q60 -60 150 -50" stroke="#F6D08A" stroke-width="14" fill="none" stroke-linecap="round" opacity=".6"/>
    ${[[-80, -110], [-20, -140], [50, -120], [110, -90], [10, -80], [-60, -70]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="5" fill="#FFF3D6" opacity=".9"/>`).join("")}</g>`;
}
// um copo com bebida, gelo e canudo
function copo(x, y, ang, esc = 1, bebida = "#F2A03D") {
  return `<g transform="translate(${x} ${y}) rotate(${ang}) scale(${esc})" filter="url(#sombra)">
    <path d="M40 -190 l40 -60" stroke="${COR.creme}" stroke-width="14" stroke-linecap="round"/>
    <path d="M-90 -170 h180 l-22 300 q-2 20 -22 20 h-92 q-20 0 -22 -20 Z" fill="#FFFFFF" opacity=".18"/>
    <path d="M-82 -110 h164 l-17 236 q-2 18 -20 18 h-90 q-18 0 -20 -18 Z" fill="${bebida}"/>
    <rect x="-50" y="-100" width="44" height="40" rx="8" fill="#fff" opacity=".55" transform="rotate(-12 -28 -80)"/>
    <rect x="6" y="-80" width="42" height="38" rx="8" fill="#fff" opacity=".45" transform="rotate(14 27 -61)"/>
    <rect x="-64" y="-100" width="14" height="190" rx="7" fill="#fff" opacity=".25"/></g>`;
}
function brilho(x, y, r, cor = COR.creme) {
  return `<path d="M${x} ${y - r} C${x + r * .18} ${y - r * .18} ${x + r * .18} ${y - r * .18} ${x + r} ${y} C${x + r * .18} ${y + r * .18} ${x + r * .18} ${y + r * .18} ${x} ${y + r} C${x - r * .18} ${y + r * .18} ${x - r * .18} ${y + r * .18} ${x - r} ${y} C${x - r * .18} ${y - r * .18} ${x - r * .18} ${y - r * .18} ${x} ${y - r} Z" fill="${cor}"/>`;
}
function confete(seed = 3) {
  let s = seed * 7919, out = "";
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280, cores = [COR.ouro, COR.creme, "#E8742A", "#D2412E", "#4F8F3B", "#F7EFE2"];
  for (let i = 0; i < 46; i++) out += `<rect x="${n(r() * 1080)}" y="${n(80 + r() * 600)}" width="${n(10 + r() * 14)}" height="${n(6 + r() * 8)}" rx="3" fill="${cores[i % 6]}" transform="rotate(${n(r() * 180)} ${n(r() * 1080)} ${n(r() * 700)})" opacity=".9"/>`;
  return out;
}

function desenho(arte) {
  switch (ARTE_ANTIGA[arte] || arte) {
    case "happy": return mesa() + copo(400, 470, -10, 1.05, "#F2A03D") + copo(680, 470, 10, 1.05, "#D2412E") +
      brilho(540, 200, 44) + brilho(230, 210, 24, COR.ouro) + brilho(860, 190, 28, COR.ouro);
    case "porcao": {
      let palitos = "";
      for (let i = 0; i < 26; i++) {
        const x = 330 + (i * 37) % 420, a = -26 + (i * 13) % 52, h = 170 + (i * 29) % 90, c = i % 3 ? "#F3D277" : "#E9B550";
        palitos += `<rect x="${x}" y="${470 - h}" width="34" height="${h + 40}" rx="12" fill="${c}" transform="rotate(${a} ${x + 17} 500)"/>`;
      }
      return mesa(720) + palitos +
        `<path d="M250 470 h580 l-60 230 q-6 26 -34 26 h-392 q-28 0 -34 -26 Z" fill="${COR.ouro}"/><path d="M250 470 h580 l-10 38 h-560 Z" fill="#000" opacity=".18"/>` +
        brilho(860, 190, 34) + brilho(220, 260, 24);
    }
    case "novidade": return mesa() +
      `<circle cx="540" cy="440" r="280" fill="url(#gHalo)"/>` + lanche(540, 520, 1.25) +
      brilho(250, 220, 52) + brilho(850, 250, 70) + brilho(800, 600, 30, COR.ouro) + brilho(290, 590, 26, COR.ouro) + brilho(560, 150, 30);
    case "aniversario": return confete(4) +
      `<rect x="300" y="480" width="480" height="200" rx="26" fill="${COR.ouro}"/><rect x="300" y="480" width="480" height="56" rx="26" fill="${COR.creme}"/>` +
      `<path d="M300 520 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 v-30 h-480 Z" fill="${COR.creme}"/>` +
      `<rect x="360" y="340" width="360" height="160" rx="22" fill="${COR.ouro}" opacity=".85"/><rect x="360" y="340" width="360" height="44" rx="22" fill="#F7EFE2"/>` +
      `<path d="M360 372 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 v-20 h-360 Z" fill="#F7EFE2"/>` +
      [430, 500, 580, 650].map((x, i) => `<rect x="${x - 9}" y="${250 - (i % 2) * 14}" width="18" height="${96 + (i % 2) * 14}" rx="6" fill="${i % 2 ? COR.creme : "#D2412E"}"/><path d="M${x} ${222 - (i % 2) * 14} q14 18 0 30 q-14 -12 0 -30 Z" fill="#FFC14D"/>`).join("") +
      `<rect x="250" y="680" width="580" height="22" rx="11" fill="#000" opacity=".3"/>` + brilho(210, 330, 34) + brilho(880, 300, 44);
    case "sextou": return confete(7) + mesa() + copo(330, 480, -14, .95, "#F2A03D") + lanche(640, 560, .9) +
      brilho(540, 170, 46) + brilho(230, 170, 22, COR.ouro) + brilho(880, 200, 26, COR.ouro);
    default: return mesa() + lanche(470, 560, 1.05) + copo(790, 480, 8, .9, "#D2412E") +
      brilho(200, 220, 34) + brilho(880, 180, 44, COR.ouro) + brilho(560, 170, 26);
  }
}

// só a ilustração (sem textos de título): os textos entram no canvas com as fontes do sistema
export function arteSVG(arte) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
  <defs>
    <radialGradient id="gFundo" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="${COR.ouro}" stop-opacity=".32"/><stop offset=".6" stop-color="${COR.ouro}" stop-opacity=".08"/><stop offset="1" stop-color="${COR.fundo}" stop-opacity="0"/></radialGradient>
    <radialGradient id="gHalo"><stop offset="0" stop-color="${COR.ouro}" stop-opacity=".45"/><stop offset="1" stop-color="${COR.ouro}" stop-opacity="0"/></radialGradient>
    <filter id="sombra" x="-20%" y="-50%" width="140%" height="200%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".45"/></filter>
  </defs>
  <rect width="1080" height="1080" fill="${COR.fundo}"/>
  <rect width="1080" height="1080" fill="url(#gFundo)"/>
  ${luzes(arte.length)}
  ${desenho(arte)}
</svg>`;
}
export const arteURL = arte => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(arteSVG(arte));

// ---------------- imagem final (1080 x 1080) ----------------
const carregar = (src, cors) => new Promise((ok, falha) => {
  const i = new Image(); if (cors) i.crossOrigin = "anonymous";
  i.onload = () => ok(i); i.onerror = falha; i.src = src;
});
function quebrar(ctx, texto, larg) {
  const linhas = []; let atual = "";
  for (const p of String(texto).split(/\s+/)) {
    const t = atual ? atual + " " + p : p;
    if (ctx.measureText(t).width > larg && atual) { linhas.push(atual); atual = p; } else atual = t;
  }
  if (atual) linhas.push(atual);
  return linhas;
}
function retRedondo(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

export async function desenharPromo(p, tamanho = 1080) {
  const c = document.createElement("canvas"); c.width = c.height = 1080;
  const ctx = c.getContext("2d");
  await Promise.all([document.fonts?.load('800 90px "Bricolage Grotesque"'), document.fonts?.load('700 40px "Figtree"')]).catch(() => {});
  // fundo: foto do dono ou ilustração
  let foto = null;
  if (p.foto) foto = await carregar(p.foto, true).catch(() => null);
  if (foto) {
    const s = Math.max(1080 / foto.width, 1080 / foto.height), w = foto.width * s, h = foto.height * s;
    ctx.drawImage(foto, (1080 - w) / 2, (1080 - h) / 2.4, w, h);
  } else {
    const arte = await carregar(arteURL(p.arte || "combo")).catch(() => null);
    ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, 1080, 1080);
    if (arte) ctx.drawImage(arte, 0, 0, 1080, 1080);
  }
  // escurece em baixo para o texto aparecer
  const g = ctx.createLinearGradient(0, 520, 0, 1080);
  g.addColorStop(0, rgbaDe(COR.fundo, 0)); g.addColorStop(.45, rgbaDe(COR.fundo, .86)); g.addColorStop(1, rgbaDe(COR.fundo, .98));
  ctx.fillStyle = g; ctx.fillRect(0, 520, 1080, 560);
  const gt = ctx.createLinearGradient(0, 0, 0, 200);
  gt.addColorStop(0, rgbaDe(COR.fundo, .75)); gt.addColorStop(1, rgbaDe(COR.fundo, 0));
  ctx.fillStyle = gt; ctx.fillRect(0, 0, 1080, 200);
  // logo e cidade no topo
  const logo = await carregar(CONFIG.logoClaro || CONFIG.logo).catch(() => null);
  if (logo) ctx.drawImage(logo, 56, 46, 210, 210 * 1721 / 3366);
  ctx.font = '700 30px "Figtree", system-ui, sans-serif'; ctx.textAlign = "right"; ctx.fillStyle = COR.creme;
  ctx.fillText(CONFIG.cidade, 1024, 98);
  // selo
  ctx.textAlign = "left";
  ctx.font = '800 28px "Figtree", system-ui, sans-serif';
  const selo = "PROMOÇÃO", sw = ctx.measureText(selo).width + 56;
  ctx.fillStyle = COR.ouro; retRedondo(ctx, 64, 712, sw, 58, 29); ctx.fill();
  ctx.fillStyle = COR.fundo; ctx.fillText(selo, 92, 752);
  // título
  ctx.fillStyle = COR.tinta;
  let tam = 96, linhas;
  do { ctx.font = `800 ${tam}px "Bricolage Grotesque", system-ui, sans-serif`; linhas = quebrar(ctx, (p.titulo || "Promoção").toUpperCase(), 952); tam -= 6; } while (linhas.length > 2 && tam > 54);
  linhas = linhas.slice(0, 2);
  const alt = tam + 6, base = 840 + (linhas.length - 1) * 0;
  linhas.forEach((l, i) => ctx.fillText(l, 64, base + i * alt * .98));
  // frase curta
  if (p.chamada) {
    ctx.font = '700 38px "Figtree", system-ui, sans-serif'; ctx.fillStyle = COR.creme;
    ctx.fillText(quebrar(ctx, p.chamada, 952)[0], 64, base + linhas.length * alt * .98 + 22);
  }
  // fio dourado em baixo
  ctx.fillStyle = COR.ouro; ctx.fillRect(64, 1040, 120, 8);
  if (tamanho === 1080) return c;
  const m = document.createElement("canvas"); m.width = m.height = tamanho;
  m.getContext("2d").drawImage(c, 0, 0, tamanho, tamanho);
  return m;
}
export const paraBlob = (canvas, tipo = "image/png", q) => new Promise(ok => canvas.toBlob(ok, tipo, q));

// reduz a foto antes de enviar (fica leve e rápida no WhatsApp)
export async function encolherFoto(arquivo, max = 1600) {
  const url = URL.createObjectURL(arquivo);
  try {
    const i = await carregar(url);
    const s = Math.min(1, max / Math.max(i.width, i.height));
    const c = document.createElement("canvas"); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
    c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
    const b = await paraBlob(c, "image/jpeg", .86);
    return new File([b], "promo.jpg", { type: "image/jpeg" });
  } finally { URL.revokeObjectURL(url); }
}

// ---------------- lista gravada ----------------
const CHAVE_LOCAL = `se-promos:${CONFIG.loja}`;
export function ouvirPromos(aoMudar) {
  if (!db.sb) {
    let v = null; try { v = JSON.parse(localStorage.getItem(CHAVE_LOCAL)); } catch {}
    aoMudar(v?.lista || PRONTAS.map(p => ({ ...p })));
    return () => {};
  }
  return db.on("vitrine/promos", v => aoMudar(Array.isArray(v?.lista) ? v.lista : PRONTAS.map(p => ({ ...p }))));
}
export async function gravarPromos(lista, pin) {
  const valor = { lista: lista.map(({ id, titulo, chamada, texto, arte, foto }) => ({ id, titulo, chamada: chamada || "", texto, arte: arte || "combo", ...(foto ? { foto } : {}) })) };
  if (!db.sb) { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(valor)); return; }
  if (!pin) throw new Error("Confirme o PIN primeiro");
  const { error } = await db.sb.rpc("qs_midia_gravar", { p_loja: CONFIG.loja, p_pin: pin, p_chave: "promos", p_valor: valor });
  if (error) throw new Error(/PIN/.test(error.message) ? "PIN do dono errado" : error.message);
}
