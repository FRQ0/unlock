// Estoque no painel do dono (só carrega quando abre a aba Estoque).
// Cada pedido desconta sozinho no banco (gatilho em qs_no). Aqui o dono ou gerente:
//  * cadastra o item, diz quais pratos gastam ele e a partir de quanto avisa que está acabando;
//  * lança o que chegou, a contagem (quanto tem de verdade) e perdas;
//  * vê desde a última contagem quanto entrou, quanto saiu e quanto sobra.
// Quem entra no painel como dono ou gerente já tem a sessão da equipe: não pede PIN de novo.
// (O campo de PIN só aparece no modelo antigo do banco, sem sessões.)
import { CONFIG, MENU, ITEM, db, esc, ic } from "./sistema.js";

const fmt = n => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const dia = ms => new Date(ms).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const hm = ms => new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const NOME_TIPO = { entrada: "Chegou", venda: "Vendido", devolucao: "Pedido apagado", contagem: "Contagem", perda: "Perda", inicio: "Começou com" };
const UNIDADES = ["un", "kg", "L", "cx", "pct"];

let pin = null, liberado = false, tentou = false, dados = { itens: [], movs: [] }, raiz = null, F = null, aviso = () => {}, carregando = false, editando = null, mexendo = null, tipoMov = "entrada";

async function rpc(fn, args) {
  if (!db.sb) throw new Error("O estoque precisa do sistema online");
  const { data, error } = await db.sb.rpc(fn, { p_loja: CONFIG.loja, p_pin: pin, ...args });
  if (error) throw new Error(/PIN/i.test(error.message) ? "Sem permissão para o estoque. Entre como dono ou gerente" : error.message);
  return data;
}

export async function recarregar() {
  if (carregando) return;
  carregando = true;
  try { dados = await rpc("qs_estoque_ler", {}); liberado = true; desenhar(); }
  catch (e) { if (liberado || pin) aviso(e.message); liberado = false; pin = null; desenhar(); }
  carregando = false; tentou = true;
}

// resumo de um item desde a última contagem (ou desde que foi criado)
function resumo(it) {
  const desde = it.contado_em || 0, movs = dados.movs.filter(m => m.i === it.id);
  let entrou = 0, saiu = 0, perdas = 0, hoje = 0;
  const h0 = new Date(); h0.setHours(0, 0, 0, 0);
  for (const m of movs) {
    const q = Number(m.q);
    if (m.w > desde) {
      if (m.t === "entrada") entrou += q;
      else if (m.t === "venda" || m.t === "devolucao") saiu -= q;
      else if (m.t === "perda") perdas -= q;
    }
    if (m.w >= h0.getTime() && (m.t === "venda" || m.t === "devolucao")) hoje -= q;
  }
  const ultimaCont = movs.find(m => m.t === "contagem");
  return { entrou, saiu, perdas, hoje, desde, ultimaCont };
}

function desenhar() {
  if (!raiz) return;
  if (!db.sb) { raiz.innerHTML = `<div class="note">${ic("shield")}<span>O estoque funciona com o sistema online.</span></div>`; return; }
  if (!liberado) {
    if (!tentou) { raiz.innerHTML = `<div class="ps">Abrindo o estoque…</div>`; return; }
    raiz.innerHTML = `
      <div class="note">${ic("cube")}<span>Cada pedido desconta sozinho do estoque. Quando chegar mercadoria, toque em <b>Chegou</b>. Para conferir, conte o que tem e toque em <b>Contei</b>: o sistema mostra quanto entrou, quanto saiu e se sobrou ou faltou.</span></div>
      <div class="panel"><div class="field"><label>Saia e entre de novo no painel como dono ou gerente. Se pedir, digite o PIN do dono ou do gerente</label>
        <div style="display:flex;gap:8px"><input id="esPin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" style="flex:1"><button class="btn lime" id="esAbrir">Abrir</button></div></div></div>`;
    return;
  }
  const itens = dados.itens || [];
  const baixos = itens.filter(i => Number(i.saldo) <= Number(i.minimo));
  document.getElementById("esResumo").textContent = itens.length ? (baixos.length ? `${baixos.length} acabando` : `${itens.length} itens`) : "";
  raiz.innerHTML = `
    <div class="note">${ic("cube")}<span>Cada pedido desconta sozinho. <b>Chegou</b>: soma o que entrou. <b>Contei</b>: você diz quanto tem de verdade e o sistema mostra a diferença.</span></div>
    <button class="btn lime full" id="esNovo" style="margin-bottom:14px">${ic("plus")} Novo item do estoque</button>
    ${itens.length ? "" : `<div class="panel"><div class="ps">Nenhum item ainda. Comece pelos que mais acabam, como o pão de hambúrguer e a Coca-Cola. Em cada item você escolhe quais pratos do cardápio gastam ele.</div></div>`}
    ${itens.map(it => {
      const r = resumo(it), s = Number(it.saldo), mn = Number(it.minimo), baixo = s <= mn;
      const pratos = Object.keys(it.itens || {}).map(id => ITEM[id]?.nome).filter(Boolean);
      return `<div class="panel esI${baixo ? " baixo" : ""}">
        <div class="esTop"><div class="esNm"><b>${esc(it.nome)}</b><span>${pratos.length ? esc(pratos.slice(0, 3).join(", ")) + (pratos.length > 3 ? ` e mais ${pratos.length - 3}` : "") : "Nenhum prato ligado: não desconta sozinho"}</span></div>
          <div class="esSaldo"><b class="${s <= 0 ? "late" : baixo ? "warn" : ""}">${fmt(s)}</b><span>${esc(it.unidade)}</span></div></div>
        <div class="esLinha">${r.desde ? `Desde a contagem de ${dia(r.desde)}` : "Desde o começo"}: entrou <b>${fmt(r.entrou)}</b> · saiu <b>${fmt(r.saiu)}</b>${r.perdas ? ` · perdas <b>${fmt(r.perdas)}</b>` : ""} · sobra <b>${fmt(s)}</b></div>
        <div class="esLinha">Vendido hoje: <b>${fmt(r.hoje)}</b> · Avisa quando chegar a <b>${fmt(mn)}</b>${it.esgotar ? " · sai do cardápio no zero" : ""}</div>
        <div class="esBts"><button class="btn sm" data-mov="entrada" data-id="${esc(it.id)}">${ic("plus")} Chegou</button><button class="btn sm" data-mov="contagem" data-id="${esc(it.id)}">${ic("check")} Contei</button><button class="btn sm" data-ed="${esc(it.id)}">${ic("pen")} Editar</button></div>
      </div>`;
    }).join("")}`;
}

