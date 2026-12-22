// =====================================================================
//  SUSHI HÖUZE · SISTEMA DO RESTAURANTE (feito pela Unlock)
//  Tudo que é compartilhado entre cliente, garçom, cozinha e dono:
//  configuração, cardápio, banco de dados em tempo real e utilidades.
// =====================================================================

// ---------- CONFIGURAÇÃO DO ESTABELECIMENTO ----------
export const CONFIG = {
  // identificador da loja no banco. A versão de teste (endereço de prévia da Vercel) usa uma loja separada,
  // para nunca mexer nos pedidos e nos clientes de verdade.
  loja: /^sushi-houze-cardapio-[a-z0-9]+-ft-6b8f\.vercel\.app$/.test(location.hostname) || new URLSearchParams(location.search).get("teste") === "1" ? "sushihouse-teste" : "sushihouse",
  nome: "Sushi Höuze",
  mesas: 12,
  videoFachada: "entrada.mp4",    // vídeo de fundo da tela do cliente ("" = animação 3D)
  canalWhatsApp: "https://whatsapp.com/channel/0029Vb9i1bBCnA7toCauAq1b",   // link do canal do WhatsApp do Sushi Höuze (falta o link)
  // quando a conta é paga, o cliente é convidado a avaliar no Google (abre direto a caixa de avaliação)
  googleAvaliar: "https://search.google.com/local/writereview?placeid=ChIJ3-_GvXKxvJQRN6alZ-yXQY4",
  // Cartão fidelidade: "que gastem mais e voltem mais"
  fidelidade: {
    meta: 10,              // selos para ganhar o prêmio
    minimo: 60,            // conta por pessoa (R$) para ganhar 1 selo na visita
    dobroAcima: 150,       // conta por pessoa (R$) que vale 2 selos
    validadeDias: 90,      // sem voltar por esse tempo, os selos vencem
    intervaloHoras: 12,    // 1 visita com selo a cada 12 h (fechou a conta e abriu outra no mesmo dia não ganha de novo)
    premio: "c334",        // item do cardápio que é o prêmio
  },
};

// ---------- BANCO EM TEMPO REAL ----------
// Cole aqui a configuração do Firebase (Realtime Database) para os aparelhos
// conversarem entre si pela internet. Enquanto estiver null, roda em "modo local":
// as abas abertas no MESMO aparelho conversam entre si (bom para testar e demonstrar).
export const FIREBASE = {
  apiKey: "AIzaSyD83HpTmqH47pYfrZCvbwEF2oT5sWs_cww",
  authDomain: "unlock-cardapio.firebaseapp.com",
  databaseURL: "https://unlock-cardapio-default-rtdb.firebaseio.com",
  projectId: "unlock-cardapio",
  storageBucket: "unlock-cardapio.firebasestorage.app",
  messagingSenderId: "435883386465",
  appId: "1:435883386465:web:1c4338db44337937be2c20",
};
/* Exemplo:
export const FIREBASE = {
  apiKey: "...", authDomain: "....firebaseapp.com",
  databaseURL: "https://....firebasedatabase.app", projectId: "...", appId: "...",
};
*/

// ---------- CARDÁPIO ----------
import DADOS from "./cardapio-dados.js";
export const MENU = DADOS;
export const ITEM = Object.fromEntries(MENU.map(p => [p.id, p]));
// miniatura do prato: a foto, ou o emoji quando ainda não tem foto
export const mini = p => p?.foto ? `<img src="${p.foto}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">` : (p?.emoji || "🍣");

