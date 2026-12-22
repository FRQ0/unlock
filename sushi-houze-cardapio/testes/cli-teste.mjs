import assert from "node:assert/strict";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
// roda com: node testes/cli-teste.mjs  (monta uma cópia das telas com o Firebase falso)
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), CLI = path.join(RAIZ, "testes", ".cli");
fs.mkdirSync(CLI, { recursive: true });
for (const f of ["cardapio-dados.js", "clube-regras.js", "fidelidade.js"]) if (fs.existsSync(path.join(RAIZ, f))) fs.copyFileSync(path.join(RAIZ, f), path.join(CLI, f));
fs.writeFileSync(path.join(CLI, "sistema.js"), fs.readFileSync(path.join(RAIZ, "sistema.js"), "utf8")
  .replace(/const \{ initializeApp \} = await import\([^;]+;/, "const { initializeApp } = globalThis.__FB_APP;")
  .replace(/const D = await import\([^;]+;/, "const D = globalThis.__FB_DB;"));
process.env.VERCEL_ENV = "preview"; process.env.FIREBASE_SEGREDO = "f"; process.env.SEGREDO_SALAO = "t".repeat(48);
const BANCO = "https://unlock-cardapio-default-rtdb.firebaseio.com";
let arvore = {};
const pegar = cam => cam.split("/").filter(Boolean).reduce((o, k) => (o == null ? undefined : o[k]), arvore);
function pôr(cam, v) { const ks = cam.split("/").filter(Boolean); const u = ks.pop(); let o = arvore; for (const k of ks) { if (typeof o[k] !== "object" || !o[k]) o[k] = {}; o = o[k]; } if (v === null) delete o[u]; else o[u] = JSON.parse(JSON.stringify(v)); }
const ouvintes = new Set();
const { default: handler } = await import(path.join(RAIZ, "api", "salao.js"));
globalThis.fetch = async (url, op = {}) => {
  if (String(url).startsWith(BANCO)) {
    const u = new URL(url), cam = decodeURIComponent(u.pathname.replace(/\.json$/, ""));
    if ((op.method || "GET") === "GET") { let v = pegar(cam) ?? null; if (u.searchParams.get("shallow") && v && typeof v === "object") v = Object.fromEntries(Object.keys(v).map(k => [k, true])); return new Response(JSON.stringify(v)); }
    const m = JSON.parse(op.body); for (const [k, v] of Object.entries(m)) pôr(`${cam}/${k}`, v); ouvintes.forEach(f => f()); return new Response("{}");
  }
  if (url === "api/salao") { let st = 200, out; const res = { setHeader() {}, status(s) { st = s; return this; }, json(j) { out = j; return this; } }; await handler({ method: "POST", body: JSON.parse(op.body) }, res); return new Response(JSON.stringify(out), { status: st }); }
  if (url === "api/avisar") return new Response("{}");
  throw new Error("fetch inesperado " + url);
};
// navegador falso
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
globalThis.localStorage = mem(); globalThis.sessionStorage = mem();
globalThis.location = { hostname: "sushi-houze-cardapio-abc123def-ft-6b8f.vercel.app", search: "" };
const ev = new EventTarget(); globalThis.addEventListener = ev.addEventListener.bind(ev); globalThis.removeEventListener = ev.removeEventListener.bind(ev); globalThis.dispatchEvent = ev.dispatchEvent.bind(ev);
globalThis.document = { addEventListener() {}, querySelectorAll: () => [] };
globalThis.window = globalThis;
globalThis.__FB_APP = { initializeApp: () => ({}) };
globalThis.__FB_DB = { getDatabase: () => ({}), ref: (_, cam) => cam, onValue: (cam, cb) => { const f = () => cb({ val: () => pegar(cam) ?? null }); ouvintes.add(f); f(); return () => ouvintes.delete(f); } };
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
console.log("teste das telas passou");
