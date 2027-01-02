// Peças comuns dos painéis da equipe: entrada com PIN, som, avisos e folhas.
import { CONFIG, db, definirSessao, ativarSom, apito, manterTelaLigada, hidratar, ic, esc } from "./sistema.js";
import { arrastarParaFechar } from "./gestos.js";
import { TEM_AVISO, ligado, jaDecidiu, ligar, desligar, renovar } from "./avisos.js";

/* ---------- virar aplicativo (tela cheia, sem a barra do navegador) ---------- */
const emApp = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ehIphone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let pedidoInstalar = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); pedidoInstalar = e; document.querySelectorAll(".js-instalar").forEach(b => b.hidden = false); });
addEventListener("appinstalled", () => { pedidoInstalar = null; document.querySelectorAll(".js-instalar").forEach(b => b.hidden = true); aviso("App instalado! Abra pelo ícone na tela de início"); });
// um app só para a equipe toda: qualquer tela instalada abre a escolha da função (equipe.html)
export const HUB = () => true;  // todas as telas da equipe voltam para a escolha da função
export const HUBURL = () => { try { return localStorage.getItem(`unlock-hub-url:${CONFIG.loja}`) || "equipe.html"; } catch { return "equipe.html"; } };
const voltarHub = () => HUB() ? `<a class="btn sm ghost" href="${HUBURL()}" style="text-decoration:none;color:var(--ink)">${ic("back")} Trocar de função</a>` : "";
export const botaoInstalar = (classe = "btn") => emApp() ? "" : `<button class="${classe} js-instalar" onclick="instalarApp()">${ic("phone")} Instalar como app</button>`;
window.instalarApp = async () => {
  if (pedidoInstalar) { pedidoInstalar.prompt(); await pedidoInstalar.userChoice; pedidoInstalar = null; return; }
  const passos = ehIphone
    ? `<li>Abra este link no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li><li>Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.</li>`
    : /android/i.test(navigator.userAgent)
      ? `<li>Abra este link no <b>Chrome</b>.</li><li>Toque nos <b>três pontinhos</b> lá em cima.</li><li>Escolha <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</li>`
      : `<li>Abra este link no <b>Chrome</b> ou no <b>Edge</b>.</li><li>Clique no ícone de <b>instalar</b> no fim da barra de endereço (um monitor com uma seta).</li><li>Clique em <b>Instalar</b>. Ele vira um programa com ícone na área de trabalho.</li>`;
  let m = document.getElementById("mInstalar");
  if (!m) { m = document.createElement("div"); m.id = "mInstalar"; m.className = "gate"; m.style.zIndex = 95; document.body.appendChild(m); }
  m.innerHTML = `<img src="img/qz-96.png" alt=""><div><div class="tag">// Instalar</div><h1>Vira app em 3 toques</h1></div>
    <ol style="text-align:left;max-width:330px;line-height:1.6;color:var(--mute);padding-left:20px">${passos}</ol>
    <p style="color:var(--mute);font-size:13px;max-width:330px">Depois é só abrir pelo ícone: tela cheia, sem barra de navegador, e já entra direto.</p>
    <button class="btn lime" onclick="this.closest('.gate').remove()">Entendi</button>`;
};

/* ---------- equipe: cada pessoa com nome, cargo e PIN próprio ----------
   O nome e o cargo ficam em lojas/<loja>/equipe (todos leem). O PIN fica em /segredos/<loja>,
   que ninguém consegue ler: para entrar, o aparelho tenta gravar o PIN em /entradas e o próprio
   banco confere se bate. Só quem sabe o PIN do dono consegue mexer na equipe. */
export const CARGOS = { dono: "Dono", gerente: "Gerente", garcom: "Garçom", cozinha: "Cozinha" };
const ORDEM = ["dono", "gerente", "garcom", "cozinha"];
// quem pode entrar em cada tela
const PODE = { garcom: ["garcom", "gerente", "dono"], cozinha: ["cozinha", "gerente", "dono"], dono: ["dono", "gerente"] };
// por quanto tempo o aparelho fica logado (o painel do dono pede o PIN de novo a cada 12 h)
const VALIDADE = { dono: 12 * 3600e3, garcom: 30 * 864e5, cozinha: 30 * 864e5 };
const SEG = uid => `/segredos/${CONFIG.loja}/${uid}`;
const novoUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const lerUma = cam => new Promise(res => { let feito = false, off = null; off = db.on(cam, v => { if (feito) return; feito = true; res(v); setTimeout(() => off && off()); }); });
export let SESSAO = null;

