// =====================================================================
//  QUEIROZ GESTÃO · SISTEMA DO SALÃO (um programa por plano, várias casas em cada um)
//  Tudo que é compartilhado entre cliente, garçom, cozinha e dono:
//  configuração, cardápio, banco de dados em tempo real e utilidades.
//  A casa vem do endereço (/<casa>/...). Nome, logo, cores, áreas e cardápio de cada casa ficam no
//  banco e o dono muda pelo painel, sem mexer no programa. Um conserto aqui vale para todas as casas do plano.
// =====================================================================
import PLANO from "./plano.js";
export { PLANO };

// ---------- BANCO EM TEMPO REAL ----------
// Banco das casas da Queiroz Gestão, no projeto Supabase da padaria, em tabelas e funções só deste plano
// (prefixo qs_, trocado pelo do plano na montagem). Cada linha leva a marca da casa (loja). A chave é a pública (anon).
export const SUPABASE = {
  url: "https://qpeczcshneodlxqfqtso.supabase.co",
  chave: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwZWN6Y3NobmVvZGx4cWZxdHNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyNjIzNDEsImV4cCI6MjEwOTgzODM0MX0.XTJJy9sS2KBs4CNblW6PT4OD5r0Jx30OTSUzmadDEFY",
};

// ---------- QUAL CASA ----------
// /sabor-do-espeto/?mesa=5 → casa "sabor-do-espeto". Sem casa no endereço: página de entrada do plano.
export const LOJA = (() => { const s = decodeURIComponent(location.pathname.split("/")[1] || "").toLowerCase(); return /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s) ? s : ""; })();
export const EQUIPE = /\/(garcom|cozinha|dono|equipe)(\.html)?$/.test(location.pathname);

