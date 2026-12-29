// Produção: pedidos e contas não se apagam (nem o dono), e a coleção inteira não é trocada.
import assert from "node:assert/strict";
import { ligar, CHAVE, estado, LOJAS_DA_CHAVE } from "./banco-falso.mjs";
process.env.VERCEL_ENV = "production"; process.env.SEGREDO_SALAO = "s".repeat(48); process.env.SH_CHAVE = CHAVE;
LOJAS_DA_CHAVE.push("sushihouse"); ligar();
const A = estado.arvore;
A.lojas = { sushihouse: { equipe: { dono: { nome: "Dono", papel: "dono", t: 1 } }, pedidos: { p1: { mesa: "2", itens: [], status: "novo", pago: false } } } };
A.segredos = { sushihouse: { dono: { papel: "dono", t: 1, pin: "4821" } } };
A.privado = { sushihouse: { sistema: { migrado: { t: 1 } } } };
const { default: h } = await import(new URL("../api/salao.js", import.meta.url));
const call = async b => { let st, o; await h({ method: "POST", headers: { "x-real-ip": "5.5.5.5" }, body: { loja: "sushihouse", ...b } }, { setHeader() {}, status(s) { st = s; return this; }, json(j) { o = j; return this; } }); return { st, ...o }; };
let r = await call({ f: "entrar", uid: "dono", tela: "dono", pin: "4821" }); assert.ok(r.token, JSON.stringify(r)); const D = r.token;
r = await call({ f: "gravar", token: D, ops: [{ c: "pedidos/p1", v: null }] }); assert.equal(r.st, 403, "pedido não se apaga");
r = await call({ f: "gravar", token: D, ops: [{ c: "contas/x1", v: null }] }); assert.equal(r.st, 403, "conta não se apaga");
r = await call({ f: "gravar", token: D, ops: [{ c: "pedidos/p1/pago", v: true }] }); assert.equal(r.ok, true, "marcar pago continua");
assert.equal(A.lojas.sushihouse.pedidos.p1.pago, true);
console.log("produção (revisão) ok");
