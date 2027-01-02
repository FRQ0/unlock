// Promoções do painel do dono: cada promoção tem título, frase curta, texto do WhatsApp e uma imagem.
// A imagem é uma ilustração feita aqui mesmo (sem custo) ou uma foto que o dono sobe.
// A lista fica em vitrine/promos: { lista: [ { id, titulo, chamada, texto, arte, foto } ] }.
// Sem nada gravado, aparecem as promoções prontas abaixo (o dono edita, apaga ou cria novas no "+").
import { CONFIG, CORES_CASA, db } from "./sistema.js";
const rgbaDe = (h, a) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return `rgba(${r},${g},${b},${a})`; };

export const ARTES = {
  brasa: "Espetos na brasa",
  dupla: "Dupla de espetos",
  porcao: "Porção",
  novidade: "Novidade",
  aniversario: "Aniversário",
  sextou: "Cerveja e espeto",
};

export const PRONTAS = [
  { id: "terca", arte: "brasa", titulo: "Terça do pão de alho", chamada: "3 espetinhos = pão de alho grátis",
    texto: "🔥 SÓ HOJE, NA TERÇA!\n\nNa compra de 3 espetinhos, o pão de alho sai de graça. 🍢\n\nMostre esta mensagem ao garçom. Corre que é só hoje! ⏰" },
  { id: "dobradinha", arte: "dupla", titulo: "Quarta da dobradinha", chamada: "Pediu 4 espetinhos, ganha 1 de queijo",
    texto: "🍢 QUARTA DA DOBRADINHA!\n\nNesta quarta, pediu 4 espetinhos, o 5º (de queijo) é por nossa conta. 🧀\n\nVálido para consumo no salão. Te esperamos! 😉" },
  { id: "porcao", arte: "porcao", titulo: "Porção pra galera", chamada: "Porção inteira + 1 espetinho de queijo",
    texto: "🍟 PORÇÃO PRA GALERA!\n\nNa porção inteira de mandioca ou batata frita, ganhe 1 espetinho de queijo.\n\nChama a turma e vem! 🍻" },
  { id: "novidade", arte: "novidade", titulo: "Novidade na brasa", chamada: "Vem provar antes de todo mundo",
    texto: "✨ CHEGOU NOVIDADE NO CARDÁPIO!\n\nO novo espeto acabou de entrar e já virou o queridinho da casa. 🍢\n\nVem provar antes de todo mundo!" },
  { id: "aniversario", arte: "aniversario", titulo: "Aniversariante do mês", chamada: "Ganhe um espetinho Romeu e Julieta",
    texto: "🎂 FAZ ANIVERSÁRIO ESTE MÊS?\n\nVenha comemorar com a gente e ganhe um espetinho de Romeu e Julieta (queijo com goiabada) de presente. 🎁\n\nÉ só mostrar um documento ao garçom." },
  { id: "sextou", arte: "sextou", titulo: "Sextou na brasa", chamada: "Espetinho e cerveja até as 23h",
    texto: "🎶 SEXTOU NO " + CONFIG.nome.toUpperCase() + "!\n\nEspetinho na brasa e cerveja trincando até as 23h. 🍻\n\nReserve sua mesa pelo WhatsApp!" },
];

// ---------------- ilustrações (SVG feito por código) ----------------
// cores da casa (as que o dono escolheu no painel)
const COR = { fundo: CORES_CASA.fundo, ouro: CORES_CASA.acento, creme: CORES_CASA.acento2, tinta: CORES_CASA.tinta };
const n = v => Math.round(v * 10) / 10;