// no modo local (teste), a equipe começa com dono, um garçom e a cozinha
async function semearLocal() {
  if (db.modo !== "local" || await lerUma(SEG("dono"))) return;
  const t = Date.now(), p = CONFIG.pins || {};
  for (const [uid, nome, papel, pin] of [["dono", "Dono", "dono", p.dono || "1234"], ["g1", "Garçom", "garcom", p.garcom || "1111"], ["c1", "Cozinha", "cozinha", p.cozinha || "2222"]]) {
    await db.set(SEG(uid), { pin, papel, t, ...(uid === "dono" ? {} : { prova: p.dono || "1234" }) });
    await db.set(`equipe/${uid}`, { nome, papel, t });
  }
}
// confere o PIN no servidor. Volta { token } ou { erro: "pin" | "travado" | "rede", ate }.
// Depois de 5 erros a pessoa fica travada por 15 min (e o tempo dobra a cada nova rodada de erros).
async function conferirPin(uid, papel, pin) {
  if (db.modo === "local") { const s = await lerUma(SEG(uid)); return !!s && s.pin === pin && s.papel === papel ? { token: "local" } : { erro: "pin" }; }
  return db.entrar(uid, PAGINA, pin);
}
// grava o segredo e o nome juntos; "prova" é o PIN do dono (o banco recusa se estiver errado)
async function gravar(uid, seg, pub) {
  if (db.modo === "local") {
    const dono = await lerUma(SEG("dono"));
    if (dono && seg.prova !== dono.pin) throw new Error("PIN do dono errado");
    await db.set(SEG(uid), seg); await db.set(`equipe/${uid}`, pub); return uid;
  }
  await db.patch("/", { [`segredos/${CONFIG.loja}/${uid}`]: seg, [`lojas/${CONFIG.loja}/equipe/${uid}`]: pub });
  return uid;
}
export async function salvarPessoa(uid, { nome, papel, pin }, provaDono) {
  const t = Date.now(), nm = nome.trim().slice(0, 24);
  // mexendo na própria conta (ex.: dono trocando o PIN): este aparelho continua logado
  const ch = `unlock-sessao:${CONFIG.loja}:${PAGINA}`, antes = localStorage.getItem(ch);
  if (uid && SESSAO?.uid === uid && antes) { SESSAO.t = t; SESSAO.nome = nm; localStorage.setItem(ch, JSON.stringify({ ...JSON.parse(antes), t, nome: nm })); }
  try { return await gravar(uid || novoUid(), { papel, t, prova: provaDono, ...(pin ? { pin } : {}) }, { nome: nm, papel, t }); }
  catch (e) { if (uid && SESSAO?.uid === uid && antes) { const s = JSON.parse(antes); SESSAO.t = s.t; SESSAO.nome = s.nome; localStorage.setItem(ch, antes); } throw e; }
}
// tirar da equipe: o segredo fica sem PIN (ninguém entra mais com ele) e o nome some da lista
export const tirarPessoa = (uid, provaDono) => gravar(uid, { papel: "fora", t: Date.now(), prova: provaDono }, null);
export const ouvirEquipe = cb => db.on("equipe", v => cb(v || {}));
export const ordenarEquipe = eq => Object.entries(eq).filter(([, p]) => p && CARGOS[p.papel]).sort(([, a], [, b]) => ORDEM.indexOf(a.papel) - ORDEM.indexOf(b.papel) || a.nome.localeCompare(b.nome));

export async function sair() { const ch = `unlock-sessao:${CONFIG.loja}:${PAGINA}`; try { await db.sair?.(JSON.parse(localStorage.getItem(ch))?.tok); } catch {} localStorage.removeItem(ch); definirSessao(null); if (PAGINA !== "dono") await desligar(PAGINA).catch(() => {}); location.reload(); }

