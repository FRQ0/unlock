// =====================================================================
//  TESTES DO PROGRAMA ÚNICO (rodam antes de cada publicação: npm test)
//  Se um teste falha, não publica. Testa TODAS as casas de uma vez, porque um conserto
//  no programa vale para todas e um erro também.
//    1. cada casa montada tem o nome, o logo, as cores e a loja certos (nada de outra casa vazando);
//    2. o cardápio e o clube de cada casa fecham (área de cozinha existe, prêmio existe no cardápio);
//    3. comanda: depois de pagar, a comanda nova da mesa começa vazia (o problema que deu no Fabinho);
//    4. uma casa nunca enxerga os pedidos de outra.
// =====================================================================
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
let falhas = 0, total = 0;
const ok = (cond, txt) => { total++; if (cond) console.log("  ✓", txt); else { falhas++; console.log("  ✗", txt); } };

execFileSync(process.execPath, [join(RAIZ, "montar.mjs")], { stdio: "ignore", env: { ...process.env, QS_CASAS_NO_AR: "" } });
const { lerCasas } = await import(pathToFileURL(join(RAIZ, "montar.mjs")).href);
const casas = await lerCasas();
const arquivos = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? arquivos(join(d, f)) : [join(d, f)]);
const MODELO = ["#16110D", "#CC9338", "#EBCD94", "#F7EFE2", "rgba(204,147,56", "rgba(22,17,13"];

for (const c of casas) {
  console.log(`\n${c.nome}`);
  const pasta = join(RAIZ, "saida", c.slug);
  const textos = arquivos(pasta).filter(f => /\.(html|js|css|json)$/.test(f));
  const tudo = textos.map(f => readFileSync(f, "utf8")).join("\n");
  ok(!/__[A-Z_]+__/.test(tudo), "nenhuma marca do modelo sobrou (__NOME__, __LOGO__...)");
  ok(!/se_[a-z]/.test(tudo.replace(/\bcase_|\buse_|\bclose_|\bresponse_/g, "")) || !/\bse_(no|gravar|entrar|aviso)\b/.test(tudo), "não usa as tabelas antigas do Sabor (se_)");
  ok(!/saborespeto/.test(tudo) || c.slug === "sabor-do-espeto" && !/loja=eq\.saborespeto/.test(tudo), "não aponta para a loja de verdade do Sabor");
  const outras = casas.filter(o => o.slug !== c.slug).map(o => o.nome);
  ok(!outras.some(n => tudo.includes(n)), `não mostra o nome de outra casa (${outras.join(", ")})`);
  if (c.slug !== "sabor-do-espeto") ok(!MODELO.some(cor => tudo.toUpperCase().includes(cor.toUpperCase())), "as cores do modelo foram trocadas pelas da casa");
  const cfg = (await import(pathToFileURL(join(pasta, "casa.js")).href)).default;
  ok(cfg.loja === `previa-${c.lojaReal}`, `usa a loja de prévia (${cfg.loja}) enquanto a casa não muda`);
  for (const f of ["index.html", "garcom.html", "cozinha.html", "dono.html", "equipe.html", "icone.png", "img/chama-96.png", "img/icone-96.png"])
    ok(existsSync(join(pasta, f)), `tem ${f}`);
  if (!/^https:/.test(cfg.logo)) ok(existsSync(join(pasta, cfg.logo)), `tem o logo (${cfg.logo})`);
  const menu = (await import(pathToFileURL(join(pasta, "cardapio-dados.js")).href)).default;
  ok(menu.length > 0 && menu.every(p => p.id && p.nome && typeof p.preco === "number"), `cardápio com ${menu.length} itens, todos com id, nome e preço`);
  ok(new Set(menu.map(p => p.id)).size === menu.length, "nenhum item repetido no cardápio");
  const semArea = menu.filter(p => p.area && !cfg.areas[p.area]);
  ok(!semArea.length, `toda área de cozinha do cardápio existe no cadastro (${Object.keys(cfg.areas).join(", ")})`);
  const ids = new Set(menu.map(p => p.id));
  ok((cfg.fidelidade?.premios || []).every(p => ids.has(p.id)), "todo prêmio do clube existe no cardápio");
  for (const p of menu.filter(p => p.foto && !/^https:/.test(p.foto))) { if (!existsSync(join(pasta, p.foto))) { ok(false, `foto ${p.foto} existe`); } }
}

