// Clube de pontos: "que gastem mais e voltem mais".
// - a cada R$ 1 da conta (dividida entre os cartões da mesa) o cliente ganha FID.pontosPorReal pontos
// - troca os pontos por um prêmio do catálogo (clube-regras.js); o garçom confirma e lança de graça na comanda
// - os pontos vencem se a pessoa ficar validadeDias sem voltar
// Proteção dos dados (LGPD): o cartão é achado pelo celular, mas quem faz o código do cartão é o servidor,
// com um segredo que só ele tem. Ninguém consegue ler os cartões direto do banco nem descobrir o celular.
// O banco guarda só o primeiro nome, os 4 últimos dígitos e os pontos. Pontos só mudam pelo servidor.
import { CONFIG, ITEM, db, servidor } from "./sistema.js";
import { FID } from "./clube-regras.js";
import { normalizarCelular, celularOk } from "./celular.js";
export { FID };

// catálogo pronto para a tela: só itens que existem no cardápio, do mais barato ao mais caro
export const CATALOGO = (FID.premios || [])
  .map(p => ITEM[p.id] && { id: p.id, pontos: Math.max(1, Math.round(p.pontos)), nome: ITEM[p.id].nome, item: ITEM[p.id] })
  .filter(Boolean)
  .sort((a, b) => a.pontos - b.pontos);
export const premioPorId = id => CATALOGO.find(p => p.id === id) || null;
export const MAIS_BARATO = CATALOGO[0] || null;
const LOCAL = `unlock-fid:${CONFIG.loja}`;
const online = () => db.modo !== "local";