// ---------- CAMADA DO BANCO ----------
// Interface única: on(caminho, cb) → desligar · add(caminho, obj) → id · set · patch · del
const RAIZ = `lojas/${CONFIG.loja}`;
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function bancoLocal() {
  const CHAVE = `unlock-db:${CONFIG.loja}`;
  const canal = "BroadcastChannel" in window ? new BroadcastChannel(CHAVE) : null;
  const ouvintes = new Set();
  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
  const pegar = (arv, cam) => cam.split("/").filter(Boolean).reduce((o, k) => (o == null ? undefined : o[k]), arv);
  const avisar = () => { const arv = ler(); ouvintes.forEach(o => o.cb(clone(pegar(arv, o.cam)) ?? null)); };
  const gravar = fn => { const arv = ler(); fn(arv); localStorage.setItem(CHAVE, JSON.stringify(arv)); avisar(); canal?.postMessage(1); };
  const pai = (arv, cam) => { const ks = cam.split("/").filter(Boolean); const ult = ks.pop(); let o = arv; for (const k of ks) o = (o[k] ??= {}); return [o, ult]; };
  canal && (canal.onmessage = avisar);
  addEventListener("storage", e => e.key === CHAVE && avisar());
  return {
    modo: "local",
    on(cam, cb) { const o = { cam, cb }; ouvintes.add(o); cb(clone(pegar(ler(), cam)) ?? null); return () => ouvintes.delete(o); },
    async add(cam, obj) { const id = novoId(); gravar(a => { const [o, k] = pai(a, `${cam}/${id}`); o[k] = obj; }); return id; },
    async set(cam, val) { gravar(a => { const [o, k] = pai(a, cam); if (val == null) delete o[k]; else o[k] = val; }); },
    async patch(cam, obj) { gravar(a => { for (const [sub, v] of Object.entries(obj)) { const [o, k] = pai(a, `${cam}/${sub}`); if (v == null) delete o[k]; else o[k] = v; } }); },
    async del(cam) { gravar(a => { const [o, k] = pai(a, cam); delete o[k]; }); },
  };
}

// ---------- SERVIDOR ----------
// Tudo que é gravado passa pelo servidor (api/salao.js), que confere quem está pedindo. O navegador só lê o banco.
let TOKEN = null;                                    // sessão da equipe (fica null para o cliente na mesa)
export const usarSessao = t => { TOKEN = t || null; };
export async function servidor(f, dados = {}) {
  const r = await fetch("api/salao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ f, loja: CONFIG.loja, ...(TOKEN ? { token: TOKEN } : {}), ...dados }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) {
    const e = new Error(j.erro || "Não deu agora. Tente de novo"); e.status = r.status;
    if (r.status === 401 && TOKEN) dispatchEvent(new CustomEvent("sessao-caiu"));
    throw e;
  }
  return j;
}
// segredo de quem criou o chamado (para só ele poder cancelar)
const CH_DONO = `unlock-donos:${CONFIG.loja}`;
const donos = () => { try { return JSON.parse(sessionStorage.getItem(CH_DONO)) || {}; } catch { return {}; } };
const guardarDono = (cam, s) => { const d = donos(); d[cam] = s; const ks = Object.keys(d); if (ks.length > 30) delete d[ks[0]]; sessionStorage.setItem(CH_DONO, JSON.stringify(d)); };
// caminhos com "/" na frente ficam fora da loja e não são gravados daqui
const fora = cam => { if (cam?.startsWith("/")) throw new Error("caminho fora da loja"); };
const juntar = (cam, sub) => [cam, sub].filter(Boolean).join("/");

// cartão do clube de pontos: ninguém lê direto do banco. O dono do cartão (com o segredo guardado neste
// celular) ou a equipe pedem ao servidor; a tela é atualizada de tempos em tempos.
const CH_FID = `unlock-fid:${CONFIG.loja}`;
function ouvirCartaoRemoto(cam, cb) {
  const k = cam.split("/").pop(); let vivo = true, timer, primeira = true;
  const pedir = async () => {
    try {
      let c = null;
      if (TOKEN) c = (await servidor("cartoes", { ks: [k] })).cartoes?.[k] || null;
      else { const meu = JSON.parse(localStorage.getItem(CH_FID) || "null"); if (meu?.k === k && meu.s) c = (await servidor("cartao", { acao: "ler", k, s: meu.s })).cartao; }
      if (vivo) cb(c);
    } catch (e) { if (vivo && (primeira || e.status === 401)) cb(null); }
    primeira = false;
    if (vivo) timer = setTimeout(pedir, 20000);
  };
  pedir();
  const agora = () => { clearTimeout(timer); pedir(); };
  addEventListener("cartao-mudou", agora);
  return () => { vivo = false; clearTimeout(timer); removeEventListener("cartao-mudou", agora); };
}