// ---------- CORES ----------
// A equipe (garçom, cozinha, dono) usa sempre a marca da Queiroz Gestão. O cliente vê a cara da casa.
export const CORES_QUEIROZ = {
  fundo: "#0E1116", fundo2: "#161A21", fundo3: "#1E232B", fundo4: "#272D36", acento: "#FF6A3D", acento2: "#FFB199",
  tinta: "#F4EFE6", apagado: "#A9A59C", sombra: "#07090C", erro: "#FF5470", fogo: "#FF6A3D", fogoEscuro: "#D9531F",
  brasa: "#5A2414", tintaSuave: "#D9D3C7", bege: "#C2BCB0", fundoQuente: "#151920", acentoEscuro: "#D9531F",
};
const hex = h => (/^#[0-9a-f]{6}$/i.test(h || "") ? h.toUpperCase() : null);
const rgbDe = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const paraHex = c => "#" + c.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("").toUpperCase();
export const misturar = (a, b, t) => { const A = rgbDe(a), B = rgbDe(b); return paraHex(A.map((x, i) => x + (B[i] - x) * t)); };
// o dono escolhe 3 cores (fundo, destaque e texto, e se quiser a dos botões); o resto sai delas
export function paleta(c = {}) {
  const fundo = hex(c.fundo) || "#16110D", acento = hex(c.acento) || "#CC9338", tinta = hex(c.tinta) || "#F7EFE2";
  const fogo = hex(c.fogo) || hex(c.botao) || acento;
  const d = {
    fundo, fundo2: misturar(fundo, tinta, .05), fundo3: misturar(fundo, tinta, .09), fundo4: misturar(fundo, tinta, .13),
    acento, acento2: misturar(acento, tinta, .45), tinta, apagado: misturar(tinta, fundo, .3), sombra: misturar(fundo, "#000000", .45),
    erro: "#FF5470", fogo, fogoEscuro: misturar(fogo, "#000000", .18), brasa: misturar(fogo, fundo, .6),
    tintaSuave: misturar(tinta, fundo, .12), bege: misturar(tinta, fundo, .22), fundoQuente: misturar(misturar(fundo, acento, .06), tinta, .04),
    acentoEscuro: misturar(acento, "#000000", .18),
  };
  for (const k of Object.keys(d)) if (hex(c[k])) d[k] = hex(c[k]);
  return d;
}
export function aplicarCores(p) {
  const r = document.documentElement.style;
  for (const [k, v] of Object.entries(p)) r.setProperty(`--p-${k}`, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", p.fundo);
}

// ---------- CADASTRO DA CASA E CARDÁPIO (do banco) ----------
const PADRAO = {
  nome: "", subtitulo: "", cidade: "", mesas: 12,
  frase: "Peça direto da mesa,<br><em>sem esperar.</em>",
  areas: { cozinha: { nome: "Cozinha", emoji: "🍳" } },
  autoatendimento: true, primeiroPedidoComGarcom: true,
  fiscal: { ativo: false },
  fidelidade: { pontosPorReal: 1, minimo: 20, validadeDias: 90, intervaloHoras: 12, pontosPorSelo: 60, premios: [] },
  canalWhatsApp: "", instagram: "", googleAvaliar: "", whatsapp: "", videoFachada: "", fachada: "", videoReels: null,
  logo: "", logoClaro: "", icone: "", cores: {},
};
// O <head> da página já pediu (QZ_CASA). Da segunda vez em diante, abre na hora com a cópia guardada neste
// aparelho e confere o banco por trás: se o dono mudou algo, a tela se atualiza sozinha.
const CH_CASA = `qz-casa:${LOJA}`;
async function lerDaCasa() {
  if (!LOJA) return null;
  const pre = globalThis.QZ_CASA; delete globalThis.QZ_CASA;
  if (pre) try { return await pre; } catch {}
  const H = { apikey: SUPABASE.chave, Authorization: `Bearer ${SUPABASE.chave}` };
  const r = await fetch(`${SUPABASE.url}/rest/v1/qs_no?select=caminho,valor&loja=eq.${encodeURIComponent(LOJA)}&colecao=in.(casa,cardapio)&order=caminho&limit=3000`, { headers: H });
  if (!r.ok) throw new Error("banco " + r.status);
  return r.json();
}
let guardada = null;
try { guardada = LOJA ? JSON.parse(localStorage.getItem(CH_CASA)) : null; } catch {}
if (!Array.isArray(guardada) || !guardada.some(l => l.caminho === "casa/config")) guardada = null;
const fresca = lerDaCasa().then(l => { try { if (LOJA) { if (Array.isArray(l) && l.some(x => x.caminho === "casa/config")) localStorage.setItem(CH_CASA, JSON.stringify(l)); else localStorage.removeItem(CH_CASA); } } catch {} return l; });
const linhas = guardada || await fresca.catch(e => { console.warn("Não deu para ler a casa", e); return "erro"; });
const cfgBanco = Array.isArray(linhas) ? linhas.find(l => l.caminho === "casa/config")?.valor : null;
// cadastro: o que o dono gravou por cima do padrão
export const CONFIG = {
  ...structuredClone(PADRAO), ...(cfgBanco || {}), loja: LOJA, plano: PLANO.plano,
  areas: cfgBanco?.areas && Object.keys(cfgBanco.areas).length ? cfgBanco.areas : structuredClone(PADRAO.areas),
  fidelidade: { ...PADRAO.fidelidade, ...(cfgBanco?.fidelidade || {}) },
};
CONFIG.logoClaro ||= CONFIG.logo;
CONFIG.icone ||= CONFIG.logo;
export const CORES_CASA = paleta(CONFIG.cores);
export const RECURSO = PLANO.recursos; // o que este plano tem (estoque, fidelidade, promoções, delivery, nota fiscal)
// cor antes de tudo: equipe com a cor da Queiroz, cliente com a da casa (e guarda para a próxima abertura não piscar)
aplicarCores(EQUIPE ? CORES_QUEIROZ : CORES_CASA);
if (LOJA && !EQUIPE) try { localStorage.setItem(`qz-cores:${LOJA}`, JSON.stringify(CORES_CASA)); } catch {}

// casa não encontrada (ou sem casa no endereço): mostra a entrada e para por aqui
if (!cfgBanco) {
  const erro = linhas === "erro";
  document.title = "Queiroz Gestão";
  document.body.innerHTML = `<main style="font-family:system-ui,sans-serif;background:#0E1116;color:#F4EFE6;min-height:100vh;padding:32px 22px;box-sizing:border-box">
    <div style="max-width:520px;margin:auto"><img src="/img/qz-192.png" alt="" width="64" height="64" style="border-radius:16px">
    <h1 style="font-size:26px;margin:16px 0 8px">${erro ? "Sem conexão" : LOJA ? "Casa não encontrada" : "Queiroz Gestão"}</h1>
    <p style="color:#A9A59C;line-height:1.5">${erro ? "Não deu para falar com o servidor. Confira a internet e abra de novo." : LOJA ? "Confira o endereço da plaquinha ou fale com o estabelecimento." : `Plano ${PLANO.nome}. Escolha a casa:`}</p>
    <div id="qzCasas"></div></div></main>`;
  if (!LOJA && !erro) {
    const H = { apikey: SUPABASE.chave, Authorization: `Bearer ${SUPABASE.chave}` };
    const cs = await fetch(`${SUPABASE.url}/rest/v1/qs_no?select=loja,valor&caminho=eq.casa/config&order=loja`, { headers: H }).then(r => r.json()).catch(() => []);
    const e = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const bt = "display:inline-block;margin:4px 8px 4px 0;padding:10px 14px;border-radius:10px;background:#FF6A3D;color:#0E1116;text-decoration:none;font-weight:700";
    document.getElementById("qzCasas").innerHTML = cs.map(c => `<section style="background:#161A21;border-radius:16px;padding:16px;margin:12px 0"><h2 style="margin:0 0 10px;font-size:19px">${e(c.valor?.nome || c.loja)}</h2>
      <a style="${bt}" href="/${e(c.loja)}/?mesa=1">Mesa 1 (cliente)</a>${PLANO.recursos.delivery ? `<a style="${bt}" href="/${e(c.loja)}/delivery">Delivery</a>` : ""}<a style="${bt}" href="/${e(c.loja)}/garcom.html">Garçom</a><a style="${bt}" href="/${e(c.loja)}/cozinha.html">Cozinha</a><a style="${bt}" href="/${e(c.loja)}/dono.html">Dono</a></section>`).join("") || "<p>Nenhuma casa cadastrada ainda.</p>";
  }
  await new Promise(() => {}); // as telas não carregam sem casa
}

// texto do dono que aceita só <b>, <i>, <strong>, <em> e <br> (o resto aparece como texto, nunca roda como código)
export function htmlSimples(t) {
  return String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
    .replace(/&lt;(\/?)(b|i|strong|em)&gt;/gi, "<$1$2>").replace(/&lt;br\s*\/?&gt;/gi, "<br>");
}
// nome e logo da casa nas páginas: <span data-casa="nome"></span>, <img data-casa-img="logo">
export function aplicarMarca(raiz = document) {
  raiz.querySelectorAll("[data-casa]").forEach(e => { e.textContent = CONFIG[e.dataset.casa] || ""; });
  raiz.querySelectorAll("[data-casa-img]").forEach(e => { const u = CONFIG[e.dataset.casaImg]; if (u) e.src = u; else e.hidden = true; });
  raiz.querySelectorAll("[data-casa-html]").forEach(e => { e.innerHTML = htmlSimples(CONFIG[e.dataset.casaHtml]); });
  document.title = document.title.replace("__NOME__", CONFIG.nome);
  if (!EQUIPE && CONFIG.icone) {
    document.documentElement.style.setProperty("--icone-casa", `url("${CONFIG.icone.replace(/"/g, "")}")`);
    ["icone1", "icone2"].forEach(id => document.getElementById(id)?.setAttribute("href", CONFIG.icone));
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => aplicarMarca()); else aplicarMarca();

// ---------- CARDÁPIO ----------
// Vem do banco (o dono edita no painel). MENU e ITEM mudam na hora quando o dono grava.
const ordenar = (a, b) => (a.ordem ?? 9999) - (b.ordem ?? 9999) || String(a.cat).localeCompare(String(b.cat)) || String(a.nome).localeCompare(String(b.nome));
const doBanco = v => Object.entries(v || {}).map(([id, x]) => ({ id, cat: "Cardápio", desc: "", ...x, fotoBase: x.foto || undefined, videoBase: x.video || undefined })).filter(p => p.nome && typeof p.preco === "number" && !p.oculto).sort(ordenar);
export const MENU = doBanco(Object.fromEntries((Array.isArray(linhas) ? linhas : []).filter(l => l.caminho.startsWith("cardapio/")).map(l => [l.caminho.slice(9), l.valor])));
export const ITEM = Object.fromEntries(MENU.map(p => [p.id, p]));
export function trocarCardapio(v) {
  const novo = doBanco(v);
  MENU.splice(0, MENU.length, ...novo);
  Object.keys(ITEM).forEach(k => delete ITEM[k]);
  novo.forEach(p => ITEM[p.id] = p);
  aoTrocarCardapio.forEach(f => f());
}
export const aoTrocarCardapio = new Set(); // quem precisa refazer algo quando o cardápio muda (fotos do dono, telas)
// ---------- CASA MUDOU (o dono gravou no painel): vale na hora, em todas as telas abertas ----------
// Troca as cores, o nome, o logo, a abertura, as áreas e o clube de pontos sem recarregar a página.
// Os objetos (CONFIG.fidelidade, CONFIG.areas, AREAS) mudam no lugar, para quem já importou continuar vendo o novo.
export const aoTrocarCasa = new Set(); // quem precisa refazer algo quando a casa muda (abertura, clube, painéis)
let casaAplicada = JSON.stringify(cfgBanco || null);
const trocarNoLugar = (alvo, novo) => { Object.keys(alvo).forEach(k => delete alvo[k]); Object.assign(alvo, novo); };
export function aplicarCasa(cfg) {
  const j = JSON.stringify(cfg);
  if (!cfg || j === casaAplicada) return;
  casaAplicada = j;
  const { fidelidade, areas, ...resto } = cfg;
  ["logo", "logoClaro", "icone", "fachada", "videoFachada", "videoReels", "logoComNome", "canalWhatsApp", "instagram", "googleAvaliar", "frase", "subtitulo"]
    .forEach(k => { if (!(k in cfg)) delete CONFIG[k]; }); // o dono tirou (ex.: a foto da abertura)
  Object.assign(CONFIG, resto);
  trocarNoLugar(CONFIG.fidelidade, { ...PADRAO.fidelidade, ...(fidelidade || {}) });
  if (areas && Object.keys(areas).length) {
    trocarNoLugar(CONFIG.areas, areas);
    AREAS.splice(0, AREAS.length, ...Object.entries(areas).map(([id, a]) => ({ id, ...a })));
  }
  CONFIG.logoClaro ||= CONFIG.logo; CONFIG.icone ||= CONFIG.logo;
  { const p = paleta(CONFIG.cores); Object.assign(CORES_CASA, p); if (!EQUIPE) { aplicarCores(p); try { localStorage.setItem(`qz-cores:${LOJA}`, JSON.stringify(p)); } catch {} } }
  aplicarMarca();
  aoTrocarCasa.forEach(f => { try { f(); } catch (e) { console.warn(e); } });
}
// abriu com a cópia guardada: quando o banco responder, aplica o que o dono mudou desde a última vez
if (guardada) fresca.then(l => {
  if (!Array.isArray(l) || JSON.stringify(l) === JSON.stringify(guardada)) return;
  const cfg = l.find(x => x.caminho === "casa/config")?.valor;
  if (!cfg) return; // a casa saiu do banco: a próxima abertura mostra "Casa não encontrada"
  aplicarCasa(cfg);
  trocarCardapio(Object.fromEntries(l.filter(x => x.caminho.startsWith("cardapio/")).map(x => [x.caminho.slice(9), x.valor])));
}).catch(() => {});
// área de preparo de cada item (cada área tem a sua impressora)
export const areaDe = id => (CONFIG.areas[ITEM[id]?.area] ? ITEM[id].area : Object.keys(CONFIG.areas)[0]);
export const AREAS = Object.entries(CONFIG.areas).map(([id, a]) => ({ id, ...a }));
// separa os itens de um pedido por área: cada área recebe o seu pedido (e imprime na sua impressora)
export function porArea(itens) {
  const g = {};
  itens.forEach(i => (g[areaDe(i.id)] ||= []).push(i));
  return g;
}
// comandas de uma mesa: cada celular tem a sua (chave do clube de pontos); "mesa" = sem nome, lançado pelo garçom
export function comandasDaMesa(pedidos, mesa) {
  const g = {};
  comandaDaMesa(pedidos, mesa).forEach(p => {
    const k = p.comanda || "mesa";
    const c = (g[k] ||= { k, nome: p.cliente || "Mesa (sem nome)", final: p.final || "", pedidos: [], total: 0, desde: p.criado });
    c.pedidos.push(p); c.total += totalPedido(p); c.desde = Math.min(c.desde, p.criado);
    if (p.cliente && c.nome.startsWith("Mesa")) { c.nome = p.cliente; c.final = p.final || c.final; }
  });
  return Object.values(g).sort((a, b) => a.desde - b.desde);
}
// miniatura do prato: a foto, ou o emoji quando ainda não tem foto
export const mini = p => p?.foto ? `<img src="${p.foto}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">` : (p?.emoji || "🍢");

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

// ---------- sessão da equipe e segredo do cartão deste celular ----------
// A equipe entra com o PIN e o servidor devolve uma sessão (token). Sem ela, o banco só deixa
// o cliente criar pedido, chamado e solicitação novos. O token vai junto nas funções abaixo.
let TOKEN = null, aoTrocarSessao = null;
// trocou a sessão (entrou ou saiu): as telas buscam de novo o que só a equipe pode ler
export const definirSessao = t => { const antes = TOKEN; TOKEN = t || null; if (antes !== TOKEN) aoTrocarSessao?.(); };
// o cliente na mesa lê só o que é da mesa dele (número que veio no link, ex.: ?mesa=5&t=código)
const MESA_DO_LINK = (() => { try { const m = (new URLSearchParams(location.search).get("mesa") || "").replace(/\D/g, "").slice(0, 3); return m && +m > 0 ? String(+m) : null; } catch { return null; } })();
// código da plaquinha (t): prova que o celular leu o QR/NFC da mesa. Fica guardado para a mesma mesa nesta casa.
export const MESA_T = (() => {
  if (!MESA_DO_LINK || EQUIPE) return null;
  const ch = `qz-mt:${LOJA}:${MESA_DO_LINK}`;
  try {
    const t = (new URLSearchParams(location.search).get("t") || "").toLowerCase();
    if (/^[a-f0-9]{16}$/.test(t)) { localStorage.setItem(ch, t); return t; }
    const g = localStorage.getItem(ch); return /^[a-f0-9]{16}$/.test(g || "") ? g : null;
  } catch { return null; }
})();
// recibo deste celular: um código aleatório que vai junto de cada pedido e chamado. O banco guarda só o embaralhado
// e, sem o código da plaquinha, o celular só enxerga o que ele mesmo mandou.
export const RECIBO = (() => {
  const ch = `qz-rc:${LOJA}`;
  try {
    let r = localStorage.getItem(ch);
    if (!/^[a-f0-9]{32}$/.test(r || "")) { r = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem(ch, r); }
    return r;
  } catch { return [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join(""); }
})();
// o que vai junto nas leituras protegidas quando não é a equipe
const DE_FORA = () => (TOKEN ? {} : { ...(MESA_DO_LINK ? { p_mesa: MESA_DO_LINK } : {}), ...(MESA_T ? { p_mt: MESA_T } : {}), p_rc: RECIBO });
const COM_TOKEN = new Set(["qs_gravar", "qs_salvar_pessoa", "qs_aviso_gravar", "qs_fiscal_ler", "qs_fiscal_gravar", "qs_vitrine_chave",
  "qs_vitrine_gravar", "qs_midia_gravar", "qs_ler_cartao", "qs_nomes", "qs_resgatar",
  "qs_estoque_baixo", "qs_estoque_ler", "qs_estoque_salvar", "qs_estoque_mexer", "qs_estoque_apagar", "qs_entregas",
  "qs_ler", "qs_trocar_meu_pin", "qs_impressora_chave", "qs_mesas_links", "qs_vitrine_pedir", "qs_cartao_apagar"]);
// cartão do clube guardado neste celular: { k, s, nome, final } (s = segredo que só este celular tem)
export const cartaoLocal = () => { try { const c = JSON.parse(localStorage.getItem(`unlock-fid:${CONFIG.loja}`)); return c && c.k && c.s ? c : null; } catch { return null; } };

// ---------- mensagem de erro sempre em português ----------
// As regras do banco já respondem em português (ex.: "sem permissão", "item esgotado"). O que vem em inglês
// (do servidor ou do navegador) vira uma frase simples, para ninguém ver "Failed to fetch" ou "JWT expired".
export function emPortugues(msg, status) {
  const m = String(msg || "");
  if (/[áéíóúâêôãõç]/i.test(m) || /\b(sem|de|do|da|novo|errado|abra|entre|diga|escolha|muitos|celular|nome|item|pedido|mesa|loja|comanda|PIN)\b/.test(m)) return m;
  if (/fetch|network|load failed|offline/i.test(m)) return "sem internet agora, confira a conexão e tente de novo";
  if (/jwt|token|session|expired/i.test(m) || status === 401) return "sua entrada venceu, entre de novo com o PIN";
  if (/permission|not allowed|denied|forbidden/i.test(m) || status === 403) return "sem permissão";
  if (/duplicate|already exists|unique/i.test(m)) return "isso já foi enviado";
  if (/timeout|timed out/i.test(m)) return "internet lenta, tente de novo";
  if (/too many|rate limit/i.test(m) || status === 429) return "muitos pedidos agora, tente de novo em alguns minutos";
  return "o servidor não respondeu direito, tente de novo";
}

// ---------- cliente leve do Supabase (no lugar da biblioteca de 220 KB) ----------
// Só o que o sistema usa: ler a tabela, chamar as funções (RPC) e ouvir as mudanças em tempo real.
export function clienteLeve(cfg) {
  const H = { apikey: cfg.chave, Authorization: `Bearer ${cfg.chave}` };
  const resposta = async r => {
    const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch { d = t; }
    return r.ok ? { data: d, error: null } : { data: null, error: { message: emPortugues((d && (d.message || d.error || d.msg)) || r.statusText || "erro", r.status) } };
  };
  const falha = e => ({ data: null, error: { message: e?.name === "TimeoutError" || e?.name === "AbortError" ? "internet lenta, tente de novo" : "sem internet agora, confira a conexão e tente de novo" } });
  // internet ruim: desiste em 15 s em vez de deixar a tela esperando para sempre
  const prazo = () => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(15e3) } : {});
  return {
    url: cfg.url, H,
    rpc: (fn, args) => fetch(`${cfg.url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...H, "Content-Type": "application/json" },
      body: JSON.stringify({ ...(args || {}), ...(TOKEN && COM_TOKEN.has(fn) ? { p_token: TOKEN } : {}) }), ...prazo() }).then(resposta, falha),
    get: caminho => fetch(`${cfg.url}/rest/v1/${caminho}`, { headers: H, ...prazo() }).then(resposta, falha),
    // tempo real (Phoenix/Supabase Realtime): reconecta sozinho e avisa a cada (re)conexão
    // tabelas: [{ tabela, filtro }] (cada evento chega com o nome da tabela)
    ouvir(topico, tabelas, aoMudar, aoConectar) {
      const url = cfg.url.replace(/^http/, "ws") + `/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.chave)}&vsn=1.0.0`;
      let ws = null, ref = 0, hb = null, espera = 1000, joinRef = null, ultimaMsg = 0, proxima = null;
      const agendar = ms => { clearTimeout(proxima); proxima = setTimeout(abrir, ms); };
      // conexão que parou de responder: larga ela (sem esperar o navegador perceber) e abre outra na hora
      const matar = () => { const velho = ws; clearInterval(hb); if (velho) { velho.onclose = velho.onerror = velho.onmessage = null; try { velho.close(); } catch {} }
        conexao(false); espera = 1000; agendar(500); };
      const abrir = () => {
        clearTimeout(proxima); proxima = null;
        try { ws = new WebSocket(url); } catch { agendar(espera); return; }
        ultimaMsg = Date.now();
        ws.onopen = () => {
          joinRef = String(++ref);
          ws.send(JSON.stringify({ topic: `realtime:${topico}`, event: "phx_join", ref: joinRef, join_ref: joinRef,
            payload: { config: { broadcast: { ack: false, self: false }, presence: { key: "" }, postgres_changes: tabelas.map(t => ({ event: "*", schema: "public", table: t.tabela, filter: t.filtro })), private: false }, access_token: cfg.chave } }));
          clearInterval(hb);
          hb = setInterval(() => {
            // o servidor responde cada batida: 60 s sem nada = conexão morta (Wi-Fi caiu sem avisar). Fecha e abre de novo.
            if (Date.now() - ultimaMsg > 60e3) { matar(); return; }
            if (ws.readyState === 1) ws.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(++ref) }));
          }, 20e3);
        };
        ws.onmessage = m => {
          ultimaMsg = Date.now();
          let d; try { d = JSON.parse(m.data); } catch { return; }
          if (d.event === "phx_reply" && d.ref === joinRef) { if (d.payload?.status === "ok") { espera = 1000; conexao(true); aoConectar?.(); } else console.warn("Tempo real recusou", d.payload); }
          else if (d.event === "postgres_changes" && d.payload?.data) { const x = d.payload.data; aoMudar({ eventType: x.type, new: x.record, old: x.old_record, tabela: x.table }); }
        };
        const fechou = ws;
        ws.onclose = () => { clearInterval(hb); if (ws !== fechou) return; conexao(false); agendar(espera); espera = Math.min(espera * 2, 15e3); };
        ws.onerror = () => { try { ws.close(); } catch {} };
      };
      abrir();
      // celular voltou da tela apagada: se a conexão caiu, tenta de novo na hora
      const reabrirJa = () => { if (ws && ws.readyState > 1) { espera = 1000; abrir(); } else if (ws && Date.now() - ultimaMsg > 45e3) matar(); };
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reabrirJa(); });
      addEventListener("online", reabrirJa);
      addEventListener("offline", () => conexao(false));
    },
  };
}
// tira os null de dentro dos objetos (o Firebase fazia isso sozinho)
const limpar = v => {
  if (Array.isArray(v)) return v.map(limpar);
  if (v && typeof v === "object") { const o = {}; for (const [k, x] of Object.entries(v)) if (x != null) o[k] = limpar(x); return o; }
  return v;
};
// grava val no caminho dentro de obj (cria os níveis que faltam; null apaga)
const jset = (obj, path, val) => {
  const o = obj && typeof obj === "object" && !Array.isArray(obj) ? { ...obj } : {};
  const [k, ...resto] = path;
  if (!resto.length) { if (val == null) delete o[k]; else o[k] = val; return o; }
  const f = jset(o[k], resto, val);
  if (Object.keys(f).length) o[k] = f; else delete o[k];
  return o;
};

async function bancoSupabase(cfg) {
  const sb = clienteLeve(cfg);
  const L = CONFIG.loja;
  const cache = new Map();      // coleção -> Map(chave -> { v, t })
  const carregando = new Map(); // coleção -> Promise (com a fila de eventos que chegaram durante a carga)
  const ouvintes = new Set();   // { segs, cb, ultimo }

  const valorDe = segs => {
    const col = cache.get(segs[0]); if (!col) return null;
    if (segs.length === 1) { if (!col.size) return null; const o = {}; for (const [k, x] of col) o[k] = x.v; return o; }
    let v = col.get(segs[1])?.v;
    for (const k of segs.slice(2)) v = v == null ? undefined : v[k];
    return v ?? null;
  };
  // O que todo mundo lê não tem o final do celular e leva só o primeiro nome.
  // A equipe (com sessão) recebe o nome completo e o final pelo servidor; o cliente vê o próprio.
  const COM_NOME = ["pedidos", "chamados", "solicitacoes", "fidmesa"];
  const nomes = new Map(), pedidosNome = new Set();
  let buscaNomes = null;
  const poe = (o, k, campoNome) => { const n = nomes.get(k) || (cartaoLocal()?.k === k ? cartaoLocal() : null); if (n && o) { if (n.nome) o[campoNome] = n.nome; if (n.final) o.final = n.final; } };
  const enriquecer = (col, segs, v) => {
    if (!COM_NOME.includes(col) || v == null || typeof v !== "object") return v;
    v = clone(v);
    const linhaCom = r => { if (!r || typeof r !== "object") return; if (col === "fidmesa") Object.entries(r).forEach(([k, e]) => poe(e, k, "nome")); else if (r.comanda) poe(r, r.comanda, "cliente"); };
    if (segs.length === 1) Object.values(v).forEach(linhaCom); else if (segs.length === 2) linhaCom(v);
    else if (col === "fidmesa" && segs.length === 3) poe(v, segs[2], "nome");
    return v;
  };
  function faltamNomes() {
    if (!TOKEN || buscaNomes) return;
    const ks = new Set();
    for (const col of COM_NOME) for (const [k, x] of cache.get(col) || []) {
      if (col === "fidmesa") Object.keys(x.v || {}).forEach(c => ks.add(c)); else if (x.v?.comanda) ks.add(x.v.comanda);
    }
    const novos = [...ks].filter(k => /^[0-9a-f]{32}$/.test(k) && !nomes.has(k) && !pedidosNome.has(k));
    if (!novos.length) return;
    novos.forEach(k => pedidosNome.add(k));
    buscaNomes = setTimeout(async () => {
      const { data } = await sb.rpc("qs_nomes", { p_loja: L, p_ks: novos.slice(0, 300) });
      Object.entries(data || {}).forEach(([k, n]) => nomes.set(k, n));
      buscaNomes = null;
      COM_NOME.forEach(avisar); faltamNomes();
    }, 150);
  }
  const avisar = colecao => { faltamNomes(); ouvintes.forEach(o => {
    if (o.segs[0] !== colecao) return;
    const v = enriquecer(colecao, o.segs, valorDe(o.segs)), j = JSON.stringify(v);
    if (j === o.ultimo) return; o.ultimo = j; o.cb(clone(v));
  }); };
  const linha = (col, k, row) => { const c = cache.get(col); if (!c) return; if (row) c.set(k, { v: row.valor, t: row.atualizado }); else c.delete(k); };
  // Pedidos, chamados, solicitações, contas e quem está na mesa não vêm pelo tempo real: chega só o aviso
  // "mudou tal caminho" (tabela qs_sinal) e a tela busca de novo pela qs_ler, que confere quem pode ver.
  const PROTEGIDAS = new Set(["pedidos", "chamados", "solicitacoes", "fidmesa", "contas"]);
  let tBusca = 0;
  // o aviso agora diz só a coleção e a mesa ("pedidos/5", "pedidos/Delivery", "contas/_"), sem o número do pedido:
  // a tela relê a coleção inteira pela qs_ler (que confere quem pode ver cada linha)
  const releituras = new Set();
  function avisoDeMudanca(caminho) {
    const [col, grupo] = caminho.split("/");
    if (!PROTEGIDAS.has(col) || (!cache.has(col) && !carregando.has(col))) return;
    if (!TOKEN && grupo !== "_" && grupo !== MESA_DO_LINK && grupo !== "Delivery") return; // mesa dos outros: nada a buscar
    releituras.add(col);
    clearTimeout(tBusca); tBusca = setTimeout(reler, 150);
  }
  async function reler() {
    const cols = [...releituras]; releituras.clear();
    for (const col of cols) {
      if (carregando.has(col)) await carregando.get(col).p.catch(() => {});
      if (!cache.has(col)) continue;
      const mapa = new Map();
      try {
        for (let de = 0; ; de += 1000) {
          const { data, error } = await sb.rpc("qs_ler", { p_loja: L, p_col: col, p_offset: de, ...(desde(col) ? { p_desde: desde(col) } : {}), ...DE_FORA() });
          if (error || !Array.isArray(data)) throw error || new Error("leitura");
          data.forEach(r => mapa.set(r.caminho.slice(col.length + 1), { v: r.valor, t: r.atualizado }));
          if (data.length < 1000) break;
        }
      } catch { continue; }
      cache.set(col, mapa); avisar(col);
    }
  }
  function aoMudar(ev) {
    if (/_sinal$/.test(ev.tabela || "")) { const c = (ev.new || ev.old || {}).caminho; if (c) avisoDeMudanca(c); return; }
    const row = ev.eventType === "DELETE" ? null : ev.new;
    const caminho = (row || ev.old || {}).caminho; if (!caminho) return;
    const i = caminho.indexOf("/"), col = caminho.slice(0, i), k = caminho.slice(i + 1);
    if (carregando.has(col)) { carregando.get(col).fila.push(ev); return; }
    if (!cache.has(col)) return;
    linha(col, k, row); avisar(col);
  }
  async function carregar(col) {
    if (cache.has(col)) return;
    if (carregando.has(col)) return carregando.get(col).p;
    const fila = [];
    const p = (async () => {
      const mapa = new Map();
      // a página pode já ter pedido esta coleção no começo do carregamento (SE_PRE, no <head>): aproveita a resposta
      const pre = await globalThis.SE_PRE?.[col]; if (globalThis.SE_PRE) delete globalThis.SE_PRE[col];
      for (let de = 0; ; de += 1000) {
        const { data, error } = de === 0 && Array.isArray(pre) ? { data: pre, error: null }
          : PROTEGIDAS.has(col) ? await sb.rpc("qs_ler", { p_loja: L, p_col: col, p_offset: de, ...(desde(col) ? { p_desde: desde(col) } : {}), ...DE_FORA() })
          : await sb.get(`qs_no?select=caminho,valor,atualizado&loja=eq.${encodeURIComponent(L)}&colecao=eq.${encodeURIComponent(col)}${recorte(col)}&order=caminho&offset=${de}&limit=1000`);
        // se o banco não entender o recorte, carrega do jeito antigo (tudo) em vez de deixar a tela vazia
        if (error && !PROTEGIDAS.has(col) && recorte(col) && !semRecorte.has(col)) { console.warn("Recorte recusado, carregando tudo", error); semRecorte.add(col); mapa.clear(); de = -1000; continue; }
        if (error) throw error;
        data.forEach(r => mapa.set(r.caminho.slice(col.length + 1), { v: r.valor, t: r.atualizado }));
        if (data.length < 1000) break;
      }
      cache.set(col, mapa); carregando.delete(col);
      // eventos que chegaram enquanto carregava: aplica os mais novos que a foto
      for (const ev of fila) {
        const row = ev.eventType === "DELETE" ? null : ev.new, cam = (row || ev.old).caminho, k = cam.slice(col.length + 1);
        if (row && (mapa.get(k)?.t || 0) > row.atualizado) continue;
        linha(col, k, row);
      }
    })();
    carregando.set(col, { p, fila });
    try { await p; } catch (e) { carregando.delete(col); throw e; }
  }
  // O que cada tela precisa: pedidos abertos e os das últimas 36 h, chamados e solicitações das últimas 36 h,
  // contas dos últimos 8 dias (o painel do dono mostra a semana). Sem isso, todo celular baixava o histórico inteiro
  // a cada vez que abria, e o sistema ia ficando lento (e gastando o limite do banco) com o passar dos meses.
  const semRecorte = new Set();
  function recorte(col) {
    if (semRecorte.has(col)) return "";
    const h = ms => Date.now() - ms;
    if (col === "pedidos") return `&or=(atualizado.gte.${h(36 * 3600e3)},valor->>pago.eq.false)`;
    if (col === "chamados" || col === "solicitacoes") return `&atualizado=gte.${h(36 * 3600e3)}`;
    if (col === "contas") return `&atualizado=gte.${h(8 * 864e5)}`;
    return "";
  }
  // recarrega uma coleção (depois de um erro de gravação, para desfazer o que foi mostrado antes da hora)
  const recarregar = async col => { cache.delete(col); await carregar(col).catch(() => {}); avisar(col); };
  // a partir de quando cada coleção protegida é lida (o mesmo recorte de cima, do lado do servidor)
  function desde(col) {
    const h = ms => Date.now() - ms;
    if (col === "pedidos" || col === "chamados" || col === "solicitacoes") return h(36 * 3600e3);
    if (col === "contas") return h(8 * 864e5);
    return null;
  }
  // entrou ou saiu da equipe: lê de novo o que a tela está mostrando (antes podia ter vindo vazio ou recusado)
  aoTrocarSessao = () => new Set([...ouvintes].map(o => o.segs[0]).filter(c => PROTEGIDAS.has(c))).forEach(recarregar);

  // tempo real em segundo plano: a tela abre na hora, sem esperar a conexão.
  // A cada (re)conexão relê o que já estava aberto, para não perder nada que mudou no meio.
  sb.ouvir(`se:${L}`, [{ tabela: "qs_no", filtro: `loja=eq.${L}` }, { tabela: "qs_sinal", filtro: `loja=eq.${L}` }], aoMudar, () => [...cache.keys()].forEach(recarregar));

  // caminhos que no Firebase ficavam fora da loja ("/cartoes/<loja>/k", "/avisos/...", "/entradas/...")
  const fora = cam => { const m = /^\/(\w+)\/[^/]+\/?(.*)$/.exec(cam || ""); return m ? { tipo: m[1], resto: m[2] } : null; };
  const rel = cam => { const f = fora(cam); return f ? (f.tipo === "cartoes" ? `cartoes/${f.resto}` : null) : String(cam).replace(/^\/+/, ""); };

  // cartão fidelidade: só se lê pela chave (ninguém lista todos); atualiza a cada 15 s e depois de gravar
  const cartoes = new Map(); // k -> Set(cb)
  async function lerCartao(k) {
    const meu = cartaoLocal();
    const { data } = await sb.rpc("qs_ler_cartao", { p_loja: L, p_k: k, ...(meu?.k === k ? { p_s: meu.s } : {}) });
    cartoes.get(k)?.forEach(cb => cb(clone(data ?? null)));
  }

  // aplica na tela antes de o banco confirmar (igual o Firebase fazia)
  function local(ops) {
    const mexeu = new Set();
    for (const { c, v } of ops) {
      const segs = c.split("/"), col = cache.get(segs[0]); if (!col) continue;
      mexeu.add(segs[0]);
      if (segs.length === 1) { col.clear(); if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) col.set(k, { v: x, t: Date.now() }); }
      else if (segs.length === 2) { if (v == null) col.delete(segs[1]); else col.set(segs[1], { v, t: Date.now() }); }
      else { const n = jset(col.get(segs[1])?.v, segs.slice(2), v); if (Object.keys(n).length) col.set(segs[1], { v: n, t: Date.now() }); else col.delete(segs[1]); }
    }
    mexeu.forEach(avisar);
    return mexeu;
  }
  async function gravar(ops) {
    // pedido/chamado do cliente na própria comanda: vai junto o segredo deste celular (o servidor confere e não guarda)
    const meu = !TOKEN && cartaoLocal();
    ops = ops.map(o => ({ c: o.c, v: o.v == null ? null : limpar(meu && o.v.comanda === meu.k ? { ...o.v, s: meu.s } : o.v),
      ...(TOKEN ? {} : { rc: RECIBO, ...(MESA_T ? { mt: MESA_T } : {}) }) }));
    const mexeu = local(ops.map(o => ({ c: o.c, v: o.v && o.v.s ? (({ s, ...r }) => r)(o.v) : o.v })));
    const { error } = await sb.rpc("qs_gravar", { p_loja: L, p_ops: ops });
    if (error) { mexeu.forEach(recarregar); throw new Error(error.message); }
    ops.filter(o => o.c.startsWith("cartoes/")).forEach(o => lerCartao(o.c.split("/")[1]));
  }
  const juntar = (cam, k) => `${cam.replace(/\/+$/, "")}/${k}`;

  return {
    modo: "online",
    sb, // cliente do Supabase (fotos e vídeos do cardápio)
    // equipe: confere o PIN no servidor e recebe a sessão
    async entrar(uid, tela, pin) {
      const { data, error } = await sb.rpc("qs_entrar", { p_loja: L, p_uid: uid, p_tela: tela, p_pin: String(pin) });
      if (error) return { erro: "rede" };
      return data || { erro: "pin" };
    },
    async sair(token) { if (token) await sb.rpc("qs_sair", { p_loja: L, p_token: token }).catch(() => {}); },
    on(cam, cb) {
      const f = fora(cam);
      if (f?.tipo === "cartoes") {
        const k = f.resto; if (!cartoes.has(k)) cartoes.set(k, new Set());
        cartoes.get(k).add(cb); lerCartao(k);
        const iv = setInterval(() => lerCartao(k), 15e3);
        return () => { clearInterval(iv); cartoes.get(k)?.delete(cb); };
      }
      if (f) { cb(null); return () => {}; } // segredos/entradas/avisos: ninguém lê
      const o = { segs: rel(cam).split("/").filter(Boolean), cb, ultimo: undefined };
      ouvintes.add(o);
      carregar(o.segs[0]).then(() => { if (!ouvintes.has(o)) return; faltamNomes(); const v = enriquecer(o.segs[0], o.segs, valorDe(o.segs)); o.ultimo = JSON.stringify(v); cb(clone(v)); })
        .catch(e => { console.warn("Não deu para ler", cam, e); if (TOKEN && PROTEGIDAS.has(o.segs[0]) && /permiss/.test(e?.message || "")) dispatchEvent(new Event("sessao-recusada")); });
      return () => ouvintes.delete(o);
    },
    // grava várias de uma vez, numa operação só no banco: ou vai tudo, ou nada (sem pedido pela metade)
    async lote(lista) {
      await gravar(lista.map(({ c, v }) => ({ c: rel(c), v: v ?? null })));
      lista.forEach(({ c, v }) => { const r = rel(c), i = r.indexOf("/"), col = r.slice(0, i), id = r.slice(i + 1);
        if (v && AVISA.includes(col) && !id.includes("/")) avisarCelulares(col, id); });
    },
    async add(cam, obj) {
      const id = novoId();
      await gravar([{ c: juntar(rel(cam), id), v: obj }]);
      if (AVISA.includes(rel(cam))) avisarCelulares(rel(cam), id);
      return id;
    },
    async set(cam, val) {
      const f = fora(cam);
      if (f?.tipo === "avisos") { const { error } = await sb.rpc("qs_aviso_gravar", { p_loja: L, p_id: f.resto, p_valor: val ?? null }); if (error) throw new Error(error.message); return; }
      await gravar([{ c: rel(cam), v: val ?? null }]);
    },
    async patch(cam, obj) {
      if (cam === "/") { // equipe: nome + PIN juntos, conferidos pelo PIN do dono
        const kSeg = Object.keys(obj).find(k => k.startsWith("segredos/")), kPub = Object.keys(obj).find(k => k.includes("/equipe/"));
        const uid = kSeg.split("/").pop();
        const { error } = await sb.rpc("qs_salvar_pessoa", { p_loja: L, p_uid: uid, p_seg: limpar(obj[kSeg]), p_pub: obj[kPub] ? limpar(obj[kPub]) : null });
        if (error) throw new Error(error.message);
        return;
      }
      const base = rel(cam);
      await gravar(Object.entries(obj).map(([k, v]) => ({ c: juntar(base, k), v })));
      const m = /^pedidos\/([^/]+)$/.exec(base); if (m && obj.status === "pronto") avisarCelulares("pronto", m[1]);
    },
    async del(cam) {
      const f = fora(cam);
      if (f?.tipo === "entradas") return;
      if (f?.tipo === "avisos") { await sb.rpc("qs_aviso_gravar", { p_loja: L, p_id: f.resto, p_valor: null }); return; }
      await gravar([{ c: rel(cam), v: null }]);
    },
  };
}
// chamado, pedido para aprovar, pedido para a cozinha e pedido pronto: avisa os celulares da equipe
// que ligaram as notificações (o servidor confere no banco antes de mandar)
const AVISA = ["chamados", "solicitacoes", "pedidos"];
export function avisarCelulares(tipo, id) {
  fetch("api/avisar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loja: CONFIG.loja, tipo, id }), keepalive: true }).catch(() => {});
}
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
export { novoId };

// ---------- AVISO DE SEM INTERNET ----------
// Aparece depois de 6 s sem conexão (para não piscar à toa) e some sozinho quando volta.
// Na equipe avisa que os pedidos novos não estão chegando; no cliente, que o pedido só vai quando voltar.
let conectado = true, tFaixa = null;
export const estaConectado = () => conectado && navigator.onLine !== false;
function conexao(ok) {
  if (ok === conectado) return;
  conectado = ok;
  clearTimeout(tFaixa);
  if (ok) { document.getElementById("semNet")?.remove(); document.dispatchEvent(new Event("conexao")); return; }
  tFaixa = setTimeout(() => {
    if (conectado || document.getElementById("semNet")) return;
    const equipe = /garcom|cozinha|dono|equipe/.test(location.pathname);
    const d = document.createElement("div");
    d.id = "semNet"; d.setAttribute("role", "alert");
    d.textContent = equipe ? "Sem internet neste aparelho. Pedidos e chamados novos não estão chegando aqui." : "Sem internet. Seu pedido só vai quando a conexão voltar.";
    d.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483001;background:#C62828;color:#fff;font:700 14px/1.3 Figtree,system-ui,sans-serif;text-align:center;padding:calc(env(safe-area-inset-top) + 10px) 14px 10px";
    document.body.appendChild(d);
    document.dispatchEvent(new Event("conexao"));
  }, 6000);
}

// ?local=1 no endereço liga o modo local neste navegador (para testar sem mexer no banco real); ?local=0 desliga
const pLocal = new URLSearchParams(location.search).get("local");
if (pLocal === "1") localStorage.setItem("unlock-modo-local", "1");
if (pLocal === "0") localStorage.removeItem("unlock-modo-local");
const forcarLocal = localStorage.getItem("unlock-modo-local") === "1";

export const db = SUPABASE && !forcarLocal ? await bancoSupabase(SUPABASE).catch(e => { console.warn("Banco online falhou, usando modo local", e); return bancoLocal(); }) : bancoLocal();
// o dono mudou a cara da casa, as áreas ou o clube: chega pelo tempo real e entra na hora (e fica guardado para a próxima abertura)
if (LOJA) db.on("casa/config", v => {
  if (!v) return;
  aplicarCasa(v);
  try { const l = JSON.parse(localStorage.getItem(CH_CASA)); if (Array.isArray(l)) { const r = l.find(x => x.caminho === "casa/config"); if (r) { r.valor = v; localStorage.setItem(CH_CASA, JSON.stringify(l)); } } } catch {}
});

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
  camera:'<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.5"/>',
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
  pencil:'<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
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