// ---------- folha: novo item / editar ----------
function folhaItem(it) {
  editando = it ? it.id : null;
  const sel = { ...(it?.itens || {}) };
  const cats = [...new Set(MENU.map(p => p.cat))];
  document.getElementById("eiTit").textContent = it ? it.nome : "Novo item do estoque";
  document.getElementById("eiNome").value = it?.nome || "";
  document.getElementById("eiMin").value = it ? fmt(it.minimo).replace(/\./g, "") : "";
  document.getElementById("eiSaldoF").hidden = !!it; document.getElementById("eiSaldo").value = "";
  document.getElementById("eiEsg").classList.toggle("on", !!it?.esgotar);
  document.getElementById("eiApagar").hidden = !it;
  unidade = it?.unidade || "un";
  document.getElementById("eiUn").innerHTML = UNIDADES.map(u => `<button class="${u === unidade ? "on" : ""}" data-u="${u}">${u}</button>`).join("");
  document.getElementById("eiPratos").innerHTML = cats.map(c => `<div class="eiCat">${esc(c)}</div>` + MENU.filter(p => p.cat === c).map(p => `
    <label class="eiP"><input type="checkbox" data-p="${p.id}" ${sel[p.id] ? "checked" : ""}><span>${esc(p.nome)}</span>
      <input class="eiQ" data-q="${p.id}" inputmode="decimal" value="${sel[p.id] ? fmt(sel[p.id]) : "1"}" aria-label="Quanto gasta" ${sel[p.id] ? "" : "hidden"}></label>`).join("")).join("");
  const movs = it ? dados.movs.filter(m => m.i === it.id).slice(0, 30) : [];
  document.getElementById("eiHist").innerHTML = movs.length ? `<div class="eiCat">Últimas mudanças</div>` + movs.map(m =>
    `<div class="eiH"><span>${hm(m.w)} · ${NOME_TIPO[m.t] || m.t}${m.o && m.t !== "inicio" ? ` · ${esc(m.o)}` : ""}</span><b class="${Number(m.q) < 0 ? "late" : ""}">${Number(m.q) > 0 ? "+" : ""}${fmt(m.q)}</b></div>`).join("") : "";
  F.abrir("shEstItem");
}
let unidade = "un";
const num = v => { const n = Number(String(v || "").trim().replace(/\./g, "").replace(",", ".")); return isFinite(n) ? n : NaN; };

