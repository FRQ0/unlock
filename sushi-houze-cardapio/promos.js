// Promoções do painel do dono (Queiroz Gestão): cada promoção tem título, frase curta,
// texto do WhatsApp e uma imagem pronta para postar (ilustração feita aqui ou foto de vocês).
// A lista fica no banco da Queiroz Gestão (tabela est_promos), gravada com a sessão do estoque.
// Sem nada gravado, aparecem as promoções prontas abaixo.
import { CONFIG } from "./sistema.js";

export const ARTES = {
  combo: "Combo na tábua",
  temaki: "Temaki",
  hot: "Hot roll",
  novidade: "Novidade",
  aniversario: "Aniversário",
  drinks: "Drinks",
};

export const PRONTAS = [
  { id: "terca", arte: "hot", titulo: "Terça do hot roll", chamada: "Pediu um combo, o hot sai pela metade",
    texto: "🔥 SÓ HOJE, NA TERÇA!\n\nPediu um combo, o hot roll tradicional sai pela METADE do preço. 🍣\n\nMostre esta mensagem ao garçom. Corre que é só hoje! ⏰" },
  { id: "temaki", arte: "temaki", titulo: "Temaki em dobro", chamada: "O segundo temaki sai pela metade",
    texto: "🍙 TEMAKI EM DOBRO!\n\nNesta quarta, pediu um temaki, o segundo sai pela metade.\n\nVálido para consumo no salão. Te esperamos! 😉" },
  { id: "novidade", arte: "novidade", titulo: "Novidade no cardápio", chamada: "Vem provar antes de todo mundo",
    texto: "✨ CHEGOU NOVIDADE NO CARDÁPIO!\n\nO novo combo acabou de entrar e já virou o queridinho da casa. 🍣\n\nVem provar antes de todo mundo!" },
  { id: "aniversario", arte: "aniversario", titulo: "Aniversariante do mês", chamada: "Ganhe uma sobremesa de presente",
    texto: "🎂 FAZ ANIVERSÁRIO ESTE MÊS?\n\nVenha comemorar com a gente e ganhe uma sobremesa de presente. 🎁\n\nÉ só mostrar um documento ao garçom." },
  { id: "sextou", arte: "drinks", titulo: "Sextou no Höuze", chamada: "Combo especial e drinks até 23h30",
    texto: "🎶 SEXTOU NO HÖUZE!\n\nCombo especial e drinks gelados até as 23h30. 🍸\n\nReserve sua mesa pelo WhatsApp!" },
  { id: "combo", arte: "combo", titulo: "Combo pra dividir", chamada: "Chama a turma e vem pro Höuze",
    texto: "🍣 COMBO PRA DIVIDIR!\n\nJunta a galera: combo caprichado com hot, uramaki, niguiri e sashimi.\n\nTe esperamos no Höuze! 🥢" },
];

// ---------------- ilustrações (SVG feito por código, nas cores da casa) ----------------
const COR = { fundo: "#08060E", verde: "#00BF00", laranja: "#F2A65A", creme: "#F4F1EA", arroz: "#FBF7EE", nori: "#1B2A1E", salmao: "#FF8A5B", salmao2: "#F7B08A" };
const n = v => Math.round(v * 10) / 10;

