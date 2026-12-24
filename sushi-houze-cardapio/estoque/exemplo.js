// Dados de EXEMPLO para a demonstração (o dono troca tudo pela tela).
// Reproduz o exemplo do Flávio: comprou 10 camarões empanados, o Ebi Croc usa 3,
// saíram 2 pratos (6 camarões), sobraram 4 -> "dá para fazer só mais 1 prato".
import { estadoVazio } from "./logica.js";

export function dadosExemplo(agora = Date.now()) {
  const S = estadoVazio();
  const h = 3600e3, d = 24 * h;
  S.insumos = {
    salmao:   { nome: "Salmão",                 un: "g",     qtd: 6200, min: 1500, custo: 0.089 },
    arroz:    { nome: "Arroz de sushi (pronto)", un: "g",     qtd: 4800, min: 1000, custo: 0.009 },
    cream:    { nome: "Cream cheese",           un: "g",     qtd: 850,  min: 400,  custo: 0.042 },
    nori:     { nome: "Alga nori",              un: "folha", qtd: 34,   min: 10,   custo: 0.55 },
    camarao:  { nome: "Camarão empanado",       un: "un",    qtd: 4,    min: 0,    custo: 1.8 },
    shimeji:  { nome: "Shimeji",                un: "g",     qtd: 380,  min: 0,    custo: 0.06 },
    manteiga: { nome: "Manteiga",               un: "g",     qtd: 900,  min: 200,  custo: 0.05 },
    edamame:  { nome: "Edamame",                un: "g",     qtd: 1500, min: 0,    custo: 0.04 },
    coca:     { nome: "Coca-Cola 310ml",        un: "un",    qtd: 30,   min: 12,   custo: 3.2 },
    heineken: { nome: "Heineken long neck",     un: "un",    qtd: 9,    min: 12,   custo: 5.1 },
  };
  S.fichas = {
    "c39": [{ i: "salmao", q: 80 }, { i: "arroz", q: 120 }, { i: "cream", q: 30 }, { i: "nori", q: 1 }],
    "c40": [{ i: "salmao", q: 110 }, { i: "arroz", q: 120 }, { i: "cream", q: 30 }, { i: "nori", q: 1 }],
    "c5":  [{ i: "salmao", q: 70 }, { i: "arroz", q: 120 }, { i: "cream", q: 25 }, { i: "nori", q: 1 }],
    "c27": [{ i: "salmao", q: 120 }, { i: "arroz", q: 60 }, { i: "cream", q: 30 }],
    "c43": [{ i: "salmao", q: 70 }, { i: "arroz", q: 90 }, { i: "cream", q: 20 }, { i: "nori", q: 1 }],
    "c24": [{ i: "salmao", q: 160 }],
    "c09": [{ i: "salmao", q: 260 }, { i: "arroz", q: 160 }, { i: "cream", q: 30 }],
    "c51": [{ i: "camarao", q: 4 }, { i: "arroz", q: 90 }, { i: "cream", q: 20 }, { i: "nori", q: 1 }],
    "ebi-croc-3-un": [{ i: "camarao", q: 3 }],
    "c53": [{ i: "shimeji", q: 200 }, { i: "manteiga", q: 20 }],
    "edamame-soja-verde": [{ i: "edamame", q: 150 }],
    "c69": [{ i: "coca", q: 1 }],
    "c109": [{ i: "heineken", q: 1 }],
  };
  const movs = [
    { id: "m6", t: agora - 1.2 * h, tipo: "venda", prato: "ebi-croc-3-un", nome: "Ebi Croc 3 un.", qtd: 1, origem: "Mesa 4", itens: [{ i: "camarao", q: -3 }] },
    { id: "m5", t: agora - 2.5 * h, tipo: "venda", prato: "ebi-croc-3-un", nome: "Ebi Croc 3 un.", qtd: 1, origem: "Mesa 7", itens: [{ i: "camarao", q: -3 }] },
    { id: "m4", t: agora - 3 * h, tipo: "venda", prato: "c39", nome: "Hot roll tradicional", qtd: 2, origem: "Mesa 2", itens: [{ i: "salmao", q: -160 }, { i: "arroz", q: -240 }, { i: "cream", q: -60 }, { i: "nori", q: -2 }] },
    { id: "m3", t: agora - 6 * h, tipo: "compra", insumo: "camarao", qtd: 10, valor: 18, itens: [{ i: "camarao", q: 10 }] },
    { id: "m2", t: agora - d, tipo: "compra", insumo: "salmao", qtd: 5000, valor: 445, itens: [{ i: "salmao", q: 5000 }] },
    { id: "m1", t: agora - d - 2 * h, tipo: "perda", insumo: "shimeji", qtd: 120, itens: [{ i: "shimeji", q: -120 }] },
  ];
  S.movs = Object.fromEntries(movs.map(({ id, ...m }) => [id, m]));
  S.cfg = { alerta: 2, ligado: true, ligadoEm: agora, exemplo: true };
  return S;
}