async function salvarItem() {
  const nome = document.getElementById("eiNome").value.trim();
  if (nome.length < 2) return aviso("Digite o nome do item");
  const minimo = num(document.getElementById("eiMin").value || "0");
  if (!(minimo >= 0)) return aviso("Quantidade do aviso inválida");
  const itens = {};
  document.querySelectorAll("#eiPratos [data-p]:checked").forEach(c => {
    const q = num(document.querySelector(`#eiPratos [data-q="${c.dataset.p}"]`).value || "1");
    if (q > 0) itens[c.dataset.p] = q;
  });
  const item = { id: editando, nome, unidade, minimo, itens, esgotar: document.getElementById("eiEsg").classList.contains("on") };
  if (!editando) { const s = num(document.getElementById("eiSaldo").value || "0"); if (!(s >= 0)) return aviso("Quantidade inválida"); item.saldo = s; }
  const b = document.getElementById("eiSalvar"); b.disabled = true;
  try { await rpc("qs_estoque_salvar", { p_item: item }); F.fechar(); aviso(editando ? "Item atualizado" : `${nome} entrou no estoque`); await recarregar(); window.dispatchEvent(new Event("estoque-mudou")); }
  catch (e) { aviso(e.message); }
  b.disabled = false;
}

// ---------- folha: chegou / contei / perda ----------
function folhaMov(id, tipo) {
  mexendo = dados.itens.find(i => i.id === id); if (!mexendo) return;
  tipoMov = tipo;
  document.getElementById("emTit").textContent = mexendo.nome;
  document.getElementById("emQ").value = "";
  desenharMov();
  F.abrir("shEstMov");
  setTimeout(() => document.getElementById("emQ").focus(), 350);
}
function desenharMov() {
  document.querySelectorAll("#emTipo button").forEach(b => b.classList.toggle("on", b.dataset.t === tipoMov));
  const u = mexendo.unidade, s = fmt(mexendo.saldo);
  document.getElementById("emL").textContent = tipoMov === "entrada" ? `Quantos ${u} chegaram?` : tipoMov === "contagem" ? `Quantos ${u} tem agora, contando na mão?` : `Quantos ${u} perderam ou estragaram?`;
  document.getElementById("emDica").textContent = tipoMov === "contagem" ? `Pelo sistema tem ${s} ${u}. Depois de salvar mostro se sobrou ou faltou.` : `Pelo sistema tem ${s} ${u} agora.`;
}
async function salvarMov() {
  const q = num(document.getElementById("emQ").value);
  if (!(q >= 0)) return aviso("Digite a quantidade");
  const obs = document.getElementById("emObs").value.trim() || null;
  const b = document.getElementById("emSalvar"); b.disabled = true;
  try {
    const r = await rpc("qs_estoque_mexer", { p_item: mexendo.id, p_tipo: tipoMov, p_qtd: q, p_obs: obs });
    F.fechar(); document.getElementById("emObs").value = "";
    const u = mexendo.unidade, d = Number(r.diferenca);
    aviso(tipoMov === "entrada" ? `Somado: agora tem ${fmt(r.depois)} ${u}`
      : tipoMov === "perda" ? `Perda lançada: agora tem ${fmt(r.depois)} ${u}`
      : d === 0 ? "Contagem bateu certinho" : d < 0 ? `Faltaram ${fmt(-d)} ${u} em relação ao sistema` : `Sobraram ${fmt(d)} ${u} a mais que o sistema`);
    await recarregar(); window.dispatchEvent(new Event("estoque-mudou"));
  } catch (e) { aviso(e.message); }
  b.disabled = false;
}

// ---------- montagem ----------
const CSS = `
.esI .esTop{display:flex;gap:12px;align-items:flex-start}
.esNm{flex:1;min-width:0}.esNm b{display:block;font-size:15.5px}.esNm span{font-size:12.5px;color:var(--mute)}
.esSaldo{text-align:right}.esSaldo b{display:block;font-family:var(--display);font-size:28px;line-height:1}.esSaldo span{font-size:12px;color:var(--mute)}
.esI.baixo{border-color:rgba(255,181,71,.45)}
.esLinha{font-size:13px;color:var(--mute);margin-top:8px;line-height:1.4}.esLinha b{color:var(--ink)}
.esBts{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.esBts .btn{flex:1}
.esChips{display:flex;gap:6px;flex-wrap:wrap}.esChips button{height:38px;min-width:48px;padding:0 14px;border-radius:999px;border:1px solid var(--line2);font-weight:700;font-size:13.5px;color:var(--mute)}
.esChips button.on{background:var(--lime);border-color:var(--lime);color:var(--p-fundo)}
.eiCat{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin:14px 0 4px}
.eiP{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:14px}
.eiP>input[type=checkbox]{width:20px;height:20px;accent-color:var(--lime);flex:none}.eiP span{flex:1}
.eiQ{width:64px;padding:8px;border-radius:10px;background:var(--bg3);border:1px solid var(--line2);text-align:center;font-size:14px}
.eiH{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--line);font-size:13px;color:var(--mute)}.eiH b{color:var(--ink)}
.esRow{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:4px 0 12px;font-size:14px}`;

