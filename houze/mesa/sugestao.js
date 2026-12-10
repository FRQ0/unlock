// Sugestão automática: o que combina com o que a mesa já pediu.
// Regras escritas à mão a partir do cardápio do Sushi Höuze (não é sorteio):
// cada tipo de prato tem a sua bebida, entrada e sobremesa certas, e alguns
// pratos têm um complemento próprio (molho da tilápia, cream cheese no temaki…).
import { ITEM } from "./sistema.js";

const FAMILIA = {
  Combos: "frio", Exclusividade: "frio", "Hot Rolls": "frio", Uramaki: "frio", Joys: "frio",
  Niguiri: "frio", Sashimi: "frio", Hossomaki: "frio", "Sushi roll": "frio", "Folhas de Arroz": "frio",
  Temaki: "frio", Oniguiri: "frio",
  "Poke médio": "poke", "Poke grande": "poke",
  Guioza: "wok", Yakisoba: "wok",
  "Pratos quentes": "quente", "Fritas e tilápia": "frito",
  Entradas: "entrada", Sobremesas: "doce", Adicionais: "extra",
  Bebidas: "bebida", Drinks: "bebida", Cervejas: "bebida", Vinhos: "bebida", Doses: "bebida",
};
const PRATO = new Set(["frio", "poke", "wok", "quente", "frito", "kids"]);
const KIDS = new Set(["c123", "combinho-kids"]);                 // prato de criança nunca puxa cerveja
const fam = p => KIDS.has(p.id) ? "kids" : FAMILIA[p.cat];

// para cada tipo de prato: a melhor bebida, entrada e sobremesa, em ordem de preferência
const PAR = {
  frio:   { beber: ["c92", "c363", "c302", "c109", "c69"], comecar: ["c01", "c53", "edamame-soja-verde", "c56"], fechar: ["c334", "c335", "temaki-crocante-de-ouro-br"] },
  poke:   { beber: ["c300", "c104", "c911", "c73"], comecar: ["edamame-soja-verde", "c01"], fechar: ["koneko-gatinho-japones", "c64"] },
  wok:    { beber: ["c109", "c69", "c85"], comecar: ["c384", "c59", "c55"], fechar: ["c334", "c335"] },
  quente: { beber: ["c316", "japanese-clericot", "c71"], comecar: ["c53", "c01"], fechar: ["c335", "koneko-gatinho-japones"] },
  frito:  { beber: ["c84", "c86", "c69"], comecar: ["c55", "bolinhas-de-queijo-provolo"], fechar: ["c334"] },
  kids:   { beber: ["c107", "c104"], comecar: [], fechar: ["c63", "c334"] },
};
// quem só pediu bebida ganha um petisco; quem só pediu entrada ganha um prato
const PETISCO = ["edamame-soja-verde", "ebi-croc-3-un", "c55", "bolinhas-de-queijo-provolo"];
const PRATO_DEPOIS_DA_ENTRADA = ["c07", "c27", "c39"];

// complemento de cada prato (o par mais certeiro de todos)
function complementos(p) {
  if (["c115", "c907", "c303"].includes(p.id)) return ["c936-2"];          // tilápia → soul cream
  if (["c02", "c03"].includes(p.id)) return ["c363"];                      // ceviche → sakerinha de limão
  if (p.id === "edamame-soja-verde") return ["c109"];
  if (p.cat === "Hot Rolls") return ["c313"];                              // geleia no hot
  if (p.cat === "Temaki") return ["c314"];                                 // cream cheese extra
  if (p.cat === "Sashimi" || p.cat === "Niguiri") return ["c112"];         // sakê puro
  if (p.cat === "Combos" && p.preco >= 150) return ["japanese-clericot", "c316"]; // combo grande → drink pra dividir
  return [];
}

