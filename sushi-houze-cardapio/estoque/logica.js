// =====================================================================
//  ESTOQUE LIGADO AOS PRATOS · regras (sem tela, dá para testar sozinho)
//  Insumo = o que se compra (salmão em g, coca em un...).
//  Ficha  = quanto de cada insumo um prato do cardápio usa.
//  Cada mudança vira um "patch" { caminho: valor } que vai igual para o
//  banco ou para a cópia local. { $inc: n } soma (atômico no banco).
// =====================================================================

export const UNIDADES = ["g", "kg", "ml", "L", "un", "folha", "porção"];

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const r3 = v => Math.round(v * 1000) / 1000;

export function estadoVazio() {
  return { insumos: {}, fichas: {}, movs: {}, cfg: { alerta: 2, ligado: true, ligadoEm: Date.now() } };
}

// o banco devolve listas como objeto às vezes: normaliza
export const ficha = (S, id) => { const f = S.fichas?.[id]; return !f ? [] : Array.isArray(f) ? f.filter(Boolean) : Object.values(f).filter(Boolean); };
export const temFicha = (S, id) => ficha(S, id).length > 0;
export const idsComFicha = S => Object.keys(S.fichas || {}).filter(id => temFicha(S, id));
export const qtdDe = (S, i) => Math.max(0, S.insumos?.[i]?.qtd || 0);

export function possivel(S, pratoId) {
  const f = ficha(S, pratoId);
  if (!f.length) return null;
  let n = Infinity, limita = null;
  for (const l of f) {
    const ins = S.insumos?.[l.i];
    if (!ins || !(l.q > 0)) continue;
    const k = Math.floor(r3(qtdDe(S, l.i) / l.q));
    if (k < n) { n = k; limita = l.i; }
  }
  if (n === Infinity) return null;
  return { n, limita };
}

export function situacaoPrato(S, pratoId) {
  const p = possivel(S, pratoId);
  if (!p) return { nivel: "sem", n: null, limita: null };
  const nivel = p.n === 0 ? "acabou" : p.n <= (S.cfg?.alerta ?? 2) ? "acabando" : "ok";
  return { nivel, ...p };
}

export const pratosQueUsam = (S, insumoId) => idsComFicha(S).filter(id => ficha(S, id).some(l => l.i === insumoId));

export function situacaoInsumo(S, insumoId) {
  const ins = S.insumos?.[insumoId];
  if (!ins) return { nivel: "sem" };
  if (qtdDe(S, insumoId) <= 0) return { nivel: "acabou" };
  if (ins.min > 0 && ins.qtd <= ins.min) return { nivel: "acabando", motivo: "min" };
  const trava = pratosQueUsam(S, insumoId).map(id => ({ id, ...situacaoPrato(S, id) }))
    .filter(s => s.limita === insumoId && s.nivel !== "ok");
  if (trava.length) return { nivel: trava.some(t => t.nivel === "acabou") ? "acabou" : "acabando", motivo: "prato", pratos: trava };
  return { nivel: "ok" };
}

// "dá para fazer" de todos os pratos com ficha (para comparar antes/depois)
export const foto = S => Object.fromEntries(idsComFicha(S).map(id => [id, possivel(S, id)]));

// pratos que acabaram de entrar no alerta entre duas fotos
export function novosAlertas(S, antes) {
  const out = [];
  for (const [id, d] of Object.entries(foto(S))) {
    const a = antes[id];
    if (!a || !d) continue;
    if (d.n < a.n && d.n <= (S.cfg?.alerta ?? 2)) out.push({ prato: id, n: d.n, limita: d.limita });
  }
  return out.sort((x, y) => x.n - y.n);
}

// ---------- patches ----------
const inc = n => ({ $inc: r3(n) });