function estrelas(seed = 1) {
  let s = seed * 9301, out = "";
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 40; i++) {
    const x = n(r() * 1080), y = n(60 + r() * 640), raio = n(1.2 + r() * 3.6), o = n(.2 + r() * .55);
    out += `<circle cx="${x}" cy="${y}" r="${raio}" fill="${r() > .6 ? COR.verde : COR.creme}" opacity="${o}"/>`;
  }
  return out;
}
function brilho(x, y, r, cor = COR.creme) {
  return `<path d="M${x} ${y - r} C${x + r * .18} ${y - r * .18} ${x + r * .18} ${y - r * .18} ${x + r} ${y} C${x + r * .18} ${y + r * .18} ${x + r * .18} ${y + r * .18} ${x} ${y + r} C${x - r * .18} ${y + r * .18} ${x - r * .18} ${y + r * .18} ${x - r} ${y} C${x - r * .18} ${y - r * .18} ${x - r * .18} ${y - r * .18} ${x} ${y - r} Z" fill="${cor}"/>`;
}
// tábua de madeira
const tabua = (x, y, w, h) => `<g filter="url(#sombra)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="#6B4A2E"/><rect x="${x}" y="${y}" width="${w}" height="${h * .3}" rx="26" fill="#7E5836"/>
  <path d="M${x + 30} ${y + h * .55} h${w - 60} M${x + 50} ${y + h * .78} h${w - 120}" stroke="#5A3D25" stroke-width="6" stroke-linecap="round" opacity=".6"/></g>`;
// uramaki / hossomaki visto de cima
function roll(cx, cy, r, recheio = COR.salmao, hot = false) {
  const casca = hot ? "#C9782E" : COR.arroz;
  let gr = "";
  for (let i = 0; i < 10; i++) { const a = i * 36 * Math.PI / 180; gr += `<ellipse cx="${n(cx + Math.cos(a) * r * .78)}" cy="${n(cy + Math.sin(a) * r * .78)}" rx="${n(r * .09)}" ry="${n(r * .05)}" fill="${hot ? "#E39A4E" : "#fff"}" opacity=".8" transform="rotate(${i * 36} ${n(cx + Math.cos(a) * r * .78)} ${n(cy + Math.sin(a) * r * .78)})"/>`; }
  return `<g filter="url(#sombra)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${casca}"/>${gr}
    <circle cx="${cx}" cy="${cy}" r="${n(r * .58)}" fill="${COR.nori}"/><circle cx="${cx}" cy="${cy}" r="${n(r * .5)}" fill="${COR.arroz}"/>
    <circle cx="${n(cx - r * .1)}" cy="${n(cy - r * .06)}" r="${n(r * .24)}" fill="${recheio}"/><circle cx="${n(cx + r * .2)}" cy="${n(cy + r * .14)}" r="${n(r * .14)}" fill="#8BC34A"/>
  </g>`;
}
// niguiri de salmão (de lado)
function niguiri(cx, cy, esc = 1, peixe = COR.salmao) {
  return `<g transform="translate(${cx} ${cy}) scale(${esc})" filter="url(#sombra)">
    <rect x="-80" y="-14" width="160" height="62" rx="30" fill="${COR.arroz}"/>
    <path d="M-96 -6 q96 -64 192 0 q-8 22 -30 24 h-132 q-24 -2 -30 -24 Z" fill="${peixe}"/>
    <path d="M-60 -22 q20 -10 34 6 M-14 -30 q20 -10 34 6 M32 -24 q20 -8 30 8" stroke="${COR.salmao2}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".9"/>
    <rect x="-12" y="-36" width="24" height="86" rx="6" fill="${COR.nori}" opacity=".92"/></g>`;
}
function sashimi(cx, cy, esc = 1) {
  let out = "";
  for (let i = 0; i < 4; i++) out += `<path d="M${-70 + i * 34} -40 q46 -10 60 30 l-8 56 q-40 6 -62 -26 Z" fill="${i % 2 ? COR.salmao : "#FF9E73"}"/><path d="M${-58 + i * 34} -22 q20 0 30 18" stroke="${COR.salmao2}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  return `<g transform="translate(${cx} ${cy}) scale(${esc})" filter="url(#sombra)">${out}</g>`;
}
function temaki(cx, cy, ang, esc = 1) {
  return `<g transform="translate(${cx} ${cy}) rotate(${ang}) scale(${esc})" filter="url(#sombra)">
    <path d="M0 260 L-150 -40 Q0 -110 150 -40 Z" fill="${COR.nori}"/>
    <path d="M-40 220 L-150 -40 Q-90 -70 -30 -76 Z" fill="#243827"/>
    <ellipse cx="0" cy="-52" rx="150" ry="52" fill="${COR.arroz}"/>
    <path d="M-110 -70 q50 -80 110 -40 q40 -70 110 -10 q-30 40 -110 30 q-70 12 -110 20 Z" fill="${COR.salmao}"/>
    <path d="M-80 -86 q20 -14 40 0 M-6 -96 q24 -14 44 2 M54 -82 q18 -10 34 4" stroke="${COR.salmao2}" stroke-width="8" fill="none" stroke-linecap="round"/>
    <circle cx="-40" cy="-40" r="9" fill="#8BC34A"/><circle cx="30" cy="-36" r="7" fill="#8BC34A"/><circle cx="70" cy="-50" r="6" fill="#fff"/></g>`;
}
function hashi(x, y, ang) {
  return `<g transform="translate(${x} ${y}) rotate(${ang})"><rect x="-340" y="-9" width="680" height="16" rx="8" fill="#D7B27A"/><rect x="-340" y="22" width="680" height="16" rx="8" fill="#C9A06A"/><rect x="-340" y="-9" width="120" height="47" rx="8" fill="${COR.verde}" opacity=".85"/></g>`;
}
function copo(x, y, ang, cor1, cor2, esc = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${ang}) scale(${esc})" filter="url(#sombra)">
    <path d="M-110 -150 h220 l-30 270 q-4 30 -34 30 h-92 q-30 0 -34 -30 Z" fill="${cor1}" opacity=".95"/>
    <path d="M-110 -150 h220 l-8 60 h-204 Z" fill="${cor2}"/>
    <path d="M-110 -150 h220 l-30 270 q-4 30 -34 30 h-92 q-30 0 -34 -30 Z" fill="none" stroke="#F4F1EA" stroke-width="9" opacity=".6"/>
    <rect x="-74" y="-110" width="18" height="200" rx="9" fill="#fff" opacity=".22"/>
    <circle cx="70" cy="-160" r="44" fill="#7BD957"/><circle cx="70" cy="-160" r="30" fill="#B8F08A"/><path d="M70 -204 v88 M26 -160 h88" stroke="#7BD957" stroke-width="6"/>
    <rect x="20" y="-260" width="14" height="190" rx="7" fill="#F2A65A" transform="rotate(18 27 -165)"/>
    <circle cx="-30" cy="30" r="9" fill="#fff" opacity=".55"/><circle cx="10" cy="-20" r="6" fill="#fff" opacity=".55"/></g>`;
}
function confete(seed = 3) {
  let s = seed * 7919, out = "";
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280, cores = [COR.verde, COR.laranja, COR.creme, COR.salmao, "#7BD957", "#FFD166"];
  for (let i = 0; i < 46; i++) out += `<rect x="${n(r() * 1080)}" y="${n(60 + r() * 620)}" width="${n(10 + r() * 14)}" height="${n(6 + r() * 8)}" rx="3" fill="${cores[i % 6]}" transform="rotate(${n(r() * 180)} ${n(r() * 1080)} ${n(r() * 700)})" opacity=".85"/>`;
  return out;
}

