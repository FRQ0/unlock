// =====================================================================
//  ESTOQUE · SUSHI HÖUZE (Queiroz Gestão) · tela
//  Lê o cardápio e as contas fechadas do sistema do Sushi Höuze (Supabase, tabela sh_no, só leitura).
//  Fica dentro do painel do dono e do gerente (dono.html → Estoque) e também no link antigo.
//  O estoque fica no banco da Queiroz Gestão (Supabase, tabelas est_*), então
//  vale igual em qualquer celular. Conta fechada no salão desconta o estoque
//  pela ficha do prato, uma vez só. Sem internet, cai para "só neste aparelho".
// =====================================================================
import * as L from "./logica.js";
import { dadosExemplo } from "./exemplo.js";

// dentro do sistema das mesas (…/estoque/) o cardápio está na pasta de cima; no link antigo, no endereço do sistema
const SITE = /^sushi-houze-estoque/.test(location.hostname) ? "https://sushi-houze-cardapio.vercel.app/" : new URL("../", location.href).href;

// banco do estoque: tabelas est_* no Supabase (ver supabase/estoque.sql). Chave pública (anon): só lê e chama as funções.
const SUPA = {
  url: "https://qpeczcshneodlxqfqtso.supabase.co",
  chave: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwZWN6Y3NobmVvZGx4cWZxdHNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyNjIzNDEsImV4cCI6MjEwOTgzODM0MX0.XTJJy9sS2KBs4CNblW6PT4OD5r0Jx30OTSUzmadDEFY",
};
const LOJA = new URLSearchParams(location.search).get("loja") === "teste" ? "teste" : "sushihouse";
// loja do salão no banco do sistema das mesas (a versão de teste lê a loja de teste)
const SALAO = LOJA === "teste" ? "sushihouse-teste" : "sushihouse";
const CHAVE = "qg-estoque:sushihouse";
const CHAVE_SESSAO = "qg-estoque-sessao:" + LOJA;
let token = localStorage.getItem(CHAVE_SESSAO) || "";
const BEBIDAS = new Set(["Bebidas", "Drinks", "Cervejas", "Vinhos", "Doses"]);

const tempo = (ms) => new Promise((_, n) => setTimeout(() => n(new Error("tempo")), ms));
let MENU, fonteMenu = "ao vivo";
try { MENU = (await Promise.race([import(SITE + "cardapio-dados.js"), tempo(6000)])).default; }
catch { MENU = (await import("./cardapio-dados.js")).default; fonteMenu = "cópia"; }
const ITEM = Object.fromEntries(MENU.map(p => [p.id, p]));
const CATS = [...new Set(MENU.map(p => p.cat))];
const nomePrato = id => { const p = ITEM[id]; if (!p) return "Prato fora do cardápio"; return ["Niguiri", "Hossomaki", "Sashimi"].includes(p.cat) && !p.nome.toLowerCase().includes(p.cat.toLowerCase()) ? `${p.cat} ${p.nome.toLowerCase()}` : p.nome; };
const foto = id => { const p = ITEM[id]; return p?.foto ? `<img src="${SITE}${p.foto}" alt="" loading="lazy">` : (p?.emoji || "🍣"); };
const ehBebida = id => BEBIDAS.has(ITEM[id]?.cat);
const qtosTxt = (id, n) => ehBebida(id) ? (n === 1 ? "1 unidade" : `${n} unidades`) : L.pratosTxt(n);
const qtosCurto = (id, n) => ehBebida(id) ? (n === 1 ? "unid." : "unids.") : (n === 1 ? "prato" : "pratos");

