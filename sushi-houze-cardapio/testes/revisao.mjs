// Testes da revisão de 29/12: trava do PIN por rede, ninguém apaga o caixa, limite de envios por rede.
import assert from "node:assert/strict";
import { estado, ligar, CHAVE } from "./banco-falso.mjs";
process.env.VERCEL_ENV = "preview"; process.env.SEGREDO_SALAO = "s".repeat(48); process.env.SH_CHAVE = CHAVE;
ligar();
const { default: handler } = await import(new URL("../api/salao.js", import.meta.url));
const L = "sushihouse-teste";
async function chamar(corpo, ip = "1.1.1.1") {
  let st = 200, out;
  const res = { setHeader() {}, status(s) { st = s; return this; }, json(j) { out = j; return this; }, end() { return this; } };
  await handler({ method: "POST", headers: { "x-forwarded-for": ip }, body: { loja: L, ...corpo } }, res);
  return { st, ...out };
}
let r = await chamar({ f: "semear" }); assert.equal(r.ok, true);
// 5 PINs errados de uma rede travam aquela rede, mas o dono ainda entra de outra
for (let i = 0; i < 5; i++) { r = await chamar({ f: "entrar", uid: "dono", tela: "dono", pin: "9999" }, "6.6.6.6"); assert.equal(r.st, 403); }
r = await chamar({ f: "entrar", uid: "dono", tela: "dono", pin: "1234" }, "6.6.6.6"); assert.equal(r.st, 429, "rede que errou fica travada");
r = await chamar({ f: "entrar", uid: "dono", tela: "dono", pin: "1234" }, "2.2.2.2"); assert.ok(r.token, "dono entra de outra rede");
const D = r.token;
// erros de muitas redes somados (30) travam a pessoa
for (let i = 0; i < 30; i++) await chamar({ f: "entrar", uid: "g1", tela: "garcom", pin: "9999" }, `9.9.${i}.1`);
r = await chamar({ f: "entrar", uid: "g1", tela: "garcom", pin: "1111" }, "3.3.3.3"); assert.equal(r.st, 429, "30 erros no total travam");
// ninguém troca a coleção inteira (apagaria tudo)
r = await chamar({ f: "gravar", token: D, ops: [{ c: "pedidos", v: null }] }); assert.equal(r.st, 403);
// lote: pedido novo + marca na solicitação numa gravação só
r = await chamar({ f: "gravar", ops: [{ c: "solicitacoes", novo: true, v: { mesa: "3", itens: [{ id: "c39", qtd: 1 }] } }] }); const sid = r.criados[0].id;
r = await chamar({ f: "gravar", token: D, ops: [{ c: "pedidos", novo: true, v: { mesa: "3", itens: [], status: "novo" } }, { c: `solicitacoes/${sid}/status`, v: "ok" }] });
assert.equal(r.ok, true); assert.equal(estado.arvore.lojas[L].solicitacoes[sid].status, "ok");
// limite por rede para chamados vindos de fora
let barrado = false;
for (let i = 0; i < 70 && !barrado; i++) { r = await chamar({ f: "gravar", ops: [{ c: "chamados", novo: true, v: { mesa: String(1 + (i % 20)), tipo: "garcom" } }] }, "7.7.7.7"); if (r.st === 429) barrado = true; }
assert.ok(barrado, "mesma rede não manda chamados sem fim");
r = await chamar({ f: "gravar", ops: [{ c: "chamados", novo: true, v: { mesa: "4", tipo: "garcom" } }] }, "8.8.8.8"); assert.equal(r.ok, true, "outra rede continua chamando");
console.log("revisão ok");
