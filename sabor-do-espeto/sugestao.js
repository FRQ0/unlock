// Sugestão automática: o que combina com o que a mesa já pediu (regras simples de espetaria, não é sorteio).
// Espeto puxa cerveja e acompanhamento; porção puxa cerveja; só bebida puxa um petisco; e mais uma rodada.
import { ITEM } from "./sistema.js";

const fam = p => ({ Espetinhos: "espeto", "Porções na brasa": "brasa", Jantinhas: "prato", "Porções": "porcao", Bebidas: "bebida" })[p.cat] || "outro";

const MOTIVO = {
  "p-mandioca-m": "Mandioca frita pra acompanhar o espeto", "e-pao-alho": "Pão de alho pra começar", "e-queijo": "Queijo na brasa pra beliscar",
  "e-carne": "O espetinho de carne da casa", "p-batata-m": "Batata frita pra dividir", "d-limao-gelo": "Limão e gelo pra bebida",
  "d-agua": "Pra beber junto", "d-del-valle": "Suco pra acompanhar", "p-isca-500": "Isca de tilápia pra dividir na mesa",
};
const PAR = {
  espeto: ["p-mandioca-m", "e-pao-alho", "d-limao-gelo"],
  brasa: ["e-pao-alho", "p-batata-m", "d-limao-gelo"],
  prato: ["d-del-valle", "d-agua", "e-pao-alho"],
  porcao: ["e-carne", "e-queijo", "d-limao-gelo"],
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
  const out = [], usados = new Set();
  const pode = id => ITEM[id] && !esgotados[id] && !tem.has(id) && !usados.has(id);
  const por = id => { if (out.length < n && pode(id)) { usados.add(id); out.push({ p: ITEM[id], motivo: MOTIVO[id] || "Combina com o seu pedido" }); } };
  // mais uma rodada: cerveja pedida há mais de 20 min
  if (modo === "mesa") {
    const beb = ps.filter(i => fam(i.p) === "bebida" && i.t && Date.now() - i.t > 20 * 60e3 && !esgotados[i.id]).sort((a, b) => (b.qtd || 1) - (a.qtd || 1))[0];
    if (beb && !usados.has(beb.id)) { usados.add(beb.id); out.push({ p: beb.p, motivo: "Mais uma rodada?", rodada: true }); }
  }
  const temBebida = fams.has("bebida");
  ["espeto", "brasa", "prato", "porcao", "bebida"].filter(f => fams.has(f)).forEach(f =>
    PAR[f].forEach(id => { if (temBebida && fam(ITEM[id] || {}) === "bebida" && !id.includes("gelo")) return; por(id); }));
  return out.slice(0, n);
}