// ---------- estado e banco ----------
let S = L.estadoVazio(), carregado = false, modo = "conectando", fb = null, sb = null, fotoAnt = {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ins = id => S.insumos[id];
const nomeIns = id => ins(id)?.nome || "Insumo apagado";
const qtd = id => L.qtdDe(S, id);

// grava uma mudança: no banco (todo celular vê) ou só aqui
async function gravar(patch) {
  if (!patch) return false;
  if (modo === "banco") {
    const { error } = await sb.rpc("est_gravar", { p_loja: LOJA, p_token: token, p_ops: paraOps(patch) });
    if (error) { console.warn(error); if (!sessaoCaiu(error)) toast("Não consegui salvar. Confira a internet e tente de novo."); return false; }
    // lê de novo do banco (assim uma soma nunca conta duas vezes)
    try { recarregar(await lerTudo()); } catch (e) { console.warn(e); L.aplicar(S, patch); }
    completar(); mudou();
    return true;
  }
  L.aplicar(S, patch); completar(); salvarLocal(); mudou(); return true;
}
function completar() { for (const k of ["insumos", "fichas", "movs"]) S[k] ??= {}; S.cfg = { alerta: 2, ligado: true, ligadoEm: 0, ...(S.cfg || {}) }; }
function salvarLocal() { localStorage.setItem(CHAVE, JSON.stringify(S)); }
function carregarLocal() {
  let x; try { x = JSON.parse(localStorage.getItem(CHAVE)); } catch {}
  if (!x || !x.insumos) x = dadosExemplo();
  if (Array.isArray(x.movs)) x.movs = Object.fromEntries(x.movs.map(({ id, ...m }) => [id || L.novoId(), m])); // formato antigo
  x.vistos ??= {};
  S = x; salvarLocal();
}

// toda vez que o estoque muda (aqui ou em outro celular): redesenha e avisa o que entrou em alerta
function mudou() {
  if (!carregado) return;
  const alertas = L.novosAlertas(S, fotoAnt);
  fotoAnt = L.foto(S);
  desenhar();
  if (alertas.length) mostrarAlertas(alertas);
  processarFila();
}

// patch { caminho: valor | {$inc} } → lista de operações para o banco
const paraOps = patch => Object.entries(patch).map(([c, v]) => v && typeof v === "object" && "$inc" in v ? { c, inc: v.$inc } : { c, v: v ?? null });

// linhas do banco (insumos/x, fichas/x, movs/x, cfg/x) → árvore S
function montar(linhas) {
  const T = { insumos: {}, fichas: {}, movs: {}, cfg: {} };
  for (const r of linhas) { const [col, k] = r.caminho.split("/"); if (T[col] && k) T[col][k] = r.valor; }
  T.cfg = { alerta: 2, ligado: true, ligadoEm: 0, ...T.cfg };
  return T;
}
async function lerTudo() {
  const { data, error } = await sb.rpc("est_ler", { p_loja: LOJA, p_token: token });
  if (error) throw error;
  return data || [];
}
function recarregar(linhas) {
  const T = montar(linhas);
  S.insumos = T.insumos; S.fichas = T.fichas; S.movs = T.movs; S.cfg = T.cfg;
}

async function conectarSupabase() {
  const { createClient } = await Promise.race([import("https://esm.sh/@supabase/supabase-js@2.49.4"), tempo(9000)]);
  sb = createClient(SUPA.url, SUPA.chave, { auth: { persistSession: false } });
  // sem PIN, o banco não mostra nem muda nada
  let linhas = null;
  if (token) {
    try { linhas = await Promise.race([lerTudo(), tempo(9000)]); }
    catch (e) { if (!/sessao/.test(e?.message || "")) throw e; token = ""; localStorage.removeItem(CHAVE_SESSAO); }
  }
  if (!linhas) { const r = await pedirPin(); linhas = await lerTudo(); if (r.inicial) setTimeout(() => folhaPin(true), 600); }
  // primeira vez: coloca os dados de exemplo (só um celular consegue)
  if (!linhas.some(r => r.caminho.startsWith("cfg/"))) {
    const E = dadosExemplo();
    const ops = paraOps({ insumos: E.insumos, fichas: E.fichas, movs: E.movs, cfg: { ...E.cfg, ligadoEm: Date.now() } });
    const { error } = await sb.rpc("est_iniciar", { p_loja: LOJA, p_token: token, p_ops: ops });
    if (error) throw error;
    linhas = await lerTudo();
  }
  recarregar(linhas);
  // o que outro celular mudou aparece em poucos segundos
  const atualizar = () => { if (!token || document.visibilityState !== "visible" || $("#folha").classList.contains("on")) return; lerTudo().then(l => { recarregar(l); completar(); mudou(); }).catch(e => sessaoCaiu(e)); };
  setInterval(atualizar, 5000);
  document.addEventListener("visibilitychange", atualizar);
}

// ---------- PIN ----------
function sessaoCaiu(error) {
  if (!/sessao/.test(error?.message || "")) return false;
  token = ""; localStorage.removeItem(CHAVE_SESSAO);
  toast("Entre com o PIN de novo");
  setTimeout(() => location.reload(), 1200);
  return true;
}
function pedirPin() {
  return new Promise(ok => {
    const t = document.createElement("div");
    t.id = "tela-pin";
    t.style.cssText = "position:fixed;inset:0;z-index:80;background:var(--fundo,#F4EFE6);display:flex;align-items:center;justify-content:center;padding:24px";
    t.innerHTML = `<div style="width:100%;max-width:360px;text-align:center">
      <div style="width:64px;height:64px;border-radius:18px;background:#FF6A3D;color:#0E1116;font-weight:800;font-size:22px;display:flex;align-items:center;justify-content:center;margin:0 auto 16px">QG</div>
      <h3 style="margin:0 0 6px">Estoque · Sushi Höuze</h3>
      <p class="exp" style="margin:0 0 18px">Digite o PIN do estoque para entrar.</p>
      <div class="campo"><input id="pin-in" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="PIN" style="text-align:center;font-size:24px;letter-spacing:8px"></div>
      <p id="pin-msg" class="sub" style="min-height:20px;color:var(--red,#d33)"></p>
      <button class="btn lar" style="width:100%" id="pin-ok">Entrar</button></div>`;
    document.body.appendChild(t);
    const inp = t.querySelector("#pin-in"), msg = t.querySelector("#pin-msg"), b = t.querySelector("#pin-ok");
    setTimeout(() => inp.focus(), 100);
    const entrar = async () => {
      const pin = inp.value.trim();
      if (!/^\d{4,8}$/.test(pin)) { msg.textContent = "O PIN tem de 4 a 8 números"; return; }
      b.disabled = true; msg.textContent = "";
      const { data, error } = await sb.rpc("est_entrar", { p_loja: LOJA, p_pin: pin });
      b.disabled = false;
      if (error || !data) { msg.textContent = "Não consegui conferir. Veja a internet e tente de novo."; return; }
      if (data.erro === "travado") { inp.value = ""; msg.textContent = `Muitas tentativas erradas. Tente de novo às ${hora(data.ate)}.`; return; }
      if (data.erro) { inp.value = ""; msg.textContent = data.restam > 0 ? `PIN errado. Mais ${data.restam} ${data.restam === 1 ? "tentativa" : "tentativas"} antes de travar.` : "PIN errado."; return; }
      token = data.token; localStorage.setItem(CHAVE_SESSAO, token);
      t.remove(); ok(data);
    };
    b.onclick = entrar;
    inp.addEventListener("keydown", e => { if (e.key === "Enter") entrar(); });
  });
}
function folhaPin(inicial = false) {
  abrir(`<h3>${inicial ? "Troque o PIN inicial" : "Trocar o PIN"}</h3>
    <p class="exp">${inicial ? "Este é o PIN que veio pronto. Escolha um PIN só seu para o estoque." : "O PIN vale para todos os celulares. Quem estiver entrado em outro celular vai precisar do PIN novo."}</p>
    <div class="campo"><label>PIN atual</label><input id="p-atual" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off"></div>
    <div class="duas">
      <div class="campo"><label>PIN novo (4 a 8 números)</label><input id="p-novo" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off"></div>
      <div class="campo"><label>Repita o PIN novo</label><input id="p-rep" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off"></div>
    </div>
    <button class="btn lar" style="width:100%" data-act="salvar-pin">Salvar PIN novo</button>`);
}

// contas fechadas do salão: só leitura no banco do sistema das mesas (sh_no, a mesma leitura pública que as telas usam)
async function lerPedidos() {
  const cab = { apikey: SUPA.chave, Authorization: `Bearer ${SUPA.chave}` };
  const ler = async () => {
    const mapa = {};
    for (let de = 0; ; de += 1000) {
      const u = `${SUPA.url}/rest/v1/sh_no?select=caminho,valor&loja=eq.${SALAO}&colecao=eq.pedidos&valor->>pago=eq.true&order=caminho&offset=${de}&limit=1000`;
      const r = await Promise.race([fetch(u, { headers: cab }), tempo(9000)]);
      if (!r.ok) throw new Error("leitura " + r.status);
      const linhas = await r.json();
      for (const l of linhas) mapa[l.caminho.slice("pedidos/".length)] = l.valor;
      if (linhas.length < 1000) break;
    }
    return mapa;
  };
  const vez = async () => {
    if (document.visibilityState === "hidden") return;
    try { filaPedidos = await ler(); ligacao = "on"; processarFila(); }
    catch (e) { console.warn(e); ligacao = "erro"; }
    desenharPill();
  };
  await vez();
  setInterval(vez, 15000);
  document.addEventListener("visibilitychange", vez);
}
function erroBanco(e) { console.warn(e); toast("Perdi a conexão com o banco. Tentando de novo…"); }

// ---------- contas fechadas no salão → desconta pela ficha ----------
let filaPedidos = {}, ligacao = "", tentados = new Set(), processando = false;
async function processarFila() {
  if (!carregado || processando || !S.cfg.ligado) return;
  const lista = L.pedidosParaDescontar(S, filaPedidos).filter(([id]) => !tentados.has(id) && !(modo === "local" && S.vistos?.[id]));
  if (!lista.length) return;
  processando = true;
  try {
    for (const [id, p] of lista) {
      tentados.add(id);
      const patch = L.patchSaida(S, p.itens, L.origemPedido(p), nomePrato, p.pagoEm || Date.now());
      if (modo === "banco") {
        // o banco marca o pedido e desconta junto; se outro celular já descontou, não faz nada
        const { data, error } = await sb.rpc("est_descontar", { p_loja: LOJA, p_token: token, p_pedido: id, p_ops: patch ? paraOps(patch) : [] });
        if (error) { console.warn(error); tentados.delete(id); if (sessaoCaiu(error)) break; continue; }
        if (data && patch) { try { recarregar(await lerTudo()); } catch { L.aplicar(S, patch); } completar(); mudou(); }
      } else { S.vistos[id] = Date.now(); await gravar(patch); }
    }
  } catch (e) { console.warn(e); }
  processando = false;
}

// ---------- tela ----------
const ICO = {
  mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>', alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  ok: '<path d="M20 6 9 17l-5-5"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24">${ICO[n]}</svg>`;

let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2800); }
const hora = t => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
function quando(t) {
  const d = new Date(t), hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  if (t >= hoje.getTime()) return `hoje, ${hora(t)}`;
  if (t >= hoje.getTime() - 864e5) return `ontem, ${hora(t)}`;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + `, ${hora(t)}`;
}