function desenho(arte) {
  switch (arte) {
    case "temaki": return `<circle cx="540" cy="400" r="300" fill="url(#gHalo)"/>` + temaki(430, 380, -14, 1.05) + temaki(700, 420, 16, .9) + brilho(220, 220, 40) + brilho(880, 180, 30, COR.verde);
    case "hot": return tabua(140, 470, 800, 200) + roll(300, 470, 96, COR.salmao, true) + roll(500, 440, 104, COR.salmao, true) + roll(710, 470, 96, COR.salmao, true)
      + `<path d="M230 360 q260 -80 560 10" stroke="#5A2E12" stroke-width="14" fill="none" stroke-linecap="round" opacity=".85"/>`
      + `<g transform="translate(870 210) rotate(10)"><circle r="100" fill="${COR.verde}"/><circle r="84" fill="none" stroke="${COR.fundo}" stroke-width="5" stroke-dasharray="10 9"/><text y="22" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="64" fill="${COR.fundo}">50%</text></g>`;
    case "novidade": return `<circle cx="540" cy="420" r="300" fill="url(#gHalo)"/>` + tabua(200, 520, 680, 160) + niguiri(420, 500, 1.2) + niguiri(660, 500, 1.2) + roll(540, 330, 110)
      + brilho(230, 220, 54) + brilho(860, 240, 70, COR.verde) + brilho(820, 560, 26, COR.laranja) + brilho(250, 560, 22, COR.laranja);
    case "aniversario": return confete(4) +
      `<rect x="300" y="480" width="480" height="200" rx="26" fill="#2A1F33"/><rect x="300" y="480" width="480" height="56" rx="26" fill="${COR.salmao2}"/>` +
      `<path d="M300 520 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 v-30 h-480 Z" fill="${COR.salmao2}"/>` +
      `<rect x="360" y="340" width="360" height="160" rx="22" fill="#3A2D46"/><rect x="360" y="340" width="360" height="44" rx="22" fill="${COR.creme}"/>` +
      `<path d="M360 372 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 v-20 h-360 Z" fill="${COR.creme}"/>` +
      [430, 500, 580, 650].map((x, i) => `<rect x="${x - 9}" y="${250 - (i % 2) * 14}" width="18" height="${96 + (i % 2) * 14}" rx="6" fill="${i % 2 ? COR.verde : COR.laranja}"/><path d="M${x} ${222 - (i % 2) * 14} c-16 18 -12 34 0 34 c12 0 16 -16 0 -34 Z" fill="#FFC14D"/>`).join("") +
      `<rect x="250" y="680" width="580" height="22" rx="11" fill="#1E1B27"/>` + brilho(210, 330, 34) + brilho(880, 300, 44, COR.verde);
    case "drinks": return `<circle cx="540" cy="420" r="300" fill="url(#gHalo)"/>` + copo(390, 440, -10, "#F2A65A", "#FFD08A", 1) + copo(690, 440, 10, "#E5487A", "#FF9DBB", 1)
      + brilho(540, 170, 46) + brilho(230, 200, 24, COR.verde) + brilho(860, 180, 28, COR.laranja);
    default: return tabua(110, 430, 860, 260) + roll(250, 440, 80) + roll(410, 430, 84) + niguiri(640, 450, 1) + niguiri(840, 450, 1)
      + sashimi(330, 600, 1) + roll(560, 610, 70, "#FFD166") + roll(720, 610, 70) + hashi(560, 250, -8);
  }
}