export const caminhoCartao = k => `/cartoes/${CONFIG.loja}/${k}`;
const digitos = tel => normalizarCelular(tel);
// só no modo local (demonstração sem banco): no online quem faz o código é o servidor
export async function chaveDoCelular(tel) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${CONFIG.loja}:${digitos(tel)}`));
  return [...new Uint8Array(buf)].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}
export const celularValido = tel => celularOk(tel);

// cartão salvo neste celular: { k, s (segredo deste aparelho), nome, final }. Cartão antigo, sem segredo, pede o celular de novo.
export const meuCartao = () => { try { const c = JSON.parse(localStorage.getItem(LOCAL)); return c && (c.s || !online()) ? c : null; } catch { return null; } };
export const guardarCartao = c => c ? localStorage.setItem(LOCAL, JSON.stringify(c)) : localStorage.removeItem(LOCAL);
const avisarMudanca = () => dispatchEvent(new Event("cartao-mudou"));

// lê um valor uma vez só
export const lerUmaVez = cam => new Promise(res => { let off = null, feito = false; off = db.on(cam, v => { if (feito) return; feito = true; res(v); setTimeout(() => off && off()); }); if (feito && off) setTimeout(off); });

// tSelo = última visita que deu pontos (o nome ficou do cartão antigo)
export const vencido = c => !!(c && c.tSelo && Date.now() - c.tSelo > FID.validadeDias * 864e5);
const saldoBruto = c => !c ? 0 : (typeof c.pontos === "number" ? c.pontos : (c.selos || 0) * (FID.pontosPorSelo || 0));
export const pontosValendo = c => (!c || vencido(c)) ? 0 : Math.max(0, Math.floor(saldoBruto(c)));
export const pontosDaVisita = porPessoa => porPessoa >= (FID.minimo || 0) ? Math.floor(porPessoa * (FID.pontosPorReal || 1)) : 0;
export const JANELA = (FID.intervaloHoras || 12) * 3600e3;
export const proximoPonto = c => (c && c.tSelo ? c.tSelo + JANELA : 0);
export const podeGanharAgora = c => Date.now() >= proximoPonto(c);
export const quandoTexto = t => {
  const d = new Date(t), hoje = new Date(), amanha = new Date(Date.now() + 864e5);
  const h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === hoje.toDateString() ? `hoje às ${h}` : d.toDateString() === amanha.toDateString() ? `amanhã às ${h}` : `${d.toLocaleDateString("pt-BR")} às ${h}`;
};
export const brl0 = v => "R$ " + v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const pts = n => `${Number(n || 0).toLocaleString("pt-BR")} ponto${n === 1 ? "" : "s"}`;
export const regraTexto = () => `Cada R$ 1 da conta vale ${pts(FID.pontosPorReal || 1)}, a partir de ${brl0(FID.minimo || 0)} por pessoa (a conta é dividida entre os cartões da mesa). Vale 1 visita a cada ${FID.intervaloHoras || 12} horas. Os pontos valem por ${FID.validadeDias} dias desde a última visita.`;

export async function criarCartao(nome, tel) {
  if (online()) {
    const r = await servidor("cartao", { acao: "abrir", nome, tel });
    const c = { k: r.k, s: r.s, nome: r.cartao.nome, final: r.cartao.final };
    guardarCartao(c); avisarMudanca();
    return c;
  }
  const k = await chaveDoCelular(tel), final = digitos(tel).slice(-4);
  const atual = await lerUmaVez(caminhoCartao(k));
  if (!atual) await db.set(caminhoCartao(k), { nome: nome.trim().split(" ")[0].slice(0, 20), final, visitas: 0, tSelo: 0, criado: Date.now(), pontos: 0 });
  const c = { k, nome: (atual?.nome || nome.trim()).slice(0, 30), final };
  guardarCartao(c);
  return c;
}
// o cliente pede para apagar os dados dele do clube (LGPD)
export async function apagarCartao() {
  const c = meuCartao(); if (!c) return;
  if (online()) await servidor("cartao", { acao: "apagar", k: c.k, s: c.s });
  else await db.del(caminhoCartao(c.k));
  guardarCartao(null);
}

// presença na mesa: o garçom vê quem está com cartão e os pontos entram ao fechar a conta
export const caminhoMesa = mesa => `fidmesa/${mesa}`;
export async function marcarNaMesa(mesa, c, quer) {
  if (online()) { await servidor("cartao", { acao: "mesa", k: c.k, s: c.s, mesa: String(mesa), ...(quer ? { quer } : {}) }); return; }
  await db.patch(`${caminhoMesa(mesa)}/${c.k}`, { nome: c.nome, final: c.final, t: Date.now(), quer: quer || null });
}
// o cliente escolhe um prêmio no celular: fica como pedido para o garçom confirmar (id vazio = desistiu)
export const pedirPremio = (mesa, c, id) => marcarNaMesa(mesa, c, id || null);

// fechar a conta: cada cartão da mesa ganha os pontos da visita (a conta é feita no servidor)
export async function darPontos(mesa, total) {
  if (online()) return (await servidor("pontos", { mesa: String(mesa), total })).ganhos || [];
  const naMesa = await lerUmaVez(caminhoMesa(mesa)) || {};
  const ks = Object.keys(naMesa);
  if (!ks.length) return [];
  const ganho = pontosDaVisita(total / ks.length), res = [];
  for (const k of ks) {
    const c = await lerUmaVez(caminhoCartao(k)); if (!c) continue;
    const base = pontosValendo(c);
    if (ganho && !podeGanharAgora(c)) { res.push({ k, nome: c.nome, final: c.final, ganho: 0, pontos: base, jaGanhou: true, proximo: proximoPonto(c) }); continue; }
    if (ganho) await db.patch(caminhoCartao(k), { pontos: base + ganho, visitas: (c.visitas || 0) + 1, tSelo: Date.now() });
    res.push({ k, nome: c.nome, final: c.final, ganho, pontos: base + ganho });
  }
  await db.del(caminhoMesa(mesa));
  return res;
}

// resgatar um prêmio (o garçom confirma): o servidor desconta os pontos e lança o item de graça na comanda
export async function resgatar(mesa, k, id) {
  if (online()) return !!(await servidor("resgatar", { mesa: String(mesa), k, id })).ok;
  const p = premioPorId(id), c = await lerUmaVez(caminhoCartao(k));
  if (!p || !c || pontosValendo(c) < p.pontos) return false;
  await db.patch(caminhoCartao(k), { pontos: pontosValendo(c) - p.pontos, resgates: (c.resgates || 0) + 1 });
  await db.add("pedidos", { mesa: String(mesa), itens: [{ id: p.id, nome: `PRÊMIO: ${p.nome}`, preco: 0, qtd: 1, obs: `Clube de pontos de ${c.nome} (${p.pontos} pontos)` }], status: "novo", criado: Date.now(), pago: false });
  await db.patch(`${caminhoMesa(mesa)}/${k}`, { quer: null }).catch(() => {});
  return true;
}