let aba = "inicio";
document.querySelectorAll(".aba").forEach(b => b.onclick = () => irPara(b.dataset.aba));
function irPara(a) {
  aba = a;
  document.querySelectorAll(".aba").forEach(b => b.classList.toggle("on", b.dataset.aba === a));
  document.querySelectorAll(".pag").forEach(p => p.classList.toggle("on", p.id === `p-${a}`));
  scrollTo({ top: 0 });
  desenhar();
}

function desenhar() {
  desenharPill();
  if (!carregado) return;
  const alertas = listaAlertas();
  const b = $("#bol"); b.hidden = !alertas.length; b.textContent = alertas.length;
  if ($("#folha").classList.contains("on") && document.activeElement?.closest?.("#folha")) { /* não mexe no que está sendo digitado */ }
  if (aba === "inicio") desenharInicio(alertas);
  if (aba === "estoque" && !document.activeElement?.matches?.("#b-est")) desenharEstoque();
  if (aba === "pratos" && !document.activeElement?.matches?.("#b-pr")) desenharPratos();
  if (aba === "hist") desenharHist();
}

function listaAlertas() {
  return L.idsComFicha(S).filter(id => ITEM[id]).map(id => ({ id, ...L.situacaoPrato(S, id) }))
    .filter(s => s.nivel === "acabou" || s.nivel === "acabando").sort((a, b) => a.n - b.n);
}

function desenharPill() {
  const p = $("#pill");
  let cls = "", txt;
  if (modo === "conectando") txt = "Conectando ao sistema do Sushi Höuze…";
  else if (modo === "local") { cls = " erro"; txt = ligacao === "on" ? "Salvo só neste aparelho · conta fechada desconta com esta tela aberta" : "Salvo só neste aparelho"; }
  else if (!S.cfg.ligado) txt = "Salvo no banco · contas do salão não descontam (desligado)";
  else if (ligacao === "erro") { cls = " erro"; txt = "Salvo no banco · não consegui ler as contas do salão"; }
  else if (ligacao !== "on") txt = "Salvo no banco · lendo as contas do salão…";
  else { cls = " on"; txt = "Salvo no banco, igual em todo celular · conta fechada desconta sozinha"; }
  p.className = "pill" + cls; p.querySelector("span").textContent = txt;
}

function cardPrato(id, s, act = "ficha") {
  const cls = s.nivel === "acabou" ? "red" : s.nivel === "acabando" ? "atn" : s.nivel === "ok" ? "ok" : "";
  const lim = s.limita ? `Quem segura: ${esc(nomeIns(s.limita))} (${L.qtdTxt(qtd(s.limita), ins(s.limita).un)})` : "Sem ficha ainda";
  const dir = s.n == null ? `<span class="tag cinza">sem ficha</span>` : `<b>${s.n}</b><span>${qtosCurto(id, s.n)}</span>`;
  const frase = s.nivel === "acabou" ? "Acabou. Não dá para fazer mais."
    : s.nivel === "acabando" ? `Tá acabando: dá para fazer só mais ${qtosTxt(id, s.n)}.` : "";
  return `<button class="card ${cls}" data-act="${act}" data-id="${esc(id)}">
    <div class="ft">${foto(id)}</div>
    <div class="tx"><b>${esc(nomePrato(id))}</b><span>${frase ? `<strong>${frase}</strong><br>` : ""}${lim}</span></div>
    <div class="dir">${dir}</div></button>`;
}