// só a ilustração (sem textos): os textos entram no canvas com as fontes do sistema
export function arteSVG(arte) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
  <defs>
    <radialGradient id="gFundo" cx="50%" cy="40%" r="72%"><stop offset="0" stop-color="#16301A"/><stop offset=".55" stop-color="#0F0B17"/><stop offset="1" stop-color="${COR.fundo}"/></radialGradient>
    <radialGradient id="gHalo"><stop offset="0" stop-color="${COR.verde}" stop-opacity=".32"/><stop offset="1" stop-color="${COR.verde}" stop-opacity="0"/></radialGradient>
    <filter id="sombra" x="-20%" y="-50%" width="140%" height="200%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".5"/></filter>
  </defs>
  <rect width="1080" height="1080" fill="url(#gFundo)"/>
  ${estrelas(arte.length)}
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
  await Promise.all([document.fonts?.load('italic 900 90px "Nunito"'), document.fonts?.load('600 40px "Inter"')]).catch(() => {});
  let foto = null;
  if (p.foto) foto = await carregar(p.foto, !p.foto.startsWith("data:")).catch(() => null);
  if (foto) {
    const s = Math.max(1080 / foto.width, 1080 / foto.height), w = foto.width * s, h = foto.height * s;
    ctx.drawImage(foto, (1080 - w) / 2, (1080 - h) / 2.4, w, h);
  } else {
    const arte = await carregar(arteURL(p.arte || "combo")).catch(() => null);
    ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, 1080, 1080);
    if (arte) ctx.drawImage(arte, 0, 0, 1080, 1080);
  }
  // escurece em baixo e em cima para o texto aparecer
  const g = ctx.createLinearGradient(0, 440, 0, 1080);
  g.addColorStop(0, "rgba(8,6,14,0)"); g.addColorStop(.45, "rgba(8,6,14,.86)"); g.addColorStop(1, "rgba(8,6,14,.98)");
  ctx.fillStyle = g; ctx.fillRect(0, 440, 1080, 640);
  const gt = ctx.createLinearGradient(0, 0, 0, 220);
  gt.addColorStop(0, "rgba(8,6,14,.8)"); gt.addColorStop(1, "rgba(8,6,14,0)");
  ctx.fillStyle = gt; ctx.fillRect(0, 0, 1080, 220);
  // marca no topo: ícone + nome da casa
  const ico = await carregar("icone.png").catch(() => null);
  if (ico) { ctx.save(); retRedondo(ctx, 56, 48, 104, 104, 26); ctx.clip(); ctx.drawImage(ico, 56, 48, 104, 104); ctx.restore(); }
  ctx.textAlign = "left"; ctx.fillStyle = COR.creme;
  ctx.font = 'italic 900 50px "Nunito", system-ui, sans-serif'; ctx.fillText(CONFIG.nome || "Sushi Höuze", ico ? 182 : 56, 112);
  ctx.font = '600 28px "Inter", system-ui, sans-serif'; ctx.textAlign = "right"; ctx.fillStyle = COR.laranja;
  ctx.fillText(CONFIG.cidade || "Frutal", 1024, 112);
  // selo
  ctx.textAlign = "left";
  ctx.font = 'italic 900 30px "Nunito", system-ui, sans-serif';
  const selo = "PROMOÇÃO", sw = ctx.measureText(selo).width + 56;
  ctx.fillStyle = COR.verde; retRedondo(ctx, 64, 640, sw, 58, 29); ctx.fill();
  ctx.fillStyle = COR.fundo; ctx.fillText(selo, 92, 680);
  // título
  ctx.fillStyle = COR.creme;
  let tam = 98, linhas;
  do { ctx.font = `italic 900 ${tam}px "Nunito", system-ui, sans-serif`; linhas = quebrar(ctx, (p.titulo || "Promoção").toUpperCase(), 952); tam -= 6; } while (linhas.length > 2 && tam > 54);
  linhas = linhas.slice(0, 2);
  const alt = tam + 6, base = 770;
  linhas.forEach((l, i) => ctx.fillText(l, 64, base + i * alt * .98));
  // frase curta
  if (p.chamada) {
    ctx.font = '600 38px "Inter", system-ui, sans-serif'; ctx.fillStyle = COR.laranja;
    ctx.fillText(quebrar(ctx, p.chamada, 952)[0], 64, base + linhas.length * alt * .98 + 22);
  }
  ctx.fillStyle = COR.verde; ctx.fillRect(64, 1040, 120, 8);
  if (tamanho === 1080) return c;
  const m = document.createElement("canvas"); m.width = m.height = tamanho;
  m.getContext("2d").drawImage(c, 0, 0, tamanho, tamanho);
  return m;
}
export const paraBlob = (canvas, tipo = "image/png", q) => new Promise(ok => canvas.toBlob(ok, tipo, q));

// reduz a foto (fica leve para guardar e rápida no WhatsApp): devolve um endereço data:
export async function fotoReduzida(arquivo, max = 1080) {
  const url = URL.createObjectURL(arquivo);
  try {
    const i = await carregar(url);
    const s = Math.min(1, max / Math.max(i.width, i.height));
    const c = document.createElement("canvas"); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
    c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", .8);
  } finally { URL.revokeObjectURL(url); }
}