/* ---------- notificações (só garçom e cozinha): toca e vibra mesmo no WhatsApp ---------- */
function montarAvisos(s) {
  const top = document.querySelector(".top"); if (!top || top.querySelector(".js-avisos")) return;
  const b = document.createElement("button"); b.className = "icbtn js-avisos";
  top.querySelector(".js-sair")?.before(b);
  const pintar = () => { const on = ligado(PAGINA); b.innerHTML = ic(on ? "bell" : "belloff"); b.classList.toggle("on", on); b.title = on ? "Notificações ligadas (toque para desligar)" : "Notificações desligadas (toque para ligar)"; b.setAttribute("aria-label", b.title); };
  const alternar = async () => {
    b.disabled = true;
    try {
      if (ligado(PAGINA)) { await desligar(PAGINA); aviso("Notificações desligadas neste aparelho"); }
      else { await ligar(PAGINA, s); aviso("Notificações ligadas! O celular toca e vibra mesmo fora do app"); }
    } catch (e) { aviso(e.message || "Não deu para ligar as notificações"); }
    b.disabled = false; pintar(); document.getElementById("convAvisos")?.remove();
  };
  b.onclick = alternar; pintar();
  renovar(PAGINA, s);
  // primeira vez neste aparelho: convida a ligar
  if (jaDecidiu(PAGINA) || (!TEM_AVISO && !/iphone|ipad|ipod/i.test(navigator.userAgent))) return;
  const c = document.createElement("div"); c.id = "convAvisos"; c.className = "convite";
  c.innerHTML = `<span class="ci">${ic("bell")}</span><div><b>Ligar as notificações?</b><p>Quando chegar ${PAGINA === "cozinha" ? "pedido novo" : "chamado ou pedido"}, o celular toca e vibra mesmo se você estiver no WhatsApp.</p>
    <div class="cb"><button class="btn lime sm" id="cvSim">${ic("bell")} Ligar</button><button class="btn ghost sm" id="cvNao">Agora não</button></div></div>`;
  document.body.appendChild(c);
  c.querySelector("#cvSim").onclick = alternar;
  c.querySelector("#cvNao").onclick = () => { localStorage.setItem(`unlock-avisos:${CONFIG.loja}:${PAGINA}`, ""); c.remove(); aviso("Dá para ligar depois no sininho lá em cima"); };
}
let PAGINA = "";

// A página acabou de se recarregar por causa de uma versão nova do sistema (atualizar.js)?
// Então entra direto, sem a tela de "Começar", para ninguém ficar sem ver os pedidos.
function veioDeAtualizacao() {
  try {
    if (sessionStorage.getItem("atualizou-com-toque") === "1") { sessionStorage.removeItem("atualizou-com-toque"); return true; }
    const r = JSON.parse(sessionStorage.getItem("recarregou-para") || "null");
    return !!(r && Date.now() - r.t < 30e3);
  } catch { return false; }
}