function desenharInicio(alertas) {
  const acabou = alertas.filter(a => a.nivel === "acabou").length;
  const acabando = alertas.length - acabou;
  const comFicha = L.idsComFicha(S).filter(id => ITEM[id]).length;
  const baixoMin = Object.keys(S.insumos).filter(id => { const i = ins(id); return i.min > 0 && i.qtd <= i.min && qtd(id) > 0; });
  const ultimas = Object.values(S.movs || {}).filter(m => m.tipo === "venda" && /^Mesa|Salão/.test(m.origem || "")).sort((a, b) => b.t - a.t).slice(0, 3);
  $("#p-inicio").innerHTML = `
    <div class="resumo">
      <div class="num red"><b>${acabou}</b><span>acabou</span></div>
      <div class="num atn"><b>${acabando}</b><span>acabando</span></div>
      <div class="num ok"><b>${comFicha - alertas.length}</b><span>pratos ok</span></div>
    </div>
    <div class="acoes">
      <button class="btn lar" data-act="comprei">${ic("mais")} Comprei</button>
      <button class="btn" data-act="vendi">${ic("menos")} Saiu prato</button>
    </div>
    <h2>Pratos que vão parar</h2>
    ${alertas.length ? `<div class="lista">${alertas.map(a => cardPrato(a.id, a)).join("")}</div>`
      : `<div class="tudo-ok">${ic("ok")} Todos os pratos com ficha têm estoque para mais de ${L.pratosTxt(S.cfg.alerta)}.</div>`}
    ${baixoMin.length ? `<h2>Comprar logo</h2><p class="sub">Abaixo do mínimo que você marcou.</p>
      <div class="lista">${baixoMin.map(id => cardInsumo(id)).join("")}</div>` : ""}
    ${ultimas.length ? `<h2>Últimas contas do salão</h2><p class="sub">Descontadas sozinhas pela ficha de cada prato.</p>
      <div class="bloco">${ultimas.map(m => `<div class="mov"><div class="ic venda">−</div><div><b>${m.qtd}× ${esc(m.nome || nomePrato(m.prato))}</b><span>${esc(m.origem)} · ${quando(m.t)}</span></div></div>`).join("")}</div>` : ""}
    <h2>Dinheiro parado no estoque</h2>
    <div class="num"><b style="font-size:22px">${L.brl(L.valorEmEstoque(S))}</b><span>pelo preço da última compra de cada insumo</span></div>
    ${S.cfg.exemplo ? `<p class="sub" style="margin-top:14px">Estes são dados de exemplo para mostrar como funciona. Em Ajustes você zera tudo e começa com o estoque de verdade.</p>` : ""}`;
}

function cardInsumo(id) {
  const i = ins(id), s = L.situacaoInsumo(S, id), q = qtd(id);
  const cls = s.nivel === "acabou" ? "red" : s.nivel === "acabando" ? "atn" : "ok";
  const usa = L.pratosQueUsam(S, id).filter(p => ITEM[p]);
  const base = Math.max(i.min * 3 || 0, q, 1);
  const pct = Math.max(3, Math.min(100, q / base * 100));
  const tag = s.nivel === "acabou" ? `<span class="tag red">acabou</span>`
    : s.motivo === "min" ? `<span class="tag atn">abaixo do mínimo (${L.qtdTxt(i.min, i.un)})</span>`
    : s.nivel === "acabando" ? `<span class="tag atn">segura ${s.pratos.length} ${s.pratos.length === 1 ? "prato" : "pratos"}</span>` : "";
  return `<button class="card" data-act="insumo" data-id="${esc(id)}">
    <div class="tx"><b>${esc(i.nome)}</b>
      <span>${usa.length ? `Usado em ${usa.length} ${usa.length === 1 ? "prato" : "pratos"}` : "Ainda não está em nenhuma ficha"}</span>${tag}
      <div class="barra ${cls === "ok" ? "" : cls}"><i style="width:${pct}%"></i></div></div>
    <div class="dir" style="min-width:76px"><b style="font-size:17px">${L.qtdTxt(q, i.un)}</b></div></button>`;
}

let buscaEst = "";
function desenharEstoque() {
  const ids = Object.keys(S.insumos).filter(id => (ins(id).nome || "").toLowerCase().includes(buscaEst.toLowerCase()));
  const ordem = { acabou: 0, acabando: 1, ok: 2 };
  ids.sort((a, b) => (ordem[L.situacaoInsumo(S, a).nivel] - ordem[L.situacaoInsumo(S, b).nivel]) || ins(a).nome.localeCompare(ins(b).nome));
  $("#p-estoque").innerHTML = `
    <h2>Insumos</h2><p class="sub">Tudo o que você compra para fazer os pratos. Toque para lançar compra, contar ou perda.</p>
    <div class="busca">${ic("busca")}<input id="b-est" placeholder="Procurar insumo" value="${esc(buscaEst)}"></div>
    <div class="lista">${ids.map(cardInsumo).join("") || `<div class="vazio">Nenhum insumo ainda.</div>`}</div>
    <div class="acoes"><button class="btn lar" data-act="comprei">${ic("mais")} Comprei</button><button class="btn claro" data-act="novo-insumo">Novo insumo</button></div>`;
  const b = $("#b-est"); b.oninput = () => { buscaEst = b.value; const pos = b.selectionStart; b.blur(); desenharEstoque(); const n = $("#b-est"); n.focus(); n.setSelectionRange(pos, pos); };
}

let buscaPr = "", catPr = "Com ficha";
function desenharPratos() {
  const q = buscaPr.toLowerCase();
  let ids = MENU.map(p => p.id);
  if (catPr === "Com ficha") ids = ids.filter(id => L.temFicha(S, id));
  else if (catPr === "Sem ficha") ids = ids.filter(id => !L.temFicha(S, id));
  else ids = ids.filter(id => ITEM[id].cat === catPr);
  if (q) ids = MENU.map(p => p.id).filter(id => (nomePrato(id) + " " + (ITEM[id].cod || "")).toLowerCase().includes(q));
  $("#p-pratos").innerHTML = `
    <h2>Fichas dos pratos</h2><p class="sub">Os pratos vêm do cardápio do Sushi Höuze. Em cada um, diga quanto de cada insumo ele usa.</p>
    <div class="busca">${ic("busca")}<input id="b-pr" placeholder="Procurar prato ou número" value="${esc(buscaPr)}"></div>
    <div class="chips">${["Com ficha", "Sem ficha", ...CATS].map(c => `<button class="chip ${c === catPr && !q ? "on" : ""}" data-act="cat" data-id="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    <div class="lista">${ids.map(id => cardPrato(id, L.situacaoPrato(S, id))).join("") || `<div class="vazio">Nenhum prato aqui.</div>`}</div>`;
  const b = $("#b-pr"); b.oninput = () => { buscaPr = b.value; const pos = b.selectionStart; b.blur(); desenharPratos(); const n = $("#b-pr"); n.focus(); n.setSelectionRange(pos, pos); };
}