async function bancoFirebase(cfg) {
  const V = "10.12.2";
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const D = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`);
  const fdb = D.getDatabase(initializeApp(cfg));
  const r = cam => D.ref(fdb, cam ? `${RAIZ}/${cam}` : RAIZ);
  // manda em lotes (o servidor aceita até 200 mudanças por vez)
  const ops = async lista => { let criados = []; for (let i = 0; i < lista.length; i += 150) criados = criados.concat((await servidor("gravar", { ops: lista.slice(i, i + 150) })).criados || []); return criados; };
  return {
    modo: "online",
    on(cam, cb) {
      if (cam?.startsWith(`/cartoes/`)) return ouvirCartaoRemoto(cam, cb);
      fora(cam);
      return D.onValue(r(cam), s => cb(s.val()), () => cb(null));
    },
    async add(cam, obj) {
      fora(cam);
      const [c] = await ops([{ c: cam, v: obj, novo: true }]);
      if (c?.dono) guardarDono(`${cam}/${c.id}`, c.dono);
      if (AVISA.includes(cam)) avisarCelulares(cam, c.id);
      return c.id;
    },
    async set(cam, val) { fora(cam); await ops([{ c: cam, v: val ?? null }]); },
    async patch(cam, obj) {
      fora(cam);
      await ops(Object.entries(obj).map(([sub, v]) => ({ c: juntar(cam, sub), v: v ?? null })));
      const m = /^pedidos\/([^/]+)$/.exec(cam); if (m && obj.status === "pronto") avisarCelulares("pronto", m[1]);
    },
    async del(cam) { fora(cam); await ops([{ c: cam, v: null, ...(donos()[cam] ? { dono: donos()[cam] } : {}) }]); },
  };
}
// chamado, pedido para aprovar, pedido para a cozinha e pedido pronto: avisa os celulares da equipe
// que ligaram as notificações (o servidor confere no banco antes de mandar)
const AVISA = ["chamados", "solicitacoes", "pedidos"];
function avisarCelulares(tipo, id) {
  fetch("api/avisar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loja: CONFIG.loja, tipo, id }), keepalive: true }).catch(() => {});
}
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

// ?local=1 no endereço liga o modo local neste navegador (para testar sem mexer no banco real); ?local=0 desliga
const pLocal = new URLSearchParams(location.search).get("local");
if (pLocal === "1") localStorage.setItem("unlock-modo-local", "1");
if (pLocal === "0") localStorage.removeItem("unlock-modo-local");
const forcarLocal = localStorage.getItem("unlock-modo-local") === "1";

export const db = FIREBASE && !forcarLocal ?await bancoFirebase(FIREBASE).catch(e => { console.warn("Firebase falhou, usando modo local", e); return bancoLocal(); }) : bancoLocal();

// ---------- REGRAS DO NEGÓCIO ----------
export const lista = obj => Object.entries(obj || {}).map(([id, v]) => ({ id, ...v }));
export const totalPedido = p => (p.itens || []).reduce((s, i) => s + i.preco * i.qtd, 0);
export const qtdItens = p => (p.itens || []).reduce((s, i) => s + i.qtd, 0);
export const comandaDaMesa = (pedidos, mesa) => lista(pedidos).filter(p => String(p.mesa) === String(mesa) && !p.pago);
export const FORMAS = [["Pix", "zap"], ["Cartão", "card"], ["Dinheiro", "cash"]];
// divide o total em n partes iguais, acertando os centavos (o resto vai para as primeiras pessoas)
export function dividir(total, n) {
  const c = Math.round(total * 100), base = Math.floor(c / n), resto = c - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
}
// ["Pix","Pix","Cartão"] → "2× Pix + 1× Cartão"
export function resumoFormas(formas) {
  const q = {}; (formas || []).filter(Boolean).forEach(f => q[f] = (q[f] || 0) + 1);
  const ks = Object.keys(q);
  return ks.length === 1 && formas.length === 1 ? ks[0] : ks.map(k => `${q[k]}× ${k}`).join(" + ");
}
export const inicioDoDia =() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

export const STATUS_PEDIDO = {
  novo:       { txt: "Na fila",       cor: "var(--cyan)" },
  preparando: { txt: "Preparando",    cor: "#ffb547" },
  pronto:     { txt: "Pronto",        cor: "var(--lime)" },
  entregue:   { txt: "Entregue",      cor: "var(--mute)" },
};

// ---------- UTILIDADES ----------
export const brl = v => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const brlN = v => (v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function haQuanto(ts) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
}
export const relogio = ts => { const s = Math.max(0, Math.floor((Date.now() - ts) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const hora = ts => new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Alerta sonoro (precisa de um toque na tela antes, regra dos navegadores)
let audio;
export function ativarSom() { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); }
export function apito(tipo = "chamado") {
  if (!audio) return;
  audio.resume();
  // pedido novo (cozinha): campainha subindo, tocada 2 vezes · chamado (garçom): ding-dong 2 vezes · pronto: duas notas
  const notas = tipo === "pedido" ? [660, 880, 1100, 0, 660, 880, 1100] : tipo === "pronto" ? [880, 1320, 0, 880, 1320] : [990, 740, 0, 990, 740];
  notas.forEach((f, i) => {
    if (!f) return;
    const o = audio.createOscillator(), o2 = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.17;
    o.type = "triangle"; o.frequency.value = f; o2.type = "sine"; o2.frequency.value = f * 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g); o2.connect(g); g.connect(audio.destination); o.start(t); o2.start(t); o.stop(t + 0.33); o2.stop(t + 0.33);
  });
  navigator.vibrate?.([120, 60, 120]);
}
let travaTela;
export async function manterTelaLigada() { try { travaTela = await navigator.wakeLock?.request("screen"); } catch {} }
document.addEventListener("visibilitychange", () => { if (travaTela && document.visibilityState === "visible") manterTelaLigada(); });

// ---------- ÍCONES ----------
export const ICONS = {
  mesa:'<path d="M3 10h18M5 10v10M19 10v10M8 6h8"/>',
  book:'<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>',
  arrow:'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  down:'<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  belloff:'<path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/>',
  receipt:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  phone:'<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M12 8v6M9 11h6"/>',
  play:'<polygon points="7 4 20 12 7 20 7 4"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  cube:'<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7 12 12l8.7-5"/><path d="M12 22V12"/>',
  heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  pen:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  help:'<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  hand:'<path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-2a2 2 0 0 0-4 0"/>',
  zap:'<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  spark:'<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
  cake:'<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01"/>',
  mega:'<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
  share:'<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  plus:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
  add:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  swipe:'<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  chef:'<path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.46.32-.85.74-1.03a4 4 0 0 0-2.63-7.5 5 5 0 0 0-9.22 0 4 4 0 0 0-2.63 7.5c.42.18.74.57.74 1.03V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/>',
  chart:'<path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-7"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  qr:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  volume:'<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  copy:'<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  print:'<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  trash:'<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  bag:'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  wifi:'<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>',
};
export const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICONS[n] || ""}</svg>`;
export const hidratar = (raiz = document) => raiz.querySelectorAll("[data-i]").forEach(e => { e.outerHTML = ic(e.dataset.i); });