export async function entrar(papel, titulo, aoEntrar) {
  PAGINA = papel;
  const chave = `unlock-sessao:${CONFIG.loja}:${papel}`;
  const gate = document.createElement("div");
  gate.className = "gate";
  const cab = `<img src="img/qz-96.png" alt=""><div><div class="tag">// Equipe ${CONFIG.nome}</div><h1>${titulo}</h1></div>`;
  gate.innerHTML = cab + `<p>Carregando…</p>`;
  document.body.appendChild(gate);
  await semearLocal();

  const liberar = (s, comToque) => {
    SESSAO = s; definirSessao(s.tok);
    // o toque que libera também ativa o som e mantém a tela ligada
    if (comToque && papel !== "dono") ativarSom();
    manterTelaLigada();
    gate.remove();
    // botão de sair no topo, com o nome de quem está usando
    const top = document.querySelector(".top");
    if (top && !top.querySelector(".js-sair")) top.insertAdjacentHTML("beforeend", `<button class="icbtn js-sair" title="Sair (${esc(s.nome)})" aria-label="Sair">${ic("logout")}</button>`);
    top?.querySelector(".js-sair")?.addEventListener("click", () => { if (confirm(`Sair da conta de ${s.nome}?`)) sair(); });
    if (top && HUB() && !top.querySelector(".js-hub")) top.insertAdjacentHTML("afterbegin", `<a class="icbtn js-hub" href="${HUBURL()}" title="Trocar de função" aria-label="Trocar de função">${ic("back")}</a>`);
    const sub = top?.querySelector(".ttl span"); if (sub) sub.textContent = `${s.nome} · ${CARGOS[s.papel]}`;
    // se o dono tirar a pessoa ou trocar o PIN dela, o aparelho sai na hora
    db.on(`equipe/${s.uid}`, async v => { if (!v || v.t > SESSAO.t || !PODE[papel].includes(v.papel)) { localStorage.removeItem(chave); if (papel !== "dono") await desligar(papel).catch(() => {}); location.reload(); } });
    if (papel !== "dono") montarAvisos(s);  // t menor = a própria troca ainda chegando
    // com o som ligado, versão nova do sistema pede um toque em vez de recarregar sozinha (atualizar.js)
    if (papel !== "dono") document.body.setAttribute("data-atualizar-com-toque", "");
    aoEntrar(s);
  };

  // o servidor recusou a sessão guardada (venceu, ou ainda é o PIN de fábrica): entra de novo com o PIN
  addEventListener("sessao-recusada", () => { if (!localStorage.getItem(chave)) return; localStorage.removeItem(chave); location.reload(); });

  // já entrou neste aparelho: confere se a pessoa continua na equipe e com o mesmo PIN
  let s = null; try { s = JSON.parse(localStorage.getItem(chave)); } catch {}
  // sessão sem o token do servidor (versão antiga) não vale mais: entra de novo com o PIN
  if (s && (s.tok || db.modo === "local") && Date.now() - s.em < VALIDADE[papel]) {
    const pub = await lerUma(`equipe/${s.uid}`);
    if (pub && pub.t === s.t && PODE[papel].includes(pub.papel)) {
      if (veioDeAtualizacao()) {
        liberar({ ...s, nome: pub.nome, papel: pub.papel }, true);
        // se o navegador não deixou o som voltar sozinho, o primeiro toque na tela religa
        if (papel !== "dono") addEventListener("pointerdown", () => ativarSom(), { once: true, capture: true });
        return;
      }
      gate.innerHTML = cab + `<p>Olá, <b style="color:var(--ink)">${esc(pub.nome)}</b>! ${papel === "dono" ? "Toque para começar." : "Toque para começar. Assim os alertas tocam e a tela fica ligada."}</p>
        <button class="btn lime" id="gGo">${ic(papel === "dono" ? "arrow" : "volume")} Começar</button>
        ${papel === "dono" ? "" : `<button class="btn sm" id="gTeste">${ic("volume")} Testar o som</button>`}
        <button class="btn sm ghost" id="gTroca">${ic("user")} Não é ${esc(pub.nome)}? Trocar</button>
        ${botaoInstalar("btn sm")}${voltarHub()}`;
      gate.querySelector("#gTeste")?.addEventListener("click", () => { ativarSom(); apito(papel === "cozinha" ? "pedido" : "chamado"); });
      gate.querySelector("#gTroca").onclick = () => { localStorage.removeItem(chave); escolher(); };
      gate.querySelector("#gGo").onclick = () => liberar({ ...s, nome: pub.nome, papel: pub.papel }, true);
      return;
    }
  }
  localStorage.removeItem(chave);
  escolher();

  // 1. quem é você?
  async function escolher() {
    const eq = ordenarEquipe(await lerUma("equipe") || {}).filter(([, p]) => PODE[papel].includes(p.papel));
    if (!eq.length) {
      gate.innerHTML = cab + `<p>Ninguém da equipe pode entrar aqui ainda. O dono cadastra as pessoas no painel dele, em <b>Ajustes → Equipe</b>.</p>${botaoInstalar("btn sm")}${voltarHub()}`;
      return;
    }
    if (eq.length === 1) return digitar(...eq[0]);
    gate.innerHTML = cab + `<p>Quem é você?</p>
      <div class="quem">${eq.map(([uid, p]) => `<button data-uid="${uid}"><b>${esc(p.nome)}</b><span>${CARGOS[p.papel]}</span>${ic("arrow")}</button>`).join("")}</div>
      ${botaoInstalar("btn sm")}${voltarHub()}`;
    gate.querySelector(".quem").addEventListener("click", e => { const b = e.target.closest("[data-uid]"); if (b) digitar(b.dataset.uid, eq.find(([u]) => u === b.dataset.uid)[1]); });
  }

  // 2. o PIN da pessoa
  function digitar(uid, pub) {
    gate.innerHTML = cab + `
      <p id="gMsg">Olá, <b style="color:var(--ink)">${esc(pub.nome)}</b>. Digite o seu PIN.</p>
      <div class="pin" id="gPin"><span></span><span></span><span></span><span></span></div>
      <div class="keys">${[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map(k => k === "" ? "<span></span>" : `<button data-k="${k}">${k}</button>`).join("")}</div>
      <button class="btn sm ghost" id="gVolta">${ic("back")} Não sou ${esc(pub.nome)}</button>`;
    gate.querySelector("#gVolta").onclick = escolher;
    let v = "", ocupado = false;
    const pin = gate.querySelector("#gPin");
    const pintar = () => pin.querySelectorAll("span").forEach((x, i) => x.classList.toggle("f", i < v.length));
    gate.querySelector(".keys").addEventListener("click", async e => {
      const k = e.target.closest("button")?.dataset.k; if (k == null || ocupado) return;
      navigator.vibrate?.(8);
      v = k === "⌫" ? v.slice(0, -1) : (v + k).slice(0, 4); pintar();
      if (v.length < 4) return;
      ocupado = true;
      const r = await conferirPin(uid, pub.papel, v);
      ocupado = false;
      if (r?.token) {
        const ses = { uid, nome: pub.nome, papel: pub.papel, t: pub.t, em: Date.now(), tok: r.token };
        // PIN de fábrica: antes de usar, a pessoa cria o PIN dela (o servidor não deixa fazer nada com o de fábrica)
        if (r.padrao && db.modo !== "local") return criarPin(gate, cab, ses, v, () => { localStorage.setItem(chave, JSON.stringify(ses)); liberar(ses, true); });
        localStorage.setItem(chave, JSON.stringify(ses));
        setTimeout(() => liberar(ses, true), 150);
      } else {
        pin.classList.remove("err"); void pin.offsetWidth; pin.classList.add("err");
        const ate = r?.ate ? new Date(r.ate).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
        gate.querySelector("#gMsg").textContent = r?.erro === "travado" ? `Muitos PINs errados. Por segurança, tente de novo às ${ate}.`
          : r?.erro === "rede" ? "Sem conexão. Tente de novo." : `PIN errado. Tente de novo${r?.restam ? ` (mais ${r.restam} tentativa${r.restam > 1 ? "s" : ""} antes de travar)` : ""}.`;
        navigator.vibrate?.([30, 40, 30]);
        v = ""; setTimeout(pintar, 300);
      }
    });
  }
}