function desenharHist() {
  const movs = Object.values(S.movs || {}).sort((a, b) => b.t - a.t).slice(0, 150);
  const linha = m => {
    if (m.tipo === "venda") return `<div class="mov"><div class="ic venda">−</div><div><b>${m.qtd}× ${esc(m.nome || nomePrato(m.prato))}</b>
      <span>${esc(m.origem || "")} · ${quando(m.t)}<br>${(m.itens || []).map(x => `${esc(nomeIns(x.i))} −${L.qtdTxt(-x.q, ins(x.i)?.un || "")}`).join(" · ")}</span></div></div>`;
    const un = ins(m.insumo)?.un || "";
    if (m.tipo === "compra") return `<div class="mov"><div class="ic compra">+</div><div><b>Compra: ${esc(nomeIns(m.insumo))} +${L.qtdTxt(m.qtd, un)}</b>
      <span>${quando(m.t)}${m.valor ? ` · pagou ${L.brl(m.valor)}` : ""}</span></div></div>`;
    if (m.tipo === "perda") return `<div class="mov"><div class="ic perda">×</div><div><b>Perda: ${esc(nomeIns(m.insumo))} −${L.qtdTxt(m.qtd, un)}</b><span>${quando(m.t)}</span></div></div>`;
    return `<div class="mov"><div class="ic ajuste">=</div><div><b>Contagem: ${esc(nomeIns(m.insumo))} ${m.qtd >= 0 ? "+" : "−"}${L.qtdTxt(Math.abs(m.qtd), un)}</b><span>${quando(m.t)} · acertou com o que tinha de verdade</span></div></div>`;
  };
  $("#p-hist").innerHTML = `<h2>Histórico</h2><p class="sub">Tudo o que entrou e saiu, de todos os celulares.</p>
    ${movs.length ? `<div class="bloco">${movs.map(linha).join("")}</div>` : `<div class="vazio">Nada lançado ainda.</div>`}`;
}

// ---------- folhas ----------
function abrir(html) { $("#folha").innerHTML = `<div class="pega"></div>${html}`; $("#folha").classList.add("on"); $("#fundo").classList.add("on"); $("#folha").scrollTop = 0; }
function fechar() { $("#folha").classList.remove("on"); $("#fundo").classList.remove("on"); }
const num = v => { const s = String(v).trim(); const n = parseFloat(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s); return isFinite(n) ? n : NaN; };
const numBr = v => String(v).replace(".", ",");
const opcoesIns = sel => Object.entries(S.insumos).sort((a, b) => a[1].nome.localeCompare(b[1].nome))
  .map(([id, i]) => `<option value="${esc(id)}" ${id === sel ? "selected" : ""}>${esc(i.nome)} (${esc(i.un)})</option>`).join("");

function folhaComprei(insId = "") {
  if (!Object.keys(S.insumos).length) return folhaNovoInsumo();
  abrir(`<h3>Comprei</h3><p class="exp">Entra no estoque e os pratos voltam a ter quantidade.</p>
    <div class="campo"><label>Insumo</label><select id="c-ins">${opcoesIns(insId)}</select></div>
    <div class="duas">
      <div class="campo"><label>Quantidade (<span id="c-un"></span>)</label><input id="c-q" inputmode="decimal" placeholder="Ex.: 10"></div>
      <div class="campo"><label>Paguei (R$, opcional)</label><input id="c-v" inputmode="decimal" placeholder="Ex.: 18,00"></div>
    </div>
    <div class="prev" id="c-prev"></div>
    <button class="btn lar" style="width:100%" data-act="salvar-compra">Lançar compra</button>
    <button class="btn claro" style="width:100%;margin-top:8px" data-act="novo-insumo">É um insumo novo</button>`);
  const atual = () => {
    const id = $("#c-ins").value, i = ins(id), q = num($("#c-q").value);
    $("#c-un").textContent = i.un;
    const depois = q > 0 ? qtd(id) + q : qtd(id);
    const prov = L.pratosQueUsam(S, id).filter(p => ITEM[p]).map(p => { const f = L.ficha(S, p).find(l => l.i === id); return `<div class="lin"><span>${esc(nomePrato(p))}</span><span>${Math.floor(depois / f.q)} com este insumo</span></div>`; }).join("");
    $("#c-prev").innerHTML = `<div class="lin"><span>Tem agora</span><span>${L.qtdTxt(qtd(id), i.un)}</span></div>
      <div class="lin"><span>Vai ficar</span><span>${L.qtdTxt(depois, i.un)}</span></div>${prov ? `<hr style="border:0;border-top:1px solid var(--linha);margin:8px 0">${prov}` : ""}`;
  };
  $("#c-ins").onchange = atual; $("#c-q").oninput = atual; atual();
}

let vendaSel = null, vendaQtd = 1, buscaV = "";
function listaVenda() {
  const q = buscaV.toLowerCase();
  const ids = L.idsComFicha(S).filter(p => ITEM[p] && nomePrato(p).toLowerCase().includes(q));
  return ids.map(p => { const s = L.situacaoPrato(S, p); return `<button class="card ${p === vendaSel ? "sel" : ""}" data-act="v-sel" data-id="${esc(p)}"><div class="ft">${foto(p)}</div><div class="tx"><b>${esc(nomePrato(p))}</b><span>dá para fazer ${qtosTxt(p, s.n)}</span></div></button>`; }).join("")
    || `<div class="vazio">Nenhum prato com ficha. Monte a ficha na aba Fichas.</div>`;
}
function folhaVendi(id = null) {
  vendaSel = id; vendaQtd = 1; buscaV = "";
  abrir(`<h3>Saiu prato</h3><p class="exp">As contas fechadas no salão já descontam sozinhas. Use aqui para o que saiu por fora (balcão, cortesia).</p>
    <div class="busca">${ic("busca")}<input id="v-b" placeholder="Procurar prato"></div>
    <div class="esc" id="v-lista">${listaVenda()}</div>
    <div class="passo"><button data-act="v-menos">−</button><b id="v-q">1</b><button data-act="v-mais">+</button></div>
    <div class="prev" id="v-prev">Escolha o prato.</div>
    <button class="btn lar" style="width:100%" data-act="salvar-venda" id="v-ok" disabled>Descontar do estoque</button>`);
  $("#v-b").oninput = e => { buscaV = e.target.value; $("#v-lista").innerHTML = listaVenda(); };
  atualVenda();
}
function atualVenda() {
  $("#v-q").textContent = vendaQtd;
  $("#v-ok").disabled = !vendaSel;
  if (!vendaSel) return;
  const linhas = L.ficha(S, vendaSel).map(l => { const i = ins(l.i); if (!i) return ""; const sai = l.q * vendaQtd; return `<div class="lin"><span>${esc(i.nome)}</span><span>−${L.qtdTxt(sai, i.un)} → fica ${L.qtdTxt(Math.max(0, qtd(l.i) - sai), i.un)}</span></div>`; }).join("");
  const s = L.situacaoPrato(S, vendaSel);
  $("#v-prev").innerHTML = `${linhas}${vendaQtd > s.n ? `<div style="color:var(--red);font-weight:700;margin-top:6px">O estoque marca só ${qtosTxt(vendaSel, s.n)}. Lance a compra antes, ou conte o que tem.</div>` : ""}`;
}

