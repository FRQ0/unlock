// Modo tablet (adicional, para quando a casa tiver tablet fixo na mesa): ?mesa=5&modo=tablet
// Parado, o tablet passa os pratos em tela cheia (vídeo quando tem, senão a foto).
// Um toque abre o cardápio (ou o prato que estava passando). Sem mexer por um tempo, volta para a vitrine.
// Este arquivo só é carregado no modo tablet: o celular do cliente e o do garçom não baixam nada daqui.
import { CONFIG, MENU, esc, brlN, manterTelaLigada } from "./sistema.js";

const OCIOSO_MS = 90e3;     // sem toque por 1min30 volta para a vitrine
const FOTO_MS = 7e3;        // cada foto fica 7 s
const VIDEO_MAX_MS = 45e3;  // vídeo longo corta em 45 s

const css = `
.vit{position:fixed;inset:0;z-index:9000;background:var(--p-sombra);color:var(--p-tinta);display:flex;cursor:pointer;opacity:1;transition:opacity .5s}
.vit[hidden]{display:none}
.vit .mid{position:relative;flex:1;overflow:hidden}
.vit .mid img,.vit .mid video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.vit .mid img{animation:vitZoom 8s ease-out both}
@keyframes vitZoom{from{transform:scale(1.08)}to{transform:scale(1)}}
.vit .sombra{position:absolute;inset:0;background:linear-gradient(180deg,color-mix(in srgb,var(--p-sombra) 55%,transparent),transparent 22%,transparent 50%,color-mix(in srgb,var(--p-sombra) 92%,transparent))}
.vit .txt{position:absolute;left:28px;right:28px;bottom:34px}
.vit .cat{font:700 13px Figtree,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--p-acento)}
.vit h2{font:800 clamp(30px,5vw,54px)/1.02 "Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-.02em;margin:8px 0 10px}
.vit .pr{display:inline-block;padding:8px 16px;border-radius:14px;background:var(--p-acento);color:var(--p-fundo);font:800 24px "Bricolage Grotesque",system-ui,sans-serif}
.vit .toque{position:absolute;top:24px;left:50%;transform:translateX(-50%);padding:12px 22px;border-radius:999px;background:var(--p-fogo);color:#fff;font:800 18px "Bricolage Grotesque",system-ui,sans-serif;white-space:nowrap;animation:vitPulso 2.4s ease-in-out infinite}
@keyframes vitPulso{50%{transform:translateX(-50%) scale(1.05)}}
.vit .logo{position:absolute;top:22px;left:24px;width:120px;opacity:.95}
@media (orientation:landscape){.vit .mid video{object-fit:contain;background:var(--p-sombra)}}
`;

let el, mid, txt, fila = [], i = -1, timer = null, ocioso = null, ligada = false, opts = {};
const cacheVideo = new Map(); // url -> blob url (baixa 1 vez e repete sem gastar internet)

function montarFila(vitrineLista) {
  // ordem escolhida pelo dono (vitrine/lista), senão todos os pratos com vídeo e depois os com foto
  const porId = Object.fromEntries(MENU.map(p => [p.id, p]));
  const escolhidos = (vitrineLista || []).map(id => porId[id]).filter(p => p && (p.video || p.foto));
  if (escolhidos.length) return escolhidos;
  const vistos = new Set();
  return [...MENU.filter(p => p.video), ...MENU.filter(p => !p.video && p.foto)]
    .filter(p => { const k = p.video || p.foto; if (vistos.has(k)) return false; vistos.add(k); return true; });
}

async function urlVideo(url) {
  if (cacheVideo.has(url)) return cacheVideo.get(url);
  try {
    const r = await fetch(url); if (!r.ok) throw 0;
    const b = URL.createObjectURL(await r.blob()); cacheVideo.set(url, b); return b;
  } catch { return url; }
}

async function proximo() {
  clearTimeout(timer);
  if (!fila.length) { mid.innerHTML = ""; txt.innerHTML = `<h2>Toque para ver o cardápio</h2>`; return; }
  i = (i + 1) % fila.length;
  const p = fila[i];
  txt.innerHTML = `<div class="cat">${esc(p.cat)}</div><h2>${esc(p.nome)}</h2><span class="pr">R$ ${brlN(p.preco)}</span>`;
  el.dataset.item = p.id;
  if (p.video) {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.autoplay = true; if (p.foto) v.poster = p.foto;
    v.src = await urlVideo(p.video);
    v.onended = proximo; v.onerror = () => { timer = setTimeout(proximo, 1500); };
    mid.replaceChildren(v); v.play().catch(() => {});
    timer = setTimeout(proximo, VIDEO_MAX_MS);
  } else {
    const im = document.createElement("img"); im.src = p.foto; im.alt = "";
    mid.replaceChildren(im);
    timer = setTimeout(proximo, FOTO_MS);
  }
}

export function mostrar() {
  if (!el || !el.hidden) return;
  opts.aoMostrar?.();
  el.hidden = false; i = -1; proximo();
}
function esconder() {
  clearTimeout(timer); el.hidden = true;
  mid.querySelectorAll("video").forEach(v => v.pause());
  mid.replaceChildren();
}
function mexeu() {
  clearTimeout(ocioso);
  ocioso = setTimeout(mostrar, OCIOSO_MS);
}

export function iniciar(o) {
  opts = o || {};
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  el = document.createElement("div"); el.className = "vit"; el.hidden = true;
  el.innerHTML = `<div class="mid"></div><div class="sombra"></div><img class="logo" src="${CONFIG.logo}" alt=""><div class="toque">Toque para pedir</div><div class="txt"></div>`;
  document.body.appendChild(el);
  mid = el.querySelector(".mid"); txt = el.querySelector(".txt");
  el.addEventListener("click", () => {
    const id = el.dataset.item; esconder(); mexeu();
    if (!ligada) { ligada = true; manterTelaLigada(); document.documentElement.requestFullscreen?.().catch(() => {}); }
    opts.aoTocar?.(id);
  });
  ["pointerdown", "keydown", "scroll", "touchstart"].forEach(t => addEventListener(t, () => { if (el.hidden) mexeu(); }, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) manterTelaLigada(); });
  fila = montarFila(); mostrar();
}
// o dono mudou fotos, vídeos ou a ordem: refaz a fila
export function atualizar(lista) { fila = montarFila(lista); }
