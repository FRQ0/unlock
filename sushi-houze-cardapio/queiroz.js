// Queiroz Gestão: abas extras do painel do dono do Sushi Höuze.
//  * Estoque: o mesmo estoque ligado aos pratos (estoque/app.js), aqui dentro, sem PIN próprio (vale a entrada do painel)
//    e a baixa automática de cada conta fechada no salão.
//  * Promoções: cada promoção com a imagem pronta para o canal do WhatsApp e o Instagram.
import { CONFIG, esc, ic, servidor } from "./sistema.js";
import { ARTES, PRONTAS, arteURL, desenharPromo, paraBlob, fotoReduzida } from "./promos.js";

const SUPA = {
  url: "https://qpeczcshneodlxqfqtso.supabase.co",
  chave: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwZWN6Y3NobmVvZGx4cWZxdHNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyNjIzNDEsImV4cCI6MjEwOTgzODM0MX0.XTJJy9sS2KBs4CNblW6PT4OD5r0Jx30OTSUzmadDEFY",
};
const CHAVE_SESSAO = `qg-estoque-sessao:${CONFIG.loja}`;
const $ = id => document.getElementById(id);
let F = null, aviso = () => {}, selo = () => {}, iniciado = false;

const estilo = document.createElement("link");
estilo.rel = "stylesheet"; estilo.href = "queiroz.css";
document.head.appendChild(estilo);

export function iniciar(ops) {
  if (iniciado) return; iniciado = true;
  ({ F, aviso, selo } = ops);
  montarEstoque();
  montarPromocoes();
}

/* ======================= ESTOQUE ======================= */
function montarEstoque() {
  const v = $("vEstoque"); if (!v) return;
  v.innerHTML = `
    <div class="sec"><h2>Estoque</h2><span id="pill"><i></i><span>Carregando…</span></span></div>
    <div class="es-abas">
      <button class="aba on" data-aba="inicio">Início<span class="bol" id="bol" hidden></span></button>
      <button class="aba" data-aba="estoque">Insumos</button>
      <button class="aba" data-aba="pratos">Fichas</button>
      <button class="aba" data-aba="hist">Histórico</button>
      <button class="es-cfg" data-act="config" aria-label="Ajustes do estoque">${ic("gear")}</button>
    </div>
    <section class="pag on" id="p-inicio"><div class="vazio">Abrindo o estoque…</div></section>
    <section class="pag" id="p-estoque"></section>
    <section class="pag" id="p-pratos"></section>
    <section class="pag" id="p-hist"></section>
    <div class="fundo" id="fundo" data-act="fechar"></div>
    <div class="folha" id="folha"></div>
    <div class="alerta" id="alerta"><div class="alerta-box" id="alerta-box"></div></div>
    <div class="etoast" id="toast"></div>`;
  const bol = $("bol");
  new MutationObserver(() => selo("bEstq", bol.hidden ? 0 : (parseInt(bol.textContent, 10) || 0))).observe(bol, { attributes: true, childList: true, characterData: true, subtree: true });
  import("./estoque/app.js").catch(e => { console.warn(e); $("p-inicio").innerHTML = `<div class="vazio">Não consegui abrir o estoque agora. Confira a internet e abra o painel de novo.</div>`; });
}