function folhaInsumo(id) {
  const i = ins(id);
  const usa = L.pratosQueUsam(S, id).filter(p => ITEM[p]);
  abrir(`<h3>${esc(i.nome)}</h3>
    <p class="exp">Tem <b>${L.qtdTxt(qtd(id), i.un)}</b>${i.min > 0 ? ` · mínimo ${L.qtdTxt(i.min, i.un)}` : ""}${i.custo > 0 ? ` · última compra ${L.brl(i.custo * (i.un === "g" || i.un === "ml" ? 1000 : 1))} por ${i.un === "g" ? "kg" : i.un === "ml" ? "L" : i.un}` : ""}</p>
    <div class="linha-acoes">
      <button class="btn lar peq" data-act="comprei" data-id="${esc(id)}">${ic("mais")} Comprei</button>
      <button class="btn claro peq" data-act="contar" data-id="${esc(id)}">Contei</button>
      <button class="btn claro peq" data-act="perda" data-id="${esc(id)}">Perdi</button>
    </div>
    <h2 style="margin-top:10px">Usado em</h2>
    <div class="lista">${usa.map(p => { const f = L.ficha(S, p).find(l => l.i === id); const n = Math.floor(qtd(id) / f.q); return `<button class="card" data-act="ficha" data-id="${esc(p)}"><div class="ft">${foto(p)}</div><div class="tx"><b>${esc(nomePrato(p))}</b><span>usa ${L.qtdTxt(f.q, i.un)} por ${ehBebida(p) ? "unidade" : "prato"}</span></div><div class="dir"><b>${n}</b><span>dá p/ fazer</span></div></button>`; }).join("") || `<div class="vazio">Nenhuma ficha usa este insumo ainda.</div>`}</div>
    <h2>Dados do insumo</h2>
    <div class="campo"><label>Nome</label><input id="i-nome" value="${esc(i.nome)}"></div>
    <div class="duas">
      <div class="campo"><label>Unidade</label><select id="i-un">${L.UNIDADES.map(u => `<option ${u === i.un ? "selected" : ""}>${u}</option>`).join("")}</select></div>
      <div class="campo"><label>Avisar abaixo de</label><input id="i-min" inputmode="decimal" value="${i.min ? numBr(i.min) : ""}" placeholder="opcional"></div>
    </div>
    <button class="btn" style="width:100%" data-act="salvar-insumo" data-id="${esc(id)}">Salvar</button>
    <button class="btn red" style="width:100%;margin-top:8px" data-act="apagar-insumo" data-id="${esc(id)}">Apagar insumo</button>`);
}

function folhaNumero(tipo, id) {
  const i = ins(id);
  const t = tipo === "contar"
    ? { h: "Contei o estoque", e: `Conte o que tem de ${esc(i.nome)} e escreva o total. O sistema acerta a diferença.`, l: `Tenho agora (${i.un})`, v: numBr(qtd(id)), b: "Acertar estoque" }
    : { h: "Perdi", e: `Estragou, caiu ou venceu? Tira do estoque de ${esc(i.nome)} sem contar como venda.`, l: `Quanto perdeu (${i.un})`, v: "", b: "Tirar do estoque" };
  abrir(`<h3>${t.h}</h3><p class="exp">${t.e}</p>
    <div class="campo"><label>${t.l}</label><input id="n-q" inputmode="decimal" value="${t.v}"></div>
    <button class="btn lar" style="width:100%" data-act="salvar-${tipo}" data-id="${esc(id)}">${t.b}</button>`);
}

function folhaNovoInsumo(depois = null) {
  abrir(`<h3>Novo insumo</h3><p class="exp">O que você compra para fazer os pratos. Ex.: salmão em gramas, coca em unidades.</p>
    <div class="campo"><label>Nome</label><input id="n-nome" placeholder="Ex.: Salmão"></div>
    <div class="duas">
      <div class="campo"><label>Unidade</label><select id="n-un">${L.UNIDADES.map(u => `<option>${u}</option>`).join("")}</select></div>
      <div class="campo"><label>Tem agora</label><input id="n-q" inputmode="decimal" placeholder="0"></div>
    </div>
    <div class="campo"><label>Avisar quando ficar abaixo de (opcional)</label><input id="n-min" inputmode="decimal" placeholder="Ex.: 1000"></div>
    <button class="btn lar" style="width:100%" data-act="salvar-novo" data-id="${esc(depois || "")}">Criar insumo</button>`);
}

let fichaRasc = [], fichaPrato = null;
function folhaFicha(id) { fichaPrato = id; fichaRasc = L.ficha(S, id).map(l => ({ ...l })); desenharFicha(); }
function textoPossivel() {
  const t = { ...S, fichas: { ...S.fichas, [fichaPrato]: fichaRasc.filter(l => S.insumos[l.i] && l.q > 0) } };
  const s = L.situacaoPrato(t, fichaPrato);
  return s.n == null ? "Coloque pelo menos um insumo com quantidade." : `Com o estoque de agora <b>dá para fazer ${qtosTxt(fichaPrato, s.n)}</b>.${s.limita ? ` Quem acaba primeiro: ${esc(nomeIns(s.limita))}.` : ""}`;
}
function desenharFicha() {
  const id = fichaPrato, p = ITEM[id], qs = Object.keys(S.insumos).length;
  abrir(`<div class="cab-prato"><div class="ft">${foto(id)}</div><div><h3>${esc(nomePrato(id))}</h3><p class="exp" style="margin:0">${p?.cod ? `nº ${esc(p.cod)} · ` : ""}${esc(p?.cat || "")} · ${L.brl(p?.preco)}</p></div></div>
    ${p?.desc ? `<p class="exp">${esc(p.desc)}</p>` : ""}
    <h2 style="margin-top:6px">Quanto ${ehBebida(id) ? "cada unidade" : "este prato"} usa</h2>
    <div id="f-lins">${fichaRasc.map((l, n) => `<div class="ficha-lin">
      <select data-f="i" data-n="${n}">${opcoesIns(l.i)}</select>
      <div class="un"><input data-f="q" data-n="${n}" inputmode="decimal" value="${l.q ? numBr(l.q) : ""}" placeholder="0"><small>${esc(ins(l.i)?.un || "")}</small></div>
      <button class="x" data-act="f-tirar" data-id="${n}">${ic("x")}</button></div>`).join("") || `<div class="vazio" style="margin-bottom:10px">Este prato ainda não tem ficha.</div>`}</div>
    <div class="linha-acoes">
      <button class="btn claro peq" data-act="f-add" ${qs ? "" : "disabled"}>${ic("mais")} Adicionar insumo</button>
      <button class="btn claro peq" data-act="novo-insumo" data-id="ficha">Insumo novo</button>
    </div>
    <div class="prev" id="f-prev">${textoPossivel()}</div>
    <button class="btn lar" style="width:100%" data-act="f-salvar">Salvar ficha</button>
    ${L.temFicha(S, id) ? `<button class="btn claro" style="width:100%;margin-top:8px" data-act="vendi" data-id="${esc(id)}">Saiu este prato</button>
    <button class="btn red" style="width:100%;margin-top:8px" data-act="f-apagar">Tirar a ficha</button>` : ""}`);
  document.querySelectorAll("#f-lins [data-f]").forEach(el => {
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
      const n = +el.dataset.n;
      if (el.dataset.f === "i") { fichaRasc[n].i = el.value; desenharFicha(); }
      else { fichaRasc[n].q = num(el.value); $("#f-prev").innerHTML = textoPossivel(); }
    });
  });
}