// ---------- comanda e separação das casas, com o programa de verdade (modo local, sem banco) ----------
console.log("\nComanda e separação das casas");
const guardado = new Map();
globalThis.localStorage = { getItem: k => guardado.has(k) ? guardado.get(k) : null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: k => guardado.delete(k) };
globalThis.window = globalThis;
globalThis.location = { search: "?local=1", pathname: "/garcom.html", hostname: "teste" };
globalThis.document = { addEventListener() {}, querySelectorAll: () => [], createElement: () => ({ style: {}, setAttribute() {} }), body: { appendChild() {} }, dispatchEvent() {}, getElementById: () => null, visibilityState: "visible" };
globalThis.addEventListener = () => {};
globalThis.Event = class { constructor(t) { this.type = t; } };
if (!globalThis.navigator) globalThis.navigator = { onLine: true };
const sistemas = {};
for (const c of casas) sistemas[c.slug] = await import(pathToFileURL(join(RAIZ, "saida", c.slug, "sistema.js")).href + `?casa=${c.slug}`);
const [a, b] = casas.map(c => c.slug);
const A = sistemas[a], B = sistemas[b];
ok(A.db.modo === "local" && B.db.modo === "local", "testes rodam no modo local (nenhum dado vai para o banco)");
const lerPedidos = S => new Promise(res => { const off = S.db.on("pedidos", v => { res(v || {}); setTimeout(() => off?.(), 0); }); });
const agora = Date.now();
await A.db.set("pedidos/p1", { mesa: "5", comanda: "k1", cliente: "Ana", itens: [{ id: "x", nome: "Espeto", preco: 10, qtd: 2 }], status: "entregue", criado: agora, pago: false });
await A.db.set("pedidos/p2", { mesa: "5", comanda: "k1", cliente: "Ana", itens: [{ id: "y", nome: "Cerveja", preco: 14, qtd: 1 }], status: "entregue", criado: agora, pago: false });
let pedidos = await lerPedidos(A);
ok(A.comandaDaMesa(pedidos, 5).length === 2, "mesa 5 com 2 pedidos em aberto antes de pagar");
// garçom fecha a conta (como em garcom.html: marca cada pedido da comanda como pago)
for (const id of ["p1", "p2"]) await A.db.patch(`pedidos/${id}`, { pago: true, pagoEm: agora, pagamento: "Pix" });
await A.db.set("pedidos/p3", { mesa: "5", comanda: "k1", cliente: "Ana", itens: [{ id: "x", nome: "Espeto", preco: 10, qtd: 1 }], status: "novo", criado: agora + 1, pago: false });
pedidos = await lerPedidos(A);
const aberta = A.comandaDaMesa(pedidos, 5);
ok(aberta.length === 1 && aberta[0].id === "p3", "depois de pagar, a comanda nova só tem o pedido novo (não volta o que já foi pago)");
ok(A.comandasDaMesa(pedidos, 5).reduce((s, c) => s + c.total, 0) === 10, "o total a pagar é só o do pedido novo (R$ 10)");
const pedidosB = await lerPedidos(B);
ok(!Object.keys(pedidosB).length, `${casas[1].nome} não enxerga os pedidos de ${casas[0].nome}`);

console.log(`\n${total - falhas} de ${total} testes passaram`);
if (falhas) { console.log(`${falhas} falharam: NÃO publicar.`); process.exit(1); }
process.exit(0); // as telas deixam relógios ligados; o teste acabou