function brasas(seed = 1) {
  let s = seed * 9301, out = "";
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 34; i++) {
    const x = n(r() * 1080), y = n(120 + r() * 560), raio = n(1.5 + r() * 4.5), o = n(.25 + r() * .6);
    out += `<circle cx="${x}" cy="${y}" r="${raio}" fill="${r() > .5 ? "#FFB347" : "#F2762E"}" opacity="${o}"/>`;
  }
  return out;
}
function chamas(y = 660, larg = 1080) {
  let out = "";
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * (larg - 120) / 8, a = 90 + (i % 3) * 40;
    out += `<path d="M${x - 46} ${y} C${x - 50} ${y - a * .55} ${x - 8} ${y - a * .6} ${x} ${y - a} C${x + 10} ${y - a * .6} ${x + 52} ${y - a * .5} ${x + 46} ${y} Z" fill="url(#gFogo)" opacity=".9"/>`;
    out += `<path d="M${x - 22} ${y} C${x - 24} ${y - a * .3} ${x - 4} ${y - a * .35} ${x} ${y - a * .55} C${x + 6} ${y - a * .35} ${x + 26} ${y - a * .3} ${x + 22} ${y} Z" fill="#FFE08A" opacity=".85"/>`;
  }
  return out;
}
function grelha(y = 640) {
  let out = `<rect x="40" y="${y}" width="1000" height="16" rx="8" fill="#3A2C20"/>`;
  for (let x = 70; x < 1040; x += 58) out += `<rect x="${x}" y="${y - 6}" width="10" height="28" rx="5" fill="#4A3828"/>`;
  return out;
}
// um espeto: pedaços em fila sobre o palito, girado no ângulo dado
function espeto(cx, cy, ang, tipos, esc = 1) {
  const cores = {
    carne: ["#8E3B1C", "#5E2410"], frango: ["#D99A4E", "#A8692C"], linguica: ["#A3402A", "#6E2716"],
    cebola: ["#EFE2C2", "#CDBB92"], pimentao: ["#3F8A3A", "#2A6127"], tomate: ["#D2412E", "#9C2A1C"],
    queijo: ["#F2CF6B", "#C99B3A"], pao: ["#DDA75A", "#A9742E"], bacon: ["#B4503A", "#F0C9A8"],
  };
  const w = 78 * esc, gap = 8 * esc, total = tipos.length * (w + gap);
  let x = -total / 2, pedacos = "";
  for (const t of tipos) {
    const [c1, c2] = cores[t] || cores.carne, h = (t === "cebola" || t === "pimentao" || t === "tomate" ? 70 : 92) * esc;
    if (t === "linguica") pedacos += `<rect x="${n(x)}" y="${n(-h / 2.6)}" width="${n(w)}" height="${n(h / 1.3)}" rx="${n(h / 2.6)}" fill="${c1}"/>`;
    else if (t === "pao") pedacos += `<rect x="${n(x - 6 * esc)}" y="${n(-h / 2)}" width="${n(w + 12 * esc)}" height="${n(h)}" rx="${n(26 * esc)}" fill="${c1}"/><path d="M${n(x + 10 * esc)} ${n(-h / 4)} l${n(20 * esc)} ${n(-14 * esc)} M${n(x + 34 * esc)} ${n(h / 6)} l${n(20 * esc)} ${n(-14 * esc)}" stroke="${c2}" stroke-width="${n(7 * esc)}" stroke-linecap="round"/><circle cx="${n(x + 22 * esc)}" cy="${n(h / 5)}" r="${n(5 * esc)}" fill="#4F8F3B"/><circle cx="${n(x + 52 * esc)}" cy="${n(-h / 5)}" r="${n(4 * esc)}" fill="#4F8F3B"/>`;
    else if (t === "bacon") pedacos += `<rect x="${n(x)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(18 * esc)}" fill="${c1}"/><path d="M${n(x + 6 * esc)} ${n(-h / 6)} q${n(w / 3)} ${n(-12 * esc)} ${n(w - 12 * esc)} 0 M${n(x + 6 * esc)} ${n(h / 5)} q${n(w / 3)} ${n(-12 * esc)} ${n(w - 12 * esc)} 0" stroke="${c2}" stroke-width="${n(7 * esc)}" fill="none" stroke-linecap="round"/>`;
    else pedacos += `<rect x="${n(x)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n((t === "cebola" ? 30 : 22) * esc)}" fill="${c1}"/>`;
    if (t === "carne" || t === "frango") pedacos += `<path d="M${n(x + 14 * esc)} ${n(-h / 2 + 10 * esc)} l${n(w - 28 * esc)} ${n(h - 20 * esc)} M${n(x + 40 * esc)} ${n(-h / 2 + 6 * esc)} l${n(w - 46 * esc)} ${n(h / 2)}" stroke="${c2}" stroke-width="${n(8 * esc)}" stroke-linecap="round" opacity=".75"/>`;
    if (t === "queijo") pedacos += `<rect x="${n(x + 6 * esc)}" y="${n(-h / 2 + 8 * esc)}" width="${n(w - 12 * esc)}" height="${n(14 * esc)}" rx="${n(7 * esc)}" fill="#B9822E" opacity=".7"/>`;
    x += w + gap;
  }
  const ponta = total / 2 + 120 * esc, cabo = -total / 2 - 150 * esc;
  return `<g transform="translate(${n(cx)} ${n(cy)}) rotate(${ang})">
    <path d="M${n(cabo)} -${n(7 * esc)} L${n(ponta)} -${n(2 * esc)} L${n(ponta + 26 * esc)} 0 L${n(ponta)} ${n(2 * esc)} L${n(cabo)} ${n(7 * esc)} Z" fill="#D7B27A"/>
    <rect x="${n(cabo - 40 * esc)}" y="-${n(16 * esc)}" width="${n(56 * esc)}" height="${n(32 * esc)}" rx="${n(10 * esc)}" fill="#6B4A2E"/>
    <g filter="url(#sombra)">${pedacos}</g></g>`;
}
function caneca(x, y, ang, esc = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${ang}) scale(${esc})">
    <path d="M70 -60 h40 a40 40 0 0 1 0 140 h-40" stroke="#E9D8B0" stroke-width="22" fill="none" opacity=".9"/>
    <rect x="-110" y="-120" width="190" height="260" rx="26" fill="url(#gCerveja)"/>
    <rect x="-110" y="-120" width="190" height="260" rx="26" fill="none" stroke="#F6E7C3" stroke-width="10" opacity=".7"/>
    <rect x="-80" y="-80" width="20" height="190" rx="10" fill="#fff" opacity=".22"/>
    <circle cx="-20" cy="40" r="7" fill="#fff" opacity=".5"/><circle cx="20" cy="0" r="5" fill="#fff" opacity=".5"/><circle cx="-40" cy="-20" r="4" fill="#fff" opacity=".5"/>
    <path d="M-124 -116 q20 -60 70 -40 q30 -50 90 -16 q60 -20 60 46 q-10 20 -40 14 h-150 q-36 12 -30 -4 Z" fill="#FFF8E8"/></g>`;
}
function brilho(x, y, r, cor = COR.creme) {
  return `<path d="M${x} ${y - r} C${x + r * .18} ${y - r * .18} ${x + r * .18} ${y - r * .18} ${x + r} ${y} C${x + r * .18} ${y + r * .18} ${x + r * .18} ${y + r * .18} ${x} ${y + r} C${x - r * .18} ${y + r * .18} ${x - r * .18} ${y + r * .18} ${x - r} ${y} C${x - r * .18} ${y - r * .18} ${x - r * .18} ${y - r * .18} ${x} ${y - r} Z" fill="${cor}"/>`;
}
function confete(seed = 3) {
  let s = seed * 7919, out = "";
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280, cores = ["#CC9338", "#EBCD94", "#E8742A", "#D2412E", "#4F8F3B", "#F7EFE2"];
  for (let i = 0; i < 46; i++) out += `<rect x="${n(r() * 1080)}" y="${n(80 + r() * 600)}" width="${n(10 + r() * 14)}" height="${n(6 + r() * 8)}" rx="3" fill="${cores[i % 6]}" transform="rotate(${n(r() * 180)} ${n(r() * 1080)} ${n(r() * 700)})" opacity=".85"/>`;
  return out;
}

function desenho(arte) {
  switch (arte) {
    case "dupla": return grelha(660) + chamas(660) +
      espeto(540, 430, -14, ["carne", "cebola", "carne", "pimentao", "carne"], 1.05) +
      espeto(540, 560, -14, ["frango", "bacon", "frango", "tomate", "frango"], 1.05) +
      `<g transform="translate(860 210) rotate(10)"><circle r="96" fill="${COR.ouro}"/><circle r="82" fill="none" stroke="${COR.fundo}" stroke-width="5" stroke-dasharray="10 9"/><text y="30" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="92" fill="${COR.fundo}">+1</text></g>`;
    case "porcao": {
      let palitos = "";
      for (let i = 0; i < 26; i++) {
        const x = 330 + (i * 37) % 420, a = -26 + (i * 13) % 52, h = 170 + (i * 29) % 90, c = i % 3 ? "#F3D277" : "#E9B550";
        palitos += `<rect x="${x}" y="${470 - h}" width="34" height="${h + 40}" rx="12" fill="${c}" transform="rotate(${a} ${x + 17} 500)"/>`;
      }
      return chamas(700) + palitos +
        `<path d="M250 470 h580 l-60 230 q-6 26 -34 26 h-392 q-28 0 -34 -26 Z" fill="#7A3B1E"/><path d="M250 470 h580 l-10 38 h-560 Z" fill="#9A4F27"/>` +
        `<path d="M300 540 h480 M290 600 h500 M300 660 h480" stroke="#5E2A14" stroke-width="10" stroke-linecap="round" opacity=".6"/>` +
        espeto(560, 240, 8, ["queijo", "queijo", "queijo"], .8) + brilho(860, 190, 34) + brilho(220, 260, 24);
    }
    case "novidade": return grelha(660) + chamas(660) +
      `<circle cx="540" cy="440" r="270" fill="url(#gHalo)"/>` +
      espeto(540, 460, -24, ["carne", "queijo", "carne", "pimentao", "carne", "cebola"], 1.15) +
      brilho(250, 220, 52) + brilho(850, 250, 70) + brilho(800, 560, 30, COR.ouro) + brilho(300, 560, 26, COR.ouro) + brilho(560, 150, 30);
    case "aniversario": return confete(4) +
      `<rect x="300" y="480" width="480" height="200" rx="26" fill="#7A3B1E"/><rect x="300" y="480" width="480" height="56" rx="26" fill="${COR.creme}"/>` +
      `<path d="M300 520 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 q40 50 80 0 v-30 h-480 Z" fill="${COR.creme}"/>` +
      `<rect x="360" y="340" width="360" height="160" rx="22" fill="#9A4F27"/><rect x="360" y="340" width="360" height="44" rx="22" fill="#F7EFE2"/>` +
      `<path d="M360 372 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 q30 40 60 0 v-20 h-360 Z" fill="#F7EFE2"/>` +
      [430, 500, 580, 650].map((x, i) => `<rect x="${x - 9}" y="${250 - (i % 2) * 14}" width="18" height="${96 + (i % 2) * 14}" rx="6" fill="${i % 2 ? COR.ouro : "#D2412E"}"/><path d="M${x} ${222 - (i % 2) * 14} c-16 18 -12 34 0 34 c12 0 16 -16 0 -34 Z" fill="#FFC14D"/>`).join("") +
      `<rect x="250" y="680" width="580" height="22" rx="11" fill="#3A2C20"/>` + brilho(210, 330, 34) + brilho(880, 300, 44);
    case "sextou": return chamas(720) + caneca(390, 400, -12, 1) + caneca(690, 400, 12, 1) +
      brilho(540, 190, 46) + brilho(240, 180, 22, COR.ouro) + brilho(850, 170, 26, COR.ouro) +
      espeto(540, 650, -4, ["linguica", "carne", "cebola", "carne", "linguica"], .85);
    default: return grelha(660) + chamas(660) +
      espeto(540, 330, -18, ["carne", "cebola", "carne", "pimentao", "carne"], 1) +
      espeto(540, 470, -4, ["frango", "bacon", "frango", "bacon"], 1) +
      espeto(540, 590, 10, ["pao", "pao", "pao"], 1.05);
  }
}

