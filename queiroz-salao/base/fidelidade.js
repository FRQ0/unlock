// Clube de pontos (substituiu o cartão de selos): "que gastem mais e voltem mais".
// - a cada R$ 1 da conta (dividida entre os cartões da mesa) o cliente ganha CONFIG.fidelidade.pontosPorReal pontos
// - troca os pontos por um prêmio do catálogo (CONFIG.fidelidade.premios); o garçom confirma e lança de graça na comanda
// - os pontos vencem se a pessoa ficar validadeDias sem voltar
// - quem tinha selos do cartão antigo: cada selo vale pontosPorSelo pontos (a conversão acontece sozinha, sem mexer no banco)
// - o cartão é achado pelo celular, mas o banco guarda só um código embaralhado (feito no servidor, com segredo)
//   e os 4 últimos dígitos. O celular completo só fica guardado se o cliente aceitar receber promoções.
// - no banco online, abrir o cartão, marcar a mesa e trocar prêmio são feitos no servidor (que confere tudo);
//   cada celular recebe um segredo próprio (s) para ler o próprio cartão
import { MESA_T, CONFIG, ITEM, db, cartaoLocal, avisarCelulares, aoTrocarCasa, aoTrocarCardapio } from "./sistema.js";
const online = () => db.modo === "online";
const rpc = async (fn, args) => { const { data, error } = await db.sb.rpc(fn, { p_loja: CONFIG.loja, ...args }); if (error) throw new Error(error.message); return data; };

export const FID = CONFIG.fidelidade;
// catálogo pronto para a tela: só itens que existem no cardápio, do mais barato ao mais caro
// (refeito na hora quando o dono muda os prêmios ou o cardápio: a lista muda no lugar)
const montarCatalogo = () => (FID.premios || [])
  .map(p => ITEM[p.id] && { id: p.id, pontos: Math.max(1, Math.round(p.pontos)), nome: ITEM[p.id].nome, item: ITEM[p.id] })
  .filter(Boolean)
  .sort((a, b) => a.pontos - b.pontos);
export const CATALOGO = montarCatalogo();
export const premioPorId = id => CATALOGO.find(p => p.id === id) || null;
export let MAIS_BARATO = CATALOGO[0] || null;
const refazerCatalogo = () => { CATALOGO.splice(0, CATALOGO.length, ...montarCatalogo()); MAIS_BARATO = CATALOGO[0] || null; };
aoTrocarCasa.add(refazerCatalogo); aoTrocarCardapio.add(refazerCatalogo);
const LOCAL = `unlock-fid:${CONFIG.loja}`;