const MOTIVO = {
  c92: "Sakerinha com sushi: par clássico", c363: "Sakerinha com sushi: par clássico", c302: "Sakerinha com sushi: par clássico",
  c109: "Cerveja gelada pra acompanhar", c84: "Cerveja gelada com a fritura", c86: "Cerveja gelada com a fritura", c85: "Cerveja gelada pra acompanhar",
  c69: "Pra beber junto", c71: "Pra acompanhar o prato", c73: "Leve e refrescante",
  c300: "Suco natural, leve como o poke", c104: "Suco natural pra acompanhar", c911: "Suco natural, leve como o poke",
  c316: "Vinho branco realça o salmão", "japanese-clericot": "Drink da casa pra dividir na mesa",
  c01: "Sunomono abre o apetite", c53: "Shimeji na manteiga pra começar", "edamame-soja-verde": "Pra beliscar enquanto o prato sai",
  c55: "Rolinho crocante pra começar", c56: "Rolinho crocante pra começar", "bolinhas-de-queijo-provolo": "Pra dividir na mesa",
  c384: "Guioza é o par do yakisoba", c59: "Guioza é o par do yakisoba", "ebi-croc-3-un": "Petisco perfeito pro drink",
  c334: "Hot doce com avelã pra fechar", c335: "Hot doce com avelã pra fechar", c64: "Docinho leve pra fechar", c63: "Docinho que criança ama",
  "temaki-crocante-de-ouro-br": "Sobremesa da casa pra fechar", "koneko-gatinho-japones": "Sobremesa leve pra fechar",
  c313: "Geleia no hot roll faz sucesso", c314: "Cream cheese extra no temaki", c112: "Sakê puro com peixe cru",
  "c936-2": "O molho feito pra tilápia", c107: "O preferido das crianças", c07: "Combo campeão da casa", c27: "Joy, o queridinho", c39: "Hot roll pra completar",
};

/**
 * itens: [{ id, qtd, t? }] do pedido (ou da comanda da mesa)
 * opções: esgotados, n (quantas), modo "pedido" (garçom montando) ou "mesa" (cliente no meio da refeição)
 * retorna [{ p, motivo, rodada? }]
 */
export function sugerir(itens, { esgotados = {}, n = 3, modo = "pedido" } = {}) {
  const ps = itens.map(i => ({ ...i, p: ITEM[i.id] })).filter(i => i.p);
  if (!ps.length) return [];
  const tem = new Set(ps.map(i => i.id));
  const fams = new Set(ps.map(i => fam(i.p)));
  // tipo de prato que manda na mesa: o que tem mais valor pedido
  const peso = {};
  ps.forEach(i => { const f = fam(i.p); if (PRATO.has(f)) peso[f] = (peso[f] || 0) + i.p.preco * (i.qtd || 1); });
  const dom = Object.entries(peso).sort((a, b) => b[1] - a[1])[0]?.[0];

  const out = [], usados = new Set();
  const pode = id => ITEM[id] && !esgotados[id] && !tem.has(id) && !usados.has(id);
  const por = (lista, motivo) => {
    const id = (lista || []).find(pode);
    if (id && out.length < n) { usados.add(id); out.push({ p: ITEM[id], motivo: motivo || MOTIVO[id] || "Combina com o seu pedido" }); }
  };

  // 1. complemento do prato mais caro
  [...ps].sort((a, b) => b.p.preco - a.p.preco).forEach(i => por(complementos(i.p)));
  // 2. mais uma rodada: bebida pedida há mais de 25 min (só para quem já está comendo)
  if (modo === "mesa") {
    const beb = ps.filter(i => fam(i.p) === "bebida" && i.t && Date.now() - i.t > 25 * 60e3 && !esgotados[i.id])
                  .sort((a, b) => (b.qtd || 1) - (a.qtd || 1))[0];
    if (beb && out.length < n && !usados.has(beb.id)) { usados.add(beb.id); out.push({ p: beb.p, motivo: "Mais uma rodada?", rodada: true }); }
  }
  if (dom) {
    const par = PAR[dom];
    if (!fams.has("bebida")) por(par.beber);
    if (modo === "pedido" && !fams.has("entrada")) por(par.comecar);
    if (!fams.has("doce")) por(par.fechar);
    // entrada no meio da refeição só se a mesa acabou de chegar (pedido com menos de 20 min)
    const comendoHa = ps.some(i => i.t && Date.now() - i.t > 20 * 60e3);
    if (modo === "mesa" && !comendoHa && !fams.has("entrada")) por(par.comecar);
  } else if (fams.has("entrada")) {
    if (!fams.has("bebida")) por(["c363", "c109"]);
    por(PRATO_DEPOIS_DA_ENTRADA);
  } else if (fams.has("bebida")) {
    por(PETISCO);
  }
  return out;
}