function folhaConfig() {
  const onde = modo === "banco" ? "O estoque fica salvo no banco da Queiroz Gestão: abre igual em qualquer celular, só com o PIN." : "Sem conexão com o banco: o estoque está salvo só neste aparelho.";
  abrir(`<h3>Ajustes</h3><p class="exp">${onde}</p>
    <div class="cfg-lin"><div><b>Descontar as contas do salão</b><span>Quando o garçom fecha a conta, cada prato com ficha sai do estoque sozinho. Conta só o que foi fechado depois de ligar. Só lê o sistema do salão, não muda nada nele.</span></div><button class="sw ${S.cfg.ligado ? "on" : ""}" data-act="ligar"></button></div>
    <div class="cfg-lin"><div><b>Avisar quando der para fazer</b><span>O prato entra em "acabando" com esta quantidade ou menos.</span></div>
      <div class="passo" style="margin:0;width:150px;height:48px"><button data-act="al-menos" style="width:38px;height:38px">−</button><b id="al">${S.cfg.alerta}</b><button data-act="al-mais" style="width:38px;height:38px">+</button></div></div>
    ${modo === "banco" ? `<div class="linha-acoes" style="margin-top:6px"><button class="btn claro peq" data-act="pin">Trocar o PIN</button><button class="btn claro peq" data-act="sair">Sair deste celular</button></div>` : ""}
    <button class="btn claro" style="width:100%;margin-top:6px" data-act="exemplo">Voltar os dados de exemplo</button>
    <button class="btn red" style="width:100%;margin-top:8px" data-act="zerar">Zerar tudo e começar do zero</button>
    <p class="sub" style="margin-top:14px">Cardápio: ${fonteMenu === "ao vivo" ? "lido agora do sistema do Sushi Höuze" : "cópia guardada (não consegui ler o sistema agora)"}, ${MENU.length} itens.</p>`);
}

function mostrarAlertas(alertas) {
  if (!alertas.length) return;
  const pior = alertas[0], red = pior.n === 0;
  $("#alerta-box").innerHTML = `<div class="ico ${red ? "red" : ""}">${ic("alerta")}</div>
    <h3>${red ? "Acabou!" : "Tá acabando!"}</h3>
    <div class="itens">${alertas.slice(0, 4).map(a => `<div><b>${esc(nomePrato(a.prato))}</b>: ${a.n === 0 ? "não dá para fazer mais" : `dá para fazer só mais ${qtosTxt(a.prato, a.n)}`}. Falta ${esc(nomeIns(a.limita))}.</div>`).join("")}</div>
    <button class="btn lar" style="width:100%" data-act="al-comprei" data-id="${esc(pior.limita)}">Lançar compra de ${esc(nomeIns(pior.limita))}</button>
    <button class="btn claro" style="width:100%;margin-top:8px" data-act="al-fechar">Ok, entendi</button>`;
  $("#alerta").classList.add("on");
  navigator.vibrate?.([120, 60, 120]);
  apito();
  try { if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification(red ? "Acabou no estoque" : "Tá acabando no estoque", { body: `${nomePrato(pior.prato)}: ${pior.n === 0 ? "não dá para fazer mais" : `só mais ${qtosTxt(pior.prato, pior.n)}`}` }); } catch {}
}
let audio;
function apito() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    [880, 660, 0, 880, 660].forEach((f, k) => { if (!f) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + k * .16; o.frequency.value = f; o.type = "triangle"; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.4, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .28); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + .3); });
  } catch {}
}

