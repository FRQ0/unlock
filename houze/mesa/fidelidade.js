// Cartão fidelidade com selos: "que gastem mais e voltem mais".
// - 1 selo por visita com conta a partir de CONFIG.fidelidade.minimo por pessoa (2 selos acima de dobroAcima)
// - os selos vencem se a pessoa ficar validadeDias sem voltar
// - o cartão é achado pelo celular, mas o banco guarda só um código embaralhado e os 4 últimos dígitos
import { CONFIG, ITEM, db } from "./sistema.js";

export const FID = CONFIG.fidelidade;
export const PREMIO = ITEM[FID.premio];
const LOCAL = `unlock-fid:${CONFIG.loja}`;

export const caminhoCartao = k => `/cartoes/${CONFIG.loja}/${k}`;
export async function chaveDoCelular(tel) {
  const dig = String(tel).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${CONFIG.loja}:${dig}`));
  return [...new Uint8Array(buf)].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}
export const celularValido = tel => /^\d{10,11}$/.test(String(tel).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""));

// cartão salvo neste celular
export const meuCartao = () => { try { return JSON.parse(localStorage.getItem(LOCAL)); } catch { return null; } };
export const guardarCartao = c => c ? localStorage.setItem(LOCAL, JSON.stringify(c)) : localStorage.removeItem(LOCAL);

// lê um valor uma vez só
export const lerUmaVez = cam => new Promise(res => { let off = null, feito = false; off = db.on(cam, v => { if (feito) return; feito = true; res(v); setTimeout(() => off && off()); }); if (feito && off) setTimeout(off); });

export const vencido = c => !!(c && c.tSelo && Date.now() - c.tSelo > FID.validadeDias * 864e5);
export const selosValendo = c => (!c || vencido(c)) ? 0 : (c.selos || 0);
export const selosDaVisita = porPessoa => porPessoa >= FID.dobroAcima ? 2 : porPessoa >= FID.minimo ? 1 : 0;
// 1 visita com selo a cada X horas: quem fecha a conta e abre outra no mesmo dia não ganha 2 vezes
export const JANELA = (FID.intervaloHoras || 12) * 3600e3;
export const proximoSelo = c => (c && c.tSelo ? c.tSelo + JANELA : 0);
export const podeGanharAgora = c => Date.now() >= proximoSelo(c);
export const quandoTexto = t => {
  const d = new Date(t), hoje = new Date(), amanha = new Date(Date.now() + 864e5);
  const h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === hoje.toDateString() ? `hoje às ${h}` : d.toDateString() === amanha.toDateString() ? `amanhã às ${h}` : `${d.toLocaleDateString("pt-BR")} às ${h}`;
};
export const brl0 = v => "R$ " + v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const regraTexto = () => `1 selo a cada visita com conta a partir de ${brl0(FID.minimo)} por pessoa, e 2 selos acima de ${brl0(FID.dobroAcima)}. Vale 1 visita a cada ${FID.intervaloHoras || 12} horas. Juntou ${FID.meta}, ganha ${PREMIO ? PREMIO.nome : "um prêmio"}. Os selos valem por ${FID.validadeDias} dias desde a última visita.`;

export async function criarCartao(nome, tel) {
  const k = await chaveDoCelular(tel);
  const final = String(tel).replace(/\D/g, "").slice(-4);
  const atual = await lerUmaVez(caminhoCartao(k));
  if (!atual) await db.set(caminhoCartao(k), { nome: nome.trim().slice(0, 30), final, selos: 0, visitas: 0, tSelo: 0, criado: Date.now() });
  const c = { k, nome: (atual?.nome || nome.trim()).slice(0, 30), final };
  guardarCartao(c);
  return c;
}

// presença na mesa: o garçom vê quem está com cartão e dá os selos ao fechar a conta
export const caminhoMesa = mesa => `fidmesa/${mesa}`;
export const marcarNaMesa = (mesa, c) => db.set(`${caminhoMesa(mesa)}/${c.k}`, { nome: c.nome, final: c.final, t: Date.now() });

// fechar a conta: cada cartão da mesa ganha os selos da visita
export async function darSelos(mesa, total) {
  const naMesa = await lerUmaVez(caminhoMesa(mesa)) || {};
  const ks = Object.keys(naMesa);
  if (!ks.length) return [];
  const ganho = selosDaVisita(total / ks.length);
  const res = [];
  for (const k of ks) {
    const c = await lerUmaVez(caminhoCartao(k));
    if (!c) continue;
    const base = selosValendo(c);
    // já ganhou selo nas últimas horas: esta conta não conta como visita nova
    if (ganho && !podeGanharAgora(c)) { res.push({ k, nome: c.nome, final: c.final, ganho: 0, selos: base, jaGanhou: true, proximo: proximoSelo(c) }); continue; }
    if (ganho) {
      try { await db.patch(caminhoCartao(k), { selos: base + ganho, visitas: (c.visitas || 0) + 1, tSelo: Date.now() }); }
      catch (e) { console.warn("Não deu para dar o selo", e); res.push({ k, nome: c.nome, final: c.final, ganho: 0, selos: base, erro: true }); continue; }
    }
    res.push({ k, nome: c.nome, final: c.final, ganho, selos: base + ganho });
  }
  await db.del(caminhoMesa(mesa));
  return res;
}

// resgatar o prêmio: lança o item de graça na comanda e desconta os selos
export async function resgatar(mesa, k) {
  const c = await lerUmaVez(caminhoCartao(k));
  if (!c || selosValendo(c) < FID.meta || !PREMIO) return false;
  await db.patch(caminhoCartao(k), { selos: selosValendo(c) - FID.meta, resgates: (c.resgates || 0) + 1 });
  await db.add("pedidos", { mesa: String(mesa), itens: [{ id: PREMIO.id, nome: `PRÊMIO: ${PREMIO.nome}`, preco: 0, qtd: 1, obs: `Cartão fidelidade de ${c.nome}` }], status: "novo", criado: Date.now(), pago: false });
  return true;
}
