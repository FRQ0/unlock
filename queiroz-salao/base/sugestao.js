// Sugestão automática: o que acompanha de verdade o que a mesa pediu (não é sorteio).
// Primeiro o "combina com" que o dono marcou em cada item; depois as regras de espetaria (valem quando os itens existem).
// - espeto puxa porção pequena (mandioca, batata) e pão de alho; picanha e cupim puxam pão de alho e batata
// - jantinha já vem completa: só pão de alho ou uma bebida
// - porção puxa espetinho
// - bebida só é sugerida se a mesa ainda não pediu nenhuma, e nunca os adicionais (limão, laranja, gelo)
import { ITEM } from "./sistema.js";

const fam = p => ({ Espetinhos: "espeto", "Porções na brasa": "brasa", Jantinhas: "prato", "Porções": "porcao", Bebidas: "bebida" })[p.cat] || "outro";
// adicionais de copo: nunca viram sugestão
const NUNCA = new Set(["d-limao-gelo", "d-laranja-gelo", "d-limao-espremido"]);
const ehBebida = id => ITEM[id] && fam(ITEM[id]) === "bebida";

const MOTIVO = {
  "p-mandioca-m": "Mandioca frita vai bem com espeto", "p-batata-m": "Batata frita pra acompanhar",
  "e-pao-alho": "Pão de alho pra começar", "e-queijo": "Queijo coalho na brasa pra beliscar", "e-carne": "Espetinho de carne pra acompanhar",
  "p-bolinho-arroz-m": "Bolinho de arroz pra dividir", "d-del-valle": "Pra beber junto", "d-h2o": "Pra beber junto",
};
const PAR = {
  espeto: ["p-mandioca-m", "e-pao-alho", "p-batata-m", "d-del-valle"],
  brasa: ["e-pao-alho", "p-batata-m", "p-bolinho-arroz-m", "d-del-valle"],
  prato: ["e-pao-alho", "d-del-valle", "d-h2o"],
  porcao: ["e-carne", "e-queijo", "e-pao-alho", "d-del-valle"],
  bebida: ["e-pao-alho", "e-queijo", "p-mandioca-m"],
};

/**
 * itens: [{ id, qtd, t? }] do pedido (ou da comanda)
 * opções: esgotados, n (quantas), modo "pedido" ou "mesa"
 * retorna [{ p, motivo, rodada? }]
 */
export function sugerir(itens, { esgotados = {}, n = 3, modo = "pedido" } = {}) {
  const ps = itens.map(i => ({ ...i, p: ITEM[i.id] })).filter(i => i.p);
  if (!ps.length) return [];
  const tem = new Set(ps.map(i => i.id)), fams = new Set(ps.map(i => fam(i.p)));
  const temBebida = ps.some(i => ehBebida(i.id) && !NUNCA.has(i.id));
  const out = [], usados = new Set();
  const pode = id => ITEM[id] && !NUNCA.has(id) && !esgotados[id] && !tem.has(id) && !usados.has(id) && !(temBebida && ehBebida(id));
  const por = (id, motivo) => { if (out.length < n && pode(id)) { usados.add(id); out.push({ p: ITEM[id], motivo: motivo || MOTIVO[id] || "Acompanha o seu pedido" }); } };
  // mais uma rodada: bebida de verdade pedida há mais de 20 min
  if (modo === "mesa") {
    const beb = ps.filter(i => ehBebida(i.id) && !NUNCA.has(i.id) && i.t && Date.now() - i.t > 20 * 60e3 && !esgotados[i.id]).sort((a, b) => (b.qtd || 1) - (a.qtd || 1))[0];
    if (beb && !usados.has(beb.id)) { usados.add(beb.id); out.push({ p: beb.p, motivo: "Mais uma rodada?", rodada: true }); }
  }
  // o que o dono marcou no cardápio como "combina com" vem primeiro
  ps.forEach(i => (Array.isArray(i.p.combina) ? i.p.combina : []).forEach(id => por(id)));
  // comida primeiro (o que manda na mesa), bebida por último
  ["brasa", "espeto", "prato", "porcao", "bebida"].filter(f => fams.has(f)).forEach(f => PAR[f].forEach(id => por(id, f === "bebida" ? "Pra beliscar junto com a bebida" : null)));
  return out.slice(0, n);
}