export function montarEstoque(el, folhasObj, avisoFn) {
  if (raiz) { recarregar(); return; }
  raiz = el; F = folhasObj; aviso = avisoFn;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  document.body.insertAdjacentHTML("beforeend", `
<div class="sheet" id="shEstItem">
  <div class="sh-top"><div class="grab"></div><div class="tag">// Estoque</div><h3 id="eiTit">Novo item</h3></div>
  <div class="sh-body">
    <div class="field"><label>Nome do item</label><input id="eiNome" maxlength="60" placeholder="Ex.: Pão de hambúrguer, Coca-Cola lata" autocomplete="off"></div>
    <div class="field"><label>Contado em</label><div class="esChips" id="eiUn"></div></div>
    <div class="field" id="eiSaldoF"><label>Quanto tem agora</label><input id="eiSaldo" inputmode="decimal" placeholder="0"></div>
    <div class="field"><label>Avisar que está acabando quando chegar a</label><input id="eiMin" inputmode="decimal" placeholder="Ex.: 5"></div>
    <div class="esRow"><span>Tirar os pratos do cardápio quando zerar<br><span class="ps">Voltam sozinhos quando você lançar que chegou.</span></span><button class="sw" id="eiEsg" aria-label="Tirar do cardápio quando zerar"></button></div>
    <div class="field"><label>Pratos que gastam este item (e quanto cada um gasta)</label><div id="eiPratos"></div></div>
    <div id="eiHist"></div>
  </div>
  <div class="sh-foot" style="display:flex;gap:8px"><button class="btn danger" id="eiApagar">${ic("trash")}</button><button class="btn lime" style="flex:1" id="eiSalvar">Salvar</button></div>
</div>
<div class="sheet" id="shEstMov">
  <div class="sh-top"><div class="grab"></div><div class="tag">// Estoque</div><h3 id="emTit">Item</h3></div>
  <div class="sh-body">
    <div class="esChips" id="emTipo" style="margin:4px 0 14px"><button data-t="entrada">Chegou</button><button data-t="contagem">Contei</button><button data-t="perda">Perdeu ou estragou</button></div>
    <div class="field"><label id="emL">Quantos chegaram?</label><input id="emQ" inputmode="decimal" placeholder="0" autocomplete="off"></div>
    <p class="ps" id="emDica"></p>
    <div class="field"><label>Observação (opcional)</label><input id="emObs" maxlength="140" placeholder="Ex.: nota do fornecedor, quem contou"></div>
  </div>
  <div class="sh-foot"><button class="btn lime full" id="emSalvar">Salvar</button></div>
</div>`);
  raiz.addEventListener("click", async e => {
    if (e.target.closest("#esAbrir")) {
      const v = document.getElementById("esPin").value.trim();
      if (!/^\d{4,6}$/.test(v)) return aviso("Digite o PIN");
      pin = v; await recarregar(); return;
    }
    if (e.target.closest("#esNovo")) return folhaItem(null);
    const m = e.target.closest("[data-mov]"); if (m) return folhaMov(m.dataset.id, m.dataset.mov);
    const ed = e.target.closest("[data-ed]"); if (ed) return folhaItem(dados.itens.find(i => i.id === ed.dataset.ed));
  });
  raiz.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "esPin") document.getElementById("esAbrir").click(); });
  document.getElementById("eiUn").addEventListener("click", e => { const b = e.target.closest("[data-u]"); if (!b) return; unidade = b.dataset.u; document.querySelectorAll("#eiUn button").forEach(x => x.classList.toggle("on", x === b)); });
  document.getElementById("eiEsg").onclick = e => e.currentTarget.classList.toggle("on");
  document.getElementById("eiPratos").addEventListener("change", e => {
    const c = e.target.closest("[data-p]"); if (!c) return;
    document.querySelector(`#eiPratos [data-q="${c.dataset.p}"]`).hidden = !c.checked;
    const nome = document.getElementById("eiNome");
    if (c.checked && !nome.value.trim()) nome.value = ITEM[c.dataset.p]?.nome || "";
  });
  document.getElementById("eiSalvar").onclick = salvarItem;
  document.getElementById("eiApagar").onclick = async () => {
    const it = dados.itens.find(i => i.id === editando); if (!it) return;
    if (!confirm(`Apagar ${it.nome} do estoque? O histórico dele também sai.`)) return;
    try { await rpc("qs_estoque_apagar", { p_item: it.id }); F.fechar(); aviso("Item apagado"); await recarregar(); window.dispatchEvent(new Event("estoque-mudou")); } catch (er) { aviso(er.message); }
  };
  document.getElementById("emTipo").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; tipoMov = b.dataset.t; desenharMov(); });
  document.getElementById("emSalvar").onclick = salvarMov;
  document.getElementById("emQ").addEventListener("keydown", e => { if (e.key === "Enter") salvarMov(); });
  recarregar();
}