// ---------- ações ----------
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } // libera o som do alerta
  const act = b.dataset.act, id = b.dataset.id;
  const acoes = {
    fechar, config: folhaConfig, comprei: () => folhaComprei(id), vendi: () => folhaVendi(id || null),
    insumo: () => folhaInsumo(id), ficha: () => folhaFicha(id), "novo-insumo": () => folhaNovoInsumo(id || null),
    cat: () => { catPr = id; buscaPr = ""; desenharPratos(); },
    contar: () => folhaNumero("contar", id), perda: () => folhaNumero("perda", id),
    "al-fechar": () => $("#alerta").classList.remove("on"),
    "al-comprei": () => { $("#alerta").classList.remove("on"); folhaComprei(id); },
    "salvar-compra": async () => {
      const iid = $("#c-ins").value, q = num($("#c-q").value), v = num($("#c-v").value);
      if (!(q > 0)) return toast("Escreva a quantidade que chegou");
      fechar();
      if (await gravar(L.patchCompra(S, iid, q, v > 0 ? v : 0))) toast(`${ins(iid).nome}: agora tem ${L.qtdTxt(qtd(iid), ins(iid).un)}`);
    },
    "v-sel": () => { vendaSel = id; $("#v-lista").innerHTML = listaVenda(); atualVenda(); },
    "v-mais": () => { vendaQtd = Math.min(50, vendaQtd + 1); atualVenda(); },
    "v-menos": () => { vendaQtd = Math.max(1, vendaQtd - 1); atualVenda(); },
    "salvar-venda": async () => {
      if (!vendaSel) return;
      const p = vendaSel, q = vendaQtd;
      fechar();
      if (await gravar(L.patchSaida(S, [{ id: p, qtd: q }], "Lançado à mão", nomePrato))) {
        const s = L.situacaoPrato(S, p);
        toast(s.n === 0 ? `${q}× ${nomePrato(p)} saiu. Acabou.` : `${q}× ${nomePrato(p)} saiu. Dá para fazer mais ${qtosTxt(p, s.n)}.`);
      }
    },
    "salvar-insumo": async () => {
      const nome = $("#i-nome").value.trim(), min = num($("#i-min").value);
      if (!nome) return toast("Escreva o nome");
      fechar(); if (await gravar({ [`insumos/${id}/nome`]: nome, [`insumos/${id}/un`]: $("#i-un").value, [`insumos/${id}/min`]: min > 0 ? min : 0 })) toast("Salvo");
    },
    "apagar-insumo": async () => {
      const usa = L.pratosQueUsam(S, id);
      if (!confirm(usa.length ? `Este insumo está em ${usa.length} ficha(s). Apagar e tirar das fichas?` : "Apagar este insumo?")) return;
      const p = { [`insumos/${id}`]: null };
      for (const pr of usa) { const f = L.ficha(S, pr).filter(l => l.i !== id); p[`fichas/${pr}`] = f.length ? f : null; }
      fechar(); if (await gravar(p)) toast("Insumo apagado");
    },
    "salvar-contar": async () => { const q = num($("#n-q").value); if (!(q >= 0)) return toast("Escreva o total que tem"); fechar(); if (await gravar(L.patchContagem(S, id, q))) toast("Estoque acertado"); },
    "salvar-perda": async () => { const q = num($("#n-q").value); if (!(q > 0)) return toast("Escreva quanto perdeu"); fechar(); if (await gravar(L.patchPerda(S, id, q))) toast("Tirado do estoque"); },
    "salvar-novo": async () => {
      const nome = $("#n-nome").value.trim(), q = num($("#n-q").value), min = num($("#n-min").value);
      if (!nome) return toast("Escreva o nome do insumo");
      const nid = L.novoId();
      if (!(await gravar({ [`insumos/${nid}`]: { nome, un: $("#n-un").value, qtd: q > 0 ? q : 0, min: min > 0 ? min : 0, custo: 0 } }))) return;
      if (id === "ficha" && fichaPrato) { fichaRasc.push({ i: nid, q: 0 }); desenharFicha(); }
      else fechar();
      toast(`${nome} criado`);
    },
    "f-add": () => { const usados = new Set(fichaRasc.map(l => l.i)); const livre = Object.keys(S.insumos).find(k => !usados.has(k)) || Object.keys(S.insumos)[0]; fichaRasc.push({ i: livre, q: 0 }); desenharFicha(); },
    "f-tirar": () => { fichaRasc.splice(+id, 1); desenharFicha(); },
    "f-salvar": async () => {
      const limpa = []; for (const l of fichaRasc) { if (!S.insumos[l.i] || !(l.q > 0)) continue; const j = limpa.find(x => x.i === l.i); if (j) j.q += l.q; else limpa.push({ i: l.i, q: l.q }); }
      if (!limpa.length) return toast("Coloque a quantidade de pelo menos um insumo");
      const p = fichaPrato; fechar();
      if (await gravar({ [`fichas/${p}`]: limpa })) { const s = L.situacaoPrato(S, p); toast(`Ficha salva. Dá para fazer ${qtosTxt(p, s.n ?? 0)}.`); }
    },
    "f-apagar": async () => { if (!confirm("Tirar a ficha deste prato?")) return; const p = fichaPrato; fechar(); await gravar({ [`fichas/${p}`]: null }); },
    ligar: async () => {
      const on = !S.cfg.ligado;
      b.classList.toggle("on", on);
      if (await gravar(on ? { "cfg/ligado": true, "cfg/ligadoEm": Date.now() } : { "cfg/ligado": false }))
        toast(on ? "Ligado. Conta fechada no salão desconta sozinha." : "Desligado. Lance as saídas à mão.");
    },
    pin: () => folhaPin(false),
    "salvar-pin": async () => {
      const atual = $("#p-atual").value.trim(), novo = $("#p-novo").value.trim(), rep = $("#p-rep").value.trim();
      if (!/^\d{4,8}$/.test(novo)) return toast("O PIN novo precisa ter de 4 a 8 números");
      if (novo !== rep) return toast("Os dois PINs novos não são iguais");
      const { data, error } = await sb.rpc("est_trocar_pin", { p_loja: LOJA, p_token: token, p_atual: atual, p_novo: novo });
      if (error) { if (!sessaoCaiu(error)) toast("Não consegui trocar. Veja a internet e tente de novo."); return; }
      if (data?.erro === "pin") return toast("O PIN atual está errado");
      if (data?.erro) return toast("O PIN novo precisa ter de 4 a 8 números");
      fechar(); toast("PIN trocado. Os outros celulares vão pedir o PIN novo.");
    },
    sair: async () => {
      if (!confirm("Sair deste celular? Para entrar de novo vai precisar do PIN.")) return;
      try { await sb.rpc("est_sair", { p_loja: LOJA, p_token: token }); } catch {}
      token = ""; localStorage.removeItem(CHAVE_SESSAO); location.reload();
    },
    "al-mais": async () => { const v = Math.min(20, S.cfg.alerta + 1); $("#al").textContent = v; await gravar({ "cfg/alerta": v }); },
    "al-menos": async () => { const v = Math.max(0, S.cfg.alerta - 1); $("#al").textContent = v; await gravar({ "cfg/alerta": v }); },
    exemplo: async () => {
      if (!confirm("Trocar o estoque de TODOS os celulares pelos dados de exemplo?")) return;
      const E = dadosExemplo(); fechar();
      if (await gravar({ insumos: E.insumos, fichas: E.fichas, movs: E.movs, cfg: E.cfg })) toast("Dados de exemplo de volta");
    },
    zerar: async () => {
      if (!confirm("Apagar todos os insumos, fichas e histórico do estoque, em todos os celulares?")) return;
      fechar();
      if (await gravar({ insumos: null, fichas: null, movs: null, cfg: { alerta: S.cfg.alerta, ligado: true, ligadoEm: Date.now() } })) toast("Tudo zerado. Comece criando os insumos.");
    },
  };
  await acoes[act]?.();
  if (act === "al-fechar" && "Notification" in window && Notification.permission === "default") { try { Notification.requestPermission(); } catch {} }
});

// ---------- começa ----------
desenharPill();
try { await conectarSupabase(); modo = "banco"; }
catch (e) { console.warn("Sem conexão com o banco do estoque", e); modo = "local"; carregarLocal(); }
carregado = true; fotoAnt = L.foto(S); desenhar();
lerPedidos().catch(e => { console.warn(e); ligacao = "erro"; desenharPill(); });
