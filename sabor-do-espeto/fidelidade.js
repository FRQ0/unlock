// Clube de pontos (substituiu o cartão de selos): "que gastem mais e voltem mais".
// - a cada R$ 1 da conta (dividida entre os cartões da mesa) o cliente ganha CONFIG.fidelidade.pontosPorReal pontos
// - troca os pontos por um prêmio do catálogo (CONFIG.fidelidade.premios); o garçom confirma e lança de graça na comanda
// - os pontos vencem se a pessoa ficar validadeDias sem voltar
// - quem tinha selos do cartão antigo: cada selo vale pontosPorSelo pontos (a conversão acontece sozinha, sem mexer no banco)
// - o cartão é achado pelo celular, mas o banco guarda só um código embaralhado e os 4 últimos dígitos
import { CONFIG, ITEM, db } from "./sistema.js";

export const FID = CONFIG.fidelidade;
// catálogo pronto para a tela: só itens que existem no cardápio, do mais barato ao mais caro
export const CATALOGO = (FID.premios || [])
  .map(p => ITEM[p.id] && { id: p.id, pontos: Math.max(1, Math.round(p.pontos)), nome: ITEM[p.id].nome, item: ITEM[p.id] })
  .filter(Boolean)
  .sort((a, b) => a.pontos - b.pontos);
export const premioPorId = id => CATALOGO.find(p => p.id === id) || null;
export const MAIS_BARATO = CATALOGO[0] || null;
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

// tSelo = última visita que deu pontos (o nome ficou do cartão antigo, para os selos antigos continuarem valendo)
export const vencido = c => !!(c && c.tSelo && Date.now() - c.tSelo > FID.validadeDias * 864e5);
// saldo de pontos: cartão novo usa "pontos"; cartão antigo (só "selos") converte na hora
const saldoBruto = c => !c ? 0 : (typeof c.pontos === "number" ? c.pontos : (c.selos || 0) * (FID.pontosPorSelo || 0));
export const pontosValendo = c => (!c || vencido(c)) ? 0 : Math.max(0, Math.floor(saldoBruto(c)));
export const pontosDaVisita = porPessoa => porPessoa >= (FID.minimo || 0) ? Math.floor(porPessoa * (FID.pontosPorReal || 1)) : 0;
// 1 visita com pontos a cada X horas: quem fecha a conta e abre outra no mesmo dia (ou marca presença em 2 mesas) não ganha 2 vezes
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
export const regraTexto = () => `Cada R$ 1 da conta vale ${pts(FID.pontosPorReal || 1)}, a partir de ${brl0(FID.minimo || 0)} por pessoa (cada celular tem a sua comanda). Vale 1 visita a cada ${FID.intervaloHoras || 12} horas. Os pontos valem por ${FID.validadeDias} dias desde a última visita.`;

export async function criarCartao(nome, tel) {
  const k = await chaveDoCelular(tel);
  const final = String(tel).replace(/\D/g, "").slice(-4);
  const atual = await lerUmaVez(caminhoCartao(k));
  if (!atual) await db.set(caminhoCartao(k), { nome: nome.trim().slice(0, 30), final, pontos: 0, visitas: 0, tSelo: 0, criado: Date.now() });
  const c = { k, nome: (atual?.nome || nome.trim()).slice(0, 30), final };
  guardarCartao(c);
  return c;
}

// cartão que só existe neste celular (ex.: criado no teste sem banco): recria no banco com os mesmos dados
export async function garantirCartao(c) {
  if (!c?.k) return;
  const atual = await lerUmaVez(caminhoCartao(c.k));
  if (!atual) await db.set(caminhoCartao(c.k), { nome: String(c.nome || "").slice(0, 30), final: c.final || "", pontos: 0, visitas: 0, tSelo: 0, criado: Date.now() });
}