// só a ilustração (sem textos de título): os textos entram no canvas com as fontes do sistema
export function arteSVG(arte) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
  <defs>
    <radialGradient id="gFundo" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#4A2A14"/><stop offset=".55" stop-color="#22170F"/><stop offset="1" stop-color="${COR.fundo}"/></radialGradient>
    <radialGradient id="gHalo"><stop offset="0" stop-color="#FFB347" stop-opacity=".45"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></radialGradient>
    <linearGradient id="gFogo" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#D9471F"/><stop offset=".6" stop-color="#F2862E"/><stop offset="1" stop-color="#FFC14D"/></linearGradient>
    <linearGradient id="gCerveja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6B93B"/><stop offset="1" stop-color="#C77A12"/></linearGradient>
    <filter id="sombra" x="-20%" y="-50%" width="140%" height="200%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".45"/></filter>
  </defs>
  <rect width="1080" height="1080" fill="url(#gFundo)"/>
  ${brasas(arte.length)}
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
    const arte = await carregar(arteURL(p.arte || "brasa")).catch(() => null);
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
  const valor = { lista: lista.map(({ id, titulo, chamada, texto, arte, foto }) => ({ id, titulo, chamada: chamada || "", texto, arte: arte || "brasa", ...(foto ? { foto } : {}) })) };
  if (!db.sb) { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(valor)); return; }
  if (!pin) throw new Error("Confirme o PIN primeiro");
  const { error } = await db.sb.rpc("qs_midia_gravar", { p_loja: CONFIG.loja, p_pin: pin, p_chave: "promos", p_valor: valor });
  if (error) throw new Error(/PIN/.test(error.message) ? "PIN do dono errado" : error.message);
}