/* ======================= PROMOÇÕES ======================= */
let sb = null;
// chamada às funções do banco direto (sem a biblioteca de 220 KB): devolve { data, error }
async function rpc(fn, args) {
  try {
    const r = await fetch(`${SUPA.url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: SUPA.chave, Authorization: `Bearer ${SUPA.chave}`, "Content-Type": "application/json" }, body: JSON.stringify(args) });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch {}
    return r.ok ? { data: j, error: null } : { data: null, error: { message: j?.message || `erro ${r.status}` } };
  } catch (e) { return { data: null, error: { message: String(e?.message || e) } }; }
}
async function banco() { return sb ??= { rpc }; }
// sessão do estoque pela entrada do painel (o servidor confere se é o dono ou o gerente)
async function sessaoEstoque(nova) {
  let t = nova ? "" : localStorage.getItem(CHAVE_SESSAO) || "";
  if (!t) { t = (await servidor("estoque")).token; localStorage.setItem(CHAVE_SESSAO, t); }
  return t;
}
const CHAVE_LOCAL = `qg-promos:${CONFIG.loja}`;
const limpar = lista => lista.map(({ id, titulo, chamada, texto, arte, foto }) => ({ id, titulo, chamada: chamada || "", texto, arte: arte || "combo", ...(foto ? { foto } : {}) }));
async function lerPromos() {
  try {
    const { data, error } = await (await banco()).rpc("est_promos_ler", { p_loja: CONFIG.loja });
    if (error) throw error;
    if (Array.isArray(data?.lista)) return data.lista;
  } catch (e) {
    console.warn(e);
    try { const v = JSON.parse(localStorage.getItem(CHAVE_LOCAL)); if (Array.isArray(v?.lista)) return v.lista; } catch {}
  }
  return PRONTAS.map(p => ({ ...p }));
}
async function gravarPromos(lista) {
  const valor = { lista: limpar(lista) };
  const salvar = async nova => (await banco()).rpc("est_promos_gravar", { p_loja: CONFIG.loja, p_token: await sessaoEstoque(nova), p_valor: valor });
  let { data, error } = await salvar(false);
  if (error && /sessao/i.test(error.message)) ({ data, error } = await salvar(true));
  if (error) {
    if (/grande/i.test(error.message)) throw new Error("As fotos ficaram pesadas demais. Volte alguma promoção para a ilustração e tente de novo.");
    throw new Error("Não consegui salvar. Confira a internet e tente de novo.");
  }
  localStorage.setItem(CHAVE_LOCAL, JSON.stringify(valor));
  return data;
}
// entra com o PIN do estoque (o mesmo da aba Estoque) para poder salvar
async function entrarComPin(pin) {
  const { data, error } = await (await banco()).rpc("est_entrar", { p_loja: CONFIG.loja, p_pin: pin });
  if (error) throw new Error("Não consegui conferir o PIN. Confira a internet.");
  if (data?.erro === "travado") throw new Error("Muitas tentativas erradas. Espere 15 minutos.");
  if (data?.erro) throw new Error(data.restam != null ? `PIN errado. Restam ${data.restam} tentativas.` : "PIN errado.");
  localStorage.setItem(CHAVE_SESSAO, data.token);
}

let PROMOS = [], promoSel = null, promoEd = null, salvando = false;
const thumbs = new Map();
const assinatura = p => JSON.stringify([p.titulo, p.chamada, p.arte, p.foto ? p.foto.length + p.foto.slice(-40) : ""]);
function miniatura(p, tam = 540) {
  const k = assinatura(p) + tam;
  if (!thumbs.has(k)) thumbs.set(k, desenharPromo(p, tam).then(c => c.toDataURL("image/jpeg", .88)).catch(() => arteURL(p.arte)));
  return thumbs.get(k);
}

function montarPromocoes() {
  const v = $("vDivulgar"); if (!v) return;
  v.innerHTML = `
    <div class="sec"><h2>Promoções</h2><button class="pmMais" id="pmMais" aria-label="Nova promoção">${ic("add")}</button></div>
    <div class="note">${ic("mega")}<span>Cada promoção já vem com a <b>imagem pronta</b> para postar no canal do WhatsApp e no Instagram. Toque numa para ver, editar ou trocar a imagem por uma foto de vocês. O <b>+</b> cria uma nova sem apagar as outras.</span></div>
    <div class="pmGrade" id="pmGrade"></div>
    <div class="panel pmSel" id="pmSel">
      <div class="pmSelTop"><div><h3 id="pmSelTit"></h3><div class="ps" id="pmSelSub"></div></div><button class="btn sm" id="pmEditar">${ic("pen")}Editar</button></div>
      <div class="pmPost"><div class="pmImg" id="pmImg"></div><div id="pmPrev"></div></div>
      <div class="pmAcoes">
        <button class="btn lime" id="pmCompartilhar">${ic("share")}Compartilhar</button>
        <button class="btn" id="pmBaixar">${ic("down")}Baixar imagem</button>
        <button class="btn" id="pmCopiar">${ic("copy")}Copiar texto</button>
        <button class="btn" id="pmPostar">${ic("mega")}Abrir canal</button>
      </div>
      <p class="ps" style="margin-top:10px">Dica: poste nos horários mais vazios para encher a casa. Em <b>Compartilhar</b>, escolha o WhatsApp: a imagem e o texto vão juntos.</p>
    </div>`;
  const sh = document.createElement("div");
  sh.className = "sheet"; sh.id = "shPromo";
  sh.innerHTML = `
    <div class="sh-top"><div class="grab"></div><div class="tag">// Promoção</div><h3 id="peTit">Nova promoção</h3></div>
    <div class="sh-body">
      <div class="pmEdPrev" id="peImg"></div>
      <div class="field"><label>Título (vai grande na imagem)</label><input id="peTitulo" maxlength="40" placeholder="Ex.: Terça do hot roll"></div>
      <div class="field"><label>Frase curta da imagem</label><input id="peChamada" maxlength="48" placeholder="Ex.: Pediu um combo, o hot sai pela metade"></div>
      <div class="field"><label>Texto da mensagem do WhatsApp</label><textarea id="peTexto" maxlength="600" placeholder="Escreva aqui…"></textarea></div>
      <div class="field"><label>Imagem</label><div class="pmArtes" id="peArtes"></div></div>
      <div class="field" id="peFotoF"><label>Ou uma foto de vocês (fica melhor ainda)</label>
        <div class="pmFotoBts"><label class="btn sm" id="peFotoBt"><input type="file" accept="image/jpeg,image/png,image/webp" id="peFotoIn" hidden>${ic("plus")}Usar foto</label><button class="btn sm" id="peFotoTira">Voltar à ilustração</button></div></div>
      <div class="field" id="pePinF" hidden><label>Para salvar, digite o PIN do estoque (o mesmo da aba Estoque)</label>
        <div style="display:flex;gap:8px"><input id="pePin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" style="flex:1"><button class="btn lime" id="peLiberar">Liberar</button></div></div>
      <p class="ps" id="peMsg"></p>
    </div>
    <div class="sh-foot" style="display:flex;gap:10px">
      <button class="btn danger" id="peApagar">${ic("trash")}Apagar</button>
      <button class="btn lime" style="flex:1" id="peSalvar">Salvar promoção</button>
    </div>`;
  document.body.appendChild(sh);
  $("peArtes").innerHTML = Object.entries(ARTES).map(([k, nome]) => `<button type="button" data-arte="${k}"><img src="${arteURL(k)}" alt=""><span>${nome}</span></button>`).join("");
  ligarPromocoes();
  lerPromos().then(l => { PROMOS = l; promoSel = PROMOS[0]?.id || null; desenharPromos(); });
}

function desenharPromos() {
  const g = $("pmGrade");
  g.innerHTML = PROMOS.map(p => `<button class="pmCard${p.id === promoSel ? " on" : ""}" data-pm="${esc(p.id)}"><span class="pmTh" data-th="${esc(p.id)}"></span>${p.foto ? '<span class="pmFoto">FOTO</span>' : ""}<b>${esc(p.titulo || "Sem título")}</b><small>${esc(p.chamada || "")}</small></button>`).join("")
    + `<button class="pmCard pmNova" data-pm-nova><span class="ni">${ic("add")}</span>Nova promoção</button>`;
  PROMOS.forEach(p => miniatura(p, 360).then(u => { const e = g.querySelector(`[data-th="${CSS.escape(p.id)}"]`); if (e) e.style.backgroundImage = `url("${u}")`; }));
  desenharSelecionada();
}
function desenharSelecionada() {
  const p = PROMOS.find(x => x.id === promoSel) || PROMOS[0];
  $("pmSel").hidden = !p; if (!p) return;
  promoSel = p.id;
  $("pmSelTit").textContent = p.titulo || "Sem título";
  $("pmSelSub").textContent = p.chamada || "";
  $("pmPrev").textContent = p.texto || "";
  $("pmImg").innerHTML = "";
  miniatura(p, 1080).then(u => { if (promoSel === p.id) $("pmImg").innerHTML = `<img src="${u}" alt="Imagem da promoção">`; });
}
const promoAtual = () => PROMOS.find(x => x.id === promoSel);
async function imagemArquivo(p) {
  const b = await paraBlob(await desenharPromo(p), "image/png");
  const nome = (p.titulo || "promocao").normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "promocao";
  return new File([b], `${nome}.png`, { type: "image/png" });
}
function baixar(arq) { const u = URL.createObjectURL(arq), a = document.createElement("a"); a.href = u; a.download = arq.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }

function abrirPromo(id) {
  const p = id ? PROMOS.find(x => x.id === id) : null;
  promoEd = p ? { ...p } : { id: "p" + Date.now().toString(36), titulo: "", chamada: "", texto: "", arte: "combo", nova: true };
  $("peTit").textContent = p ? "Editar promoção" : "Nova promoção";
  $("peTitulo").value = promoEd.titulo; $("peChamada").value = promoEd.chamada || ""; $("peTexto").value = promoEd.texto;
  $("peApagar").hidden = !p; $("peMsg").textContent = ""; $("pePinF").hidden = true;
  desenharEditor(); F.abrir("shPromo");
}
let tEd;
function desenharEditor() {
  if (!promoEd) return;
  $("peArtes").querySelectorAll("[data-arte]").forEach(b => b.classList.toggle("on", !promoEd.foto && b.dataset.arte === promoEd.arte));
  $("peFotoBt").classList.toggle("off", salvando);
  $("peFotoTira").disabled = !promoEd.foto;
  clearTimeout(tEd);
  tEd = setTimeout(() => { const e = { ...promoEd, titulo: promoEd.titulo || "Sua promoção" }; miniatura(e, 640).then(u => { $("peImg").innerHTML = `<img src="${u}" alt="">`; }); }, 180);
}
async function gravarLista(nova) {
  try { await gravarPromos(nova); }
  catch (e) {
    if (e.pin) { $("pePinF").hidden = false; $("pePin").focus(); throw new Error("Digite o PIN do estoque e toque em Liberar"); }
    throw e;
  }
  PROMOS = nova; desenharPromos();
}

function ligarPromocoes() {
  $("pmGrade").addEventListener("click", e => {
    if (e.target.closest("[data-pm-nova]")) return abrirPromo(null);
    const id = e.target.closest("[data-pm]")?.dataset.pm; if (!id) return;
    if (id === promoSel) return abrirPromo(id);
    promoSel = id; $("pmGrade").querySelectorAll(".pmCard").forEach(b => b.classList.toggle("on", b.dataset.pm === id)); desenharSelecionada();
    $("pmSel").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("pmMais").onclick = () => abrirPromo(null);
  $("pmEditar").onclick = () => abrirPromo(promoSel);
  $("pmCompartilhar").onclick = async () => {
    const p = promoAtual(); if (!p) return;
    try {
      const arq = await imagemArquivo(p);
      if (navigator.canShare?.({ files: [arq] })) {
        try { await navigator.clipboard.writeText(p.texto || ""); } catch {}
        await navigator.share({ files: [arq], text: p.texto || "" });
      } else { baixar(arq); try { await navigator.clipboard.writeText(p.texto || ""); } catch {} aviso("Imagem baixada e texto copiado"); }
    } catch (e) { if (e?.name !== "AbortError") aviso("Não deu para compartilhar. Use Baixar imagem"); }
  };
  $("pmBaixar").onclick = async () => { const p = promoAtual(); if (!p) return; try { baixar(await imagemArquivo(p)); aviso("Imagem baixada"); } catch { aviso("Não deu para gerar a imagem"); } };
  $("pmCopiar").onclick = async () => { const t = promoAtual()?.texto || ""; try { await navigator.clipboard.writeText(t); aviso("Texto copiado! Agora é só colar no canal"); } catch { aviso("Não deu para copiar. Segure o texto e copie"); } };
  $("pmPostar").onclick = async () => {
    try { await navigator.clipboard.writeText(promoAtual()?.texto || ""); } catch {}
    if (CONFIG.canalWhatsApp) { open(CONFIG.canalWhatsApp, "_blank"); aviso("Texto copiado. Cole no canal e envie"); }
    else aviso("Texto copiado. O link do canal ainda vai ser configurado");
  };
  ["peTitulo", "peChamada", "peTexto"].forEach(i => $(i).addEventListener("input", () => {
    promoEd.titulo = $("peTitulo").value; promoEd.chamada = $("peChamada").value; promoEd.texto = $("peTexto").value;
    if (i !== "peTexto") desenharEditor();
  }));
  $("peArtes").addEventListener("click", e => { const k = e.target.closest("[data-arte]")?.dataset.arte; if (!k || !promoEd) return; promoEd.arte = k; delete promoEd.foto; desenharEditor(); });
  $("peFotoIn").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f || salvando) return;
    salvando = true; desenharEditor(); $("peMsg").textContent = "Preparando a foto…";
    try { promoEd.foto = await fotoReduzida(f); $("peMsg").textContent = "Foto pronta. Toque em Salvar promoção."; }
    catch { $("peMsg").textContent = "Não consegui abrir essa foto. Tente outra."; }
    salvando = false; desenharEditor();
  };
  $("peFotoTira").onclick = () => { if (!promoEd) return; delete promoEd.foto; desenharEditor(); };
  $("peLiberar").onclick = async () => {
    const pin = $("pePin").value.trim();
    if (!/^\d{4,8}$/.test(pin)) { aviso("Digite o PIN do estoque"); return; }
    try { await entrarComPin(pin); $("pePin").value = ""; $("pePinF").hidden = true; aviso("Liberado. Agora toque em Salvar"); }
    catch (e) { aviso(e.message); }
  };
  $("peSalvar").onclick = async () => {
    if (!promoEd || salvando) return;
    const d = { ...promoEd, titulo: $("peTitulo").value.trim(), chamada: $("peChamada").value.trim(), texto: $("peTexto").value.trim() };
    if (!d.titulo) { aviso("Dê um título para a promoção"); return; }
    if (!d.texto) d.texto = d.titulo + (d.chamada ? "\n\n" + d.chamada : "");
    delete d.nova;
    const nova = promoEd.nova ? [d, ...PROMOS] : PROMOS.map(x => x.id === d.id ? d : x);
    salvando = true; $("peSalvar").disabled = true;
    try { await gravarLista(nova); promoSel = d.id; desenharPromos(); F.fechar(); aviso("Promoção salva"); }
    catch (e) { aviso(e.message); }
    salvando = false; $("peSalvar").disabled = false;
  };
  $("peApagar").onclick = async () => {
    if (!promoEd || promoEd.nova) return;
    if (!confirm(`Apagar a promoção "${promoEd.titulo}"?`)) return;
    try { await gravarLista(PROMOS.filter(x => x.id !== promoEd.id)); promoSel = PROMOS[0]?.id || null; desenharPromos(); F.fechar(); aviso("Promoção apagada"); }
    catch (e) { aviso(e.message); }
  };
}