// primeira entrada com o PIN de fábrica: cria o PIN novo (duas vezes, para não errar)
function criarPin(gate, cab, ses, atual, pronto) {
  let passo = 1, v = "", primeiro = "", ocupado = false;
  const tela = msg => {
    gate.innerHTML = cab + `<p id="gMsg">${msg}</p>
      <div class="pin" id="gPin"><span></span><span></span><span></span><span></span></div>
      <div class="keys">${[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map(k => k === "" ? "<span></span>" : `<button data-k="${k}">${k}</button>`).join("")}</div>`;
    gate.querySelector(".keys").addEventListener("click", tecla);
  };
  const pintar = () => gate.querySelectorAll("#gPin span").forEach((x, i) => x.classList.toggle("f", i < v.length));
  async function tecla(e) {
    const k = e.target.closest("button")?.dataset.k; if (k == null || ocupado) return;
    navigator.vibrate?.(8);
    v = k === "⌫" ? v.slice(0, -1) : (v + k).slice(0, 4); pintar();
    if (v.length < 4) return;
    if (passo === 1) { primeiro = v; v = ""; passo = 2; tela(`Digite o PIN novo <b style="color:var(--ink)">de novo</b>, para confirmar.`); return; }
    if (v !== primeiro) { v = ""; passo = 1; tela("Os dois não ficaram iguais. Crie o seu PIN de 4 números de novo."); return; }
    ocupado = true;
    const { error } = await db.sb.rpc("qs_trocar_meu_pin", { p_loja: CONFIG.loja, p_atual: atual, p_novo: v, p_token: ses.tok });
    ocupado = false;
    if (error) { v = ""; passo = 1; tela(`${esc(error.message[0].toUpperCase() + error.message.slice(1))}. Crie o seu PIN de 4 números de novo.`); return; }
    aviso("PIN novo salvo. Use ele das próximas vezes");
    pronto();
  }
  tela(`Olá, <b style="color:var(--ink)">${esc(ses.nome)}</b>. Este é o PIN de fábrica. Crie agora o seu PIN de 4 números (não use 1234, 1111 nem datas fáceis).`);
}