// presença na mesa: o garçom vê quem está com cartão e os pontos entram ao fechar a conta
export const caminhoMesa = mesa => `fidmesa/${mesa}`;
export const marcarNaMesa = (mesa, c) => db.patch(`${caminhoMesa(mesa)}/${c.k}`, { nome: c.nome, final: c.final, t: Date.now() });
// o cliente escolhe um prêmio no celular: fica como pedido para o garçom confirmar (id vazio = desistiu)
export const pedirPremio = (mesa, c, id) => db.patch(`${caminhoMesa(mesa)}/${c.k}`, { nome: c.nome, final: c.final, t: Date.now(), quer: id || null });

// fechar a conta: cada cartão da mesa ganha os pontos da visita
export async function darPontos(mesa, total) {
  const naMesa = await lerUmaVez(caminhoMesa(mesa)) || {};
  const ks = Object.keys(naMesa);
  if (!ks.length) return [];
  const ganho = pontosDaVisita(total / ks.length);
  const res = [];
  for (const k of ks) {
    const c = await lerUmaVez(caminhoCartao(k));
    if (!c) continue;
    const base = pontosValendo(c);
    // já ganhou pontos nas últimas horas: esta conta não conta como visita nova
    if (ganho && !podeGanharAgora(c)) { res.push({ k, nome: c.nome, final: c.final, ganho: 0, pontos: base, jaGanhou: true, proximo: proximoPonto(c) }); continue; }
    if (ganho) {
      try { await db.patch(caminhoCartao(k), { pontos: base + ganho, visitas: (c.visitas || 0) + 1, tSelo: Date.now() }); }
      catch (e) { console.warn("Não deu para dar os pontos", e); res.push({ k, nome: c.nome, final: c.final, ganho: 0, pontos: base, erro: true }); continue; }
    }
    res.push({ k, nome: c.nome, final: c.final, ganho, pontos: base + ganho });
  }
  await db.del(caminhoMesa(mesa));
  return res;
}

// resgatar um prêmio (o garçom confirma): desconta os pontos e lança o item de graça na comanda
export async function resgatar(mesa, k, id) {
  const p = premioPorId(id);
  const c = await lerUmaVez(caminhoCartao(k));
  if (!p || !c || pontosValendo(c) < p.pontos) return false;
  await db.patch(caminhoCartao(k), { pontos: pontosValendo(c) - p.pontos, resgates: (c.resgates || 0) + 1 });
  await db.add("pedidos", { mesa: String(mesa), area: ITEM[p.id]?.area || "porcoes", comanda: k, cliente: c.nome, final: c.final, origem: "premio", premio: true, itens: [{ id: p.id, nome: `Prêmio: ${p.nome}`, preco: 0, qtd: 1, premio: true, obs: `Clube de pontos · ${p.pontos} pontos` }], status: "novo", criado: Date.now(), pago: false });
  await db.patch(`${caminhoMesa(mesa)}/${k}`, { quer: null }).catch(() => {});
  return true;
}

// fechar UMA comanda (ou a mesa toda, comanda por comanda): cada cartão ganha os pontos do que consumiu
// totais = { chaveDoCartao: total da comanda }
export async function darPontosComandas(mesa, totais) {
  const res = [];
  for (const [k, total] of Object.entries(totais)) {
    if (!k || k === "mesa") continue;
    const c = await lerUmaVez(caminhoCartao(k));
    if (!c) continue;
    const ganho = pontosDaVisita(total), base = pontosValendo(c);
    if (ganho && !podeGanharAgora(c)) res.push({ k, nome: c.nome, final: c.final, ganho: 0, pontos: base, jaGanhou: true, proximo: proximoPonto(c) });
    else {
      if (ganho) {
        try { await db.patch(caminhoCartao(k), { pontos: base + ganho, visitas: (c.visitas || 0) + 1, tSelo: Date.now() }); }
        catch (e) { console.warn("Não deu para dar os pontos", e); res.push({ k, nome: c.nome, final: c.final, ganho: 0, pontos: base, erro: true }); continue; }
      }
      res.push({ k, nome: c.nome, final: c.final, ganho, pontos: base + ganho });
    }
    await db.del(`${caminhoMesa(mesa)}/${k}`).catch(() => {});
  }
  return res;
}
