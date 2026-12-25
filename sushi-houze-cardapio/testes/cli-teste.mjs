import assert from "node:assert/strict";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { estado, ligar, CHAVE } from "./banco-falso.mjs";
// roda com: node testes/cli-teste.mjs  (monta uma cópia das telas com o banco falso)
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), CLI = path.join(RAIZ, "testes", ".cli");
fs.mkdirSync(CLI, { recursive: true });
for (const f of ["cardapio-dados.js", "clube-regras.js", "fidelidade.js", "sistema.js", "atualizar.js", "celular.js"]) fs.copyFileSync(path.join(RAIZ, f), path.join(CLI, f));
process.env.VERCEL_ENV = "preview"; process.env.SH_CHAVE = CHAVE; process.env.SEGREDO_SALAO = "t".repeat(48);
const arvore = estado.arvore;
const { default: handler } = await import(path.join(RAIZ, "api", "salao.js"));
ligar(async (url, op) => {
  if (url === "api/salao") { let st = 200, out; const res = { setHeader() {}, status(s) { st = s; return this; }, json(j) { out = j; return this; } }; await handler({ method: "POST", body: JSON.parse(op.body) }, res); return new Response(JSON.stringify(out), { status: st }); }
  if (url === "api/avisar") return new Response("{}");
});
// tempo real falso: aceita a entrada no canal e não manda mais nada
globalThis.WebSocket = class { constructor() { this.readyState = 1; setTimeout(() => this.onopen?.()); } send(t) { const d = JSON.parse(t); if (d.event === "phx_join") setTimeout(() => this.onmessage?.({ data: JSON.stringify({ event: "phx_reply", ref: d.ref, payload: { status: "ok" } }) })); } close() {} };
// navegador falso
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
globalThis.localStorage = mem(); globalThis.sessionStorage = mem();
globalThis.location = { hostname: "sushi-houze-cardapio-abc123def-ft-6b8f.vercel.app", search: "" };
const ev = new EventTarget(); globalThis.addEventListener = ev.addEventListener.bind(ev); globalThis.removeEventListener = ev.removeEventListener.bind(ev); globalThis.dispatchEvent = ev.dispatchEvent.bind(ev);
globalThis.document = { addEventListener() {}, querySelectorAll: () => [] };
globalThis.window = globalThis;
const S = await import(path.join(CLI, "sistema.js"));
const F = await import(path.join(CLI, "fidelidade.js"));
assert.equal(S.CONFIG.loja, "sushihouse-teste"); assert.equal(S.db.modo, "online");
const L = "sushihouse-teste";
await S.servidor("semear");
// cliente: chamado e cancelamento
const id = await S.db.add("chamados", { mesa: "2", status: "aberto", criado: Date.now(), tipo: "garcom", motivo: "Fazer pedido" });
assert.ok(arvore.lojas[L].chamados[id]);
await S.db.del(`chamados/${id}`); assert.equal(arvore.lojas[L].chamados?.[id], undefined);
const sid = await S.db.add("solicitacoes", { mesa: "2", status: "aberto", criado: Date.now(), itens: [{ id: "c39", nome: "Hot", preco: 1, qtd: 1 }] });
await assert.rejects(S.db.patch(`solicitacoes/${sid}`, { status: "ok" }), /permissão/);
// clube: entrar, presença, ler o próprio cartão pela tela
const c = await F.criarCartao("Maria Clara", "34 99123-4567");
assert.ok(c.s && c.k && c.final === "4567");
assert.deepEqual(F.meuCartao().k, c.k);
await F.marcarNaMesa("2", c);
const meu = await F.lerUmaVez(F.caminhoCartao(c.k)); assert.equal(meu.nome, "Maria"); assert.equal(meu.pontos, 0);
// garçom entra (sessão) e fecha a conta
const r = await S.servidor("entrar", { uid: "g1", tela: "garcom", pin: "1111" }); S.usarSessao(r.token);
const pid = await S.db.add("pedidos", { mesa: "2", itens: [{ id: "c39", nome: "Hot roll tradicional", preco: 38, qtd: 2 }], status: "novo", criado: Date.now(), pago: false });
await S.db.patch("pedidos", { [`${pid}/pago`]: true, [`${pid}/pagoEm`]: Date.now(), [`${pid}/status`]: "entregue" });
assert.equal(arvore.lojas[L].pedidos[pid].pago, true);
const doGarcom = await F.lerUmaVez(F.caminhoCartao(c.k)); assert.equal(doGarcom.final, "4567");
const g = await F.darPontos("2", 76); assert.equal(g[0].ganho, 76);
assert.equal(arvore.cartoes[L][c.k].pontos, 76);
await F.marcarNaMesa("4", c).catch(() => {});  // ainda com sessão: o cliente marca pelo servidor do mesmo jeito
// cliente apaga os dados
S.usarSessao(null);
await F.apagarCartao(); assert.equal(arvore.cartoes[L][c.k], undefined); assert.equal(F.meuCartao(), null);
// muitas mudanças de uma vez vão em lotes
S.usarSessao(r.token);
const lote = Object.fromEntries(Array.from({ length: 320 }, (_, i) => [`x${i}abcd`, { mesa: "1", itens: [], criado: 1, status: "entregue", pago: true }]));
await S.db.patch("pedidos", lote); assert.ok(Object.keys(arvore.lojas[L].pedidos).length > 320);
// as telas leem do banco (tabela pública) e mostram o que o servidor gravou
const visto = await new Promise(res => { const off = S.db.on("pedidos", v => { if (v?.[pid]) { res(v[pid]); setTimeout(() => off()); } }); });
assert.equal(visto.pago, true);
console.log("teste das telas passou");
process.exit(0); // o tempo real e o cartão ficam rodando em segundo plano