export const caminhoCartao = k => `/cartoes/${CONFIG.loja}/${k}`;
// celular num formato só (igual ao servidor, qs_priv.cel_normal): DDD + número, com o 9 do celular.
// 997772264, 34 99777-2264, +55 34 99777-2264, 034..., com ou sem o 9: tudo vira 34997772264.
export function celularNormal(tel) {
  let d = String(tel || "").replace(/\D/g, "").replace(/^0+/, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length === 8 || d.length === 9) d = "34" + d;
  if (d.length === 10 && /[6-9]/.test(d[2])) d = d.slice(0, 2) + "9" + d.slice(2);
  return /^[1-9][1-9]9\d{8}$/.test(d) || /^[1-9][1-9][2-5]\d{7}$/.test(d) ? d : null;
}
export async function chaveDoCelular(tel) {
  const dig = celularNormal(tel);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${CONFIG.loja}:${dig}`));
  return [...new Uint8Array(buf)].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}
export const celularValido = tel => !!celularNormal(tel);

// cartão salvo neste celular (no banco online, cartão antigo sem o segredo do celular não vale: pede o celular de novo)
export const meuCartao = () => { if (online()) return cartaoLocal(); try { return JSON.parse(localStorage.getItem(LOCAL)); } catch { return null; } };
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

// versão do texto da caixinha de promoções (fica guardada junto do aceite, como prova)
export const TEXTO_PROMO = "promo-v2-2027-01-02";
export async function criarCartao(nome, tel, promo = false) {
  if (online()) {
    // vai já no formato único (o servidor normaliza de novo, por garantia)
    // o segredo que este celular já tinha vai junto: prova que é o mesmo celular que criou o cartão
    const antes = cartaoLocal();
    const r = await rpc("qs_cartao_abrir", { p_nome: nome, p_tel: celularNormal(tel) || tel, p_promo: !!promo, p_texto: TEXTO_PROMO, ...(antes?.s ? { p_s: antes.s } : {}) });
    if (!r || r.erro) throw new Error(r?.erro || "Não deu para abrir agora. Tente de novo");
    const c = { k: r.k, s: r.s, nome: r.nome, final: r.final, promo: r.promo, forte: !!r.forte };
    guardarCartao(c);
    return c;
  }
  const k = await chaveDoCelular(tel);
  const final = celularNormal(tel).slice(-4);
  const atual = await lerUmaVez(caminhoCartao(k));
  if (!atual) await db.set(caminhoCartao(k), { nome: nome.trim().slice(0, 30), final, pontos: 0, visitas: 0, tSelo: 0, criado: Date.now() });
  const c = { k, nome: (atual?.nome || nome.trim()).slice(0, 30), final };
  guardarCartao(c);
  return c;
}

// cartão que só existe neste celular (ex.: criado no teste sem banco): recria no banco com os mesmos dados
export async function garantirCartao(c) {
  if (!c?.k || online()) return;
  const atual = await lerUmaVez(caminhoCartao(c.k));
  if (!atual) await db.set(caminhoCartao(c.k), { nome: String(c.nome || "").slice(0, 30), final: c.final || "", pontos: 0, visitas: 0, tSelo: 0, criado: Date.now() });
}

// presença na mesa: o garçom vê quem está com cartão e os pontos entram ao fechar a conta
export const caminhoMesa = mesa => `fidmesa/${mesa}`;
export const marcarNaMesa = (mesa, c) => online() ? rpc("qs_mesa_marcar", { p_mesa: String(mesa), p_k: c.k, p_s: c.s, ...(MESA_T ? { p_mt: MESA_T } : {}) })
  : db.patch(`${caminhoMesa(mesa)}/${c.k}`, { nome: c.nome, final: c.final, t: Date.now() });
// o cliente escolhe um prêmio no celular: fica como pedido para o garçom confirmar (id vazio = desistiu)
export const pedirPremio = (mesa, c, id) => online() ? rpc("qs_mesa_marcar", { p_mesa: String(mesa), p_k: c.k, p_s: c.s, p_quer: id || null, ...(MESA_T ? { p_mt: MESA_T } : {}) })
  : db.patch(`${caminhoMesa(mesa)}/${c.k}`, { nome: c.nome, final: c.final, t: Date.now(), quer: id || null });

// LGPD: o cliente apaga os próprios dados (cartão, pontos e o nome nos pedidos)
export async function apagarMeusDados() {
  const c = meuCartao(); if (!c) return true;
  if (online()) { const ok = await rpc("qs_cartao_apagar", { p_k: c.k, p_s: c.s }); if (!ok) throw new Error("Por segurança, só o celular que criou o cartão apaga pelo cardápio. Peça ao caixa para apagar"); }
  else await db.del(caminhoCartao(c.k));
  guardarCartao(null);
  return true;
}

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
  if (online()) {
    // o servidor confere o saldo, desconta e manda o prêmio para a cozinha (celular do cliente: com o segredo; equipe: com a sessão)
    const meu = cartaoLocal();
    const r = await rpc("qs_resgatar", { p_mesa: String(mesa), p_k: k, p_premio: id, ...(meu?.k === k ? { p_s: meu.s, ...(MESA_T ? { p_mt: MESA_T } : {}) } : {}) });
    if (r?.ok && r.id) avisarCelulares("pedidos", r.id);
    return !!r?.ok;
  }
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