export function topo(titulo, sub) {
  const el = document.querySelector(".top");
  el.innerHTML = `<img src="img/qz-96.png" alt=""><div class="ttl"><b>${titulo}</b><span>${sub}</span></div><div class="sp"></div>
    <div class="conn ${db.modo === "local" ? "local" : ""}" title="${db.modo === "local" ? "Modo local: só as abas deste aparelho se falam" : "Conectado pela internet"}"><i></i>${db.modo === "local" ? "Modo local" : "Online"}</div>`;
}

let tt;
export function aviso(msg) {
  let t = document.querySelector(".toast");
  if (!t) {
    t = document.createElement("div"); t.className = "toast"; t.innerHTML = `<span class="tk">${ic("check")}</span><span></span>`; document.body.appendChild(t);
    // sai sozinho, com um toque ou arrastando para cima (como notificação do celular)
    let y0 = null;
    const fechar = () => { clearTimeout(tt); t.style.transform = ""; t.classList.remove("on"); };
    t.addEventListener("pointerdown", e => { y0 = e.clientY; });
    t.addEventListener("pointermove", e => { if (y0 == null) return; t.style.transform = `translate(-50%,${Math.min(0, e.clientY - y0)}px)`; });
    t.addEventListener("pointerup", e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; if (dy < -20 || Math.abs(dy) < 8) fechar(); else t.style.transform = ""; });
    t.addEventListener("pointercancel", () => { y0 = null; t.style.transform = ""; });
  }
  t.lastElementChild.textContent = msg; t.style.transform = ""; t.classList.add("on");
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), Math.min(6000, 2400 + String(msg).length * 35));
}

export function folhas() {
  let veil = document.querySelector(".veil");
  if (!veil) { veil = document.createElement("div"); veil.className = "veil"; document.body.appendChild(veil); }
  const fechar = () => { document.querySelectorAll(".sheet.on").forEach(s => s.classList.remove("on")); veil.classList.remove("on"); };
  veil.onclick = fechar;
  arrastarParaFechar(fechar);
  const abrir = id => { document.querySelectorAll(".sheet.on").forEach(s => s.classList.remove("on")); veil.classList.add("on"); document.getElementById(id).classList.add("on"); };
  return { abrir, fechar };
}

export function abas(aoTrocar) {
  const nav = document.querySelector(".nav");
  nav.addEventListener("click", e => {
    const b = e.target.closest("button[data-v]"); if (!b) return;
    nav.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === b.dataset.v));
    scrollTo({ top: 0 }); aoTrocar?.(b.dataset.v);
  });
}
export const selo = (id, n) => { const b = document.getElementById(id); if (!b) return; b.textContent = n; b.classList.toggle("on", n > 0); };
export { hidratar };