// saída de pratos (venda à mão ou pedido do salão): [{id, qtd}]
export function patchSaida(S, itens, origem, nomeDe = id => id, t = Date.now()) {
  const p = {}, soma = {};
  let algum = false;
  for (const it of itens || []) {
    const f = ficha(S, it.id);
    const qtd = Math.max(1, Math.min(50, it.qtd | 0));
    if (!f.length) continue;
    const gasto = [];
    for (const l of f) { if (!S.insumos?.[l.i]) continue; const q = r3(l.q * qtd); soma[l.i] = (soma[l.i] || 0) + q; gasto.push({ i: l.i, q: -q }); }
    p[`movs/${novoId()}`] = { t, tipo: "venda", prato: it.id, nome: nomeDe(it.id), qtd, origem: origem || "", itens: gasto };
    algum = true;
  }
  for (const [i, q] of Object.entries(soma)) p[`insumos/${i}/qtd`] = inc(-q);
  return algum ? p : null;
}

export function patchCompra(S, insumoId, qtd, valor = 0, t = Date.now()) {
  if (!S.insumos?.[insumoId] || !(qtd > 0)) return null;
  const p = { [`insumos/${insumoId}/qtd`]: inc(qtd) };
  if (valor > 0) p[`insumos/${insumoId}/custo`] = valor / qtd;
  p[`movs/${novoId()}`] = { t, tipo: "compra", insumo: insumoId, qtd, valor: valor || 0 };
  return p;
}

export function patchContagem(S, insumoId, qtdReal, t = Date.now()) {
  if (!S.insumos?.[insumoId] || !(qtdReal >= 0)) return null;
  return { [`insumos/${insumoId}/qtd`]: r3(qtdReal), [`movs/${novoId()}`]: { t, tipo: "ajuste", insumo: insumoId, qtd: r3(qtdReal - qtdDe(S, insumoId)) } };
}

export function patchPerda(S, insumoId, qtd, t = Date.now()) {
  if (!S.insumos?.[insumoId] || !(qtd > 0)) return null;
  return { [`insumos/${insumoId}/qtd`]: inc(-qtd), [`movs/${novoId()}`]: { t, tipo: "perda", insumo: insumoId, qtd } };
}

// pedidos do salão que entram no estoque: conta fechada (pago) depois de ligar
export function pedidosParaDescontar(S, pedidos) {
  if (!S.cfg?.ligado) return [];
  return Object.entries(pedidos || {}).filter(([, p]) => p && p.pago && (p.pagoEm || 0) >= (S.cfg.ligadoEm || 0)
    && (p.itens || []).some(i => temFicha(S, i.id)));
}
export const origemPedido = p => /^\d+$/.test(String(p.mesa)) ? `Mesa ${p.mesa}` : String(p.mesa || "Salão");

// aplica um patch na cópia local (mesma regra do banco)
export function aplicar(S, patch) {
  for (const [cam, v] of Object.entries(patch || {})) {
    const ks = cam.split("/"), ult = ks.pop();
    let o = S;
    for (const k of ks) o = (o[k] ??= {});
    if (v && typeof v === "object" && "$inc" in v) o[ult] = r3((o[ult] || 0) + v.$inc);
    else if (v == null) delete o[ult];
    else o[ult] = v;
  }
  return S;
}

export function valorEmEstoque(S) {
  return Object.entries(S.insumos || {}).reduce((s, [id, i]) => s + (i.custo > 0 ? i.custo * qtdDe(S, id) : 0), 0);
}

// ---------- formatação ----------
const nf = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("pt-BR", { maximumFractionDigits: d });
export function qtdTxt(q, un) {
  if (un === "g" && Math.abs(q) >= 1000) return `${nf(q / 1000)} kg`;
  if (un === "ml" && Math.abs(q) >= 1000) return `${nf(q / 1000)} L`;
  if (un === "un") return `${nf(q, 1)} ${Math.abs(q) === 1 ? "unid." : "unids."}`;
  if (un === "folha") return `${nf(q, 1)} ${Math.abs(q) === 1 ? "folha" : "folhas"}`;
  if (un === "porção") return `${nf(q, 1)} ${Math.abs(q) === 1 ? "porção" : "porções"}`;
  return `${nf(q)} ${un}`;
}
export const brl = v => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const pratosTxt = n => n === 1 ? "1 prato" : `${n} pratos`;
