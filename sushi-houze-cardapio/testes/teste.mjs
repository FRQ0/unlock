// Testa o servidor do salão com um banco falso (nada sai daqui).
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { estado, ligar, CHAVE } from "./banco-falso.mjs";
process.env.VERCEL_ENV = "preview"; process.env.SEGREDO_SALAO = "s".repeat(48); process.env.SH_CHAVE = CHAVE;
ligar();
const arvore = estado.arvore;
const { default: handler } = await import(process.argv[2] || new URL("../api/salao.js", import.meta.url));
const L = "sushihouse-teste";
async function chamar(corpo) {
  let st = 200, out;
  const res = { setHeader() {}, status(s) { st = s; return this; }, json(j) { out = j; return this; }, end() { return this; } };
  await handler({ method: "POST", body: { loja: L, ...corpo } }, res);
  return { st, ...out };
}
let r;
// loja real não pode ser tocada na versão de teste
r = await chamar({ f: "semear", loja: "sushihouse" }); assert.equal(r.st, 404);
r = await chamar({ f: "semear" }); assert.equal(r.ok, true);
assert.ok(!JSON.stringify(arvore.segredos).includes('"1111"'), "PIN não pode ficar em texto puro");
// entrar
r = await chamar({ f: "entrar", uid: "g1", tela: "garcom", pin: "9999" }); assert.equal(r.st, 403);
r = await chamar({ f: "entrar", uid: "g1", tela: "garcom", pin: "1111" }); assert.ok(r.token); const G = r.token;
r = await chamar({ f: "entrar", uid: "c1", tela: "garcom", pin: "2222" }); assert.equal(r.st, 403, "cozinha não entra na tela do garçom");
r = await chamar({ f: "entrar", uid: "c1", tela: "cozinha", pin: "2222" }); const C = r.token; assert.ok(C);
r = await chamar({ f: "entrar", uid: "dono", tela: "dono", pin: "1234" }); const D = r.token; assert.ok(D);
// estoque sem PIN próprio: só quem entrou no painel do dono (dono ou gerente) recebe a sessão do estoque
r = await chamar({ f: "estoque", token: D }); assert.equal(r.token, "est-teste");
r = await chamar({ f: "estoque", token: G }); assert.equal(r.st, 403, "garçom não abre o estoque");
r = await chamar({ f: "estoque" }); assert.equal(r.st, 403, "sem entrar não abre o estoque");
// sessão forjada
r = await chamar({ f: "gravar", token: G.slice(0, -2) + "xx", ops: [{ c: "pedidos", v: {}, novo: true }] }); assert.equal(r.st, 401);
// cliente: pedido para o garçom com preço falso -> servidor põe o preço certo
r = await chamar({ f: "gravar", ops: [{ c: "solicitacoes", novo: true, v: { mesa: "3", itens: [{ id: "c39", nome: "x", preco: 0.01, qtd: 2 }], status: "ok", criado: 1 } }] });
assert.equal(r.ok, true); const sid = r.criados[0].id;
const sol = arvore.lojas[L].solicitacoes[sid];
assert.equal(sol.itens[0].preco, 38); assert.equal(sol.itens[0].nome, "Hot roll tradicional"); assert.equal(sol.status, "aberto");
// cliente não grava pedido direto, nem pontos, nem cartões, nem apaga pedidos
r = await chamar({ f: "gravar", ops: [{ c: "pedidos", novo: true, v: { mesa: "3", itens: [] } }] }); assert.equal(r.st, 403);
r = await chamar({ f: "gravar", ops: [{ c: "fidmesa/3/abc", v: { nome: "x" } }] }); assert.equal(r.st, 403);
r = await chamar({ f: "gravar", ops: [{ c: "pedidos", v: null }] }); assert.equal(r.st, 403);
r = await chamar({ f: "gravar", ops: [{ c: "cartoes/x", v: { pontos: 9999 } }] }); assert.equal(r.st, 403);
r = await chamar({ f: "gravar", ops: [{ c: "equipe/g1", v: { nome: "hacker", papel: "dono", t: 1 } }] }); assert.equal(r.st, 403);
// chamado: só quem criou cancela
r = await chamar({ f: "gravar", ops: [{ c: "chamados", novo: true, v: { mesa: "3", tipo: "garcom", motivo: "<script>x</script>Fazer pedido" } }] });
const ch = r.criados[0]; assert.ok(ch.dono); assert.ok(!arvore.lojas[L].chamados[ch.id].motivo.includes("<"));
r = await chamar({ f: "gravar", ops: [{ c: `chamados/${ch.id}`, v: null, dono: "errado" }] }); assert.equal(r.st, 403);
r = await chamar({ f: "gravar", ops: [{ c: `chamados/${ch.id}`, v: null, dono: ch.dono }] }); assert.equal(r.ok, true);
assert.equal(arvore.lojas[L].chamados?.[ch.id], undefined);
r = await chamar({ f: "gravar", ops: [{ c: "chamados", novo: true, v: { mesa: "99", tipo: "garcom" } }] }); assert.equal(r.st, 400);
// garçom aprova (cria pedido) e mexe na operação
r = await chamar({ f: "gravar", token: G, ops: [{ c: "pedidos", novo: true, v: { mesa: "3", itens: sol.itens, status: "novo", criado: Date.now(), pago: false } }, { c: `solicitacoes/${sid}/status`, v: "ok" }] });
assert.equal(r.ok, true); const pid = r.criados[0].id;
r = await chamar({ f: "gravar", token: G, ops: [{ c: "fidmesa/3/abc", v: { nome: "x" } }] }); assert.equal(r.st, 403, "presença só pelo clube");
// cozinha: só andamento do pedido
r = await chamar({ f: "gravar", token: C, ops: [{ c: `pedidos/${pid}/status`, v: "preparando" }, { c: `pedidos/${pid}/tPreparo`, v: Date.now() }] }); assert.equal(r.ok, true);
r = await chamar({ f: "gravar", token: C, ops: [{ c: `pedidos/${pid}/pago`, v: true }] }); assert.equal(r.st, 403);
r = await chamar({ f: "gravar", token: C, ops: [{ c: "contas", novo: true, v: {} }] }); assert.equal(r.st, 403);
r = await chamar({ f: "gravar", token: C, ops: [{ c: `pedidos/${pid}`, v: null }] }); assert.equal(r.st, 403);
// clube de pontos
r = await chamar({ f: "cartao", acao: "abrir", nome: "Ana Paula Souza", tel: "(34) 99876-5432" }); assert.equal(r.ok, true);
const A = { k: r.k, s: r.s };
const antiga = crypto.createHash("sha256").update(`${L}:34998765432`).digest().subarray(0, 16).toString("hex");
assert.notEqual(A.k, antiga, "código do cartão não pode ser o SHA do celular");
const cartaoA = arvore.cartoes[L][A.k];
assert.equal(cartaoA.nome, "Ana"); assert.ok(!JSON.stringify(cartaoA).includes("998765432"), "celular inteiro não fica no banco");
r = await chamar({ f: "cartao", acao: "ler", k: A.k, s: "x".repeat(48) }); assert.equal(r.st, 401);
r = await chamar({ f: "cartao", acao: "abrir", nome: "Bruno", tel: "34998765432" }); assert.equal(r.st, 409, "outro nome não abre o cartão de alguém");
r = await chamar({ f: "cartao", acao: "mesa", ...A, mesa: "3" }); assert.equal(r.ok, true);
const naMesa = arvore.lojas[L].fidmesa["3"][A.k];
assert.deepEqual(Object.keys(naMesa).sort(), ["nome", "t"]); assert.equal(naMesa.final, undefined);
r = await chamar({ f: "cartao", acao: "mesa", ...A, mesa: "3", quer: "c09" }); assert.equal(r.st, 400, "sem pontos para o prêmio");
r = await chamar({ f: "pontos", mesa: "3", total: 100 }); assert.equal(r.st, 401, "cliente não dá pontos");
r = await chamar({ f: "pontos", token: C, mesa: "3", total: 100 }); assert.equal(r.st, 403, "cozinha não dá pontos");
r = await chamar({ f: "cartoes", token: G, ks: [A.k] }); assert.equal(r.cartoes[A.k].final, "5432");
r = await chamar({ f: "pontos", token: G, mesa: "3", total: 100 }); assert.equal(r.ganhos[0].ganho, 100);
assert.equal(arvore.cartoes[L][A.k].pontos, 100); assert.equal(arvore.lojas[L].fidmesa?.["3"], undefined);
await chamar({ f: "cartao", acao: "mesa", ...A, mesa: "5" });
r = await chamar({ f: "pontos", token: G, mesa: "5", total: 100 }); assert.equal(r.ganhos[0].jaGanhou, true, "1 visita a cada 12 h");
assert.equal(arvore.cartoes[L][A.k].pontos, 100);
await chamar({ f: "cartao", acao: "mesa", ...A, mesa: "5", quer: "c69" });
r = await chamar({ f: "resgatar", token: G, mesa: "5", k: A.k, id: "c69" }); assert.equal(r.ok, true);
assert.equal(arvore.cartoes[L][A.k].pontos, 20);
const premio = Object.values(arvore.lojas[L].pedidos).find(p => p.itens[0].preco === 0);
assert.ok(premio && premio.itens[0].obs.includes("Ana") && !premio.itens[0].obs.includes("Souza"));
r = await chamar({ f: "resgatar", token: G, mesa: "5", k: A.k, id: "c09" }); assert.equal(r.ok, false);
// o mesmo celular digitado de outro jeito cai no mesmo cartão, com os mesmos pontos
for (const tel of ["998765432", "+55 34 99876-5432", "5534998765432", "034 99876-5432"]) {
  r = await chamar({ f: "cartao", acao: "abrir", nome: "Ana", tel }); assert.equal(r.k, A.k, `mesmo cartão para ${tel}`); assert.equal(r.cartao.pontos, 20);
}
r = await chamar({ f: "cartao", acao: "abrir", nome: "Ana", tel: "349977722264" }); assert.equal(r.st, 400, "número com dígito a mais não entra");
// cartão guardado antes sem o 9 (34 9111-3333) é achado e juntado com quem digita 99111-3333
const sem9 = crypto.createHash("sha256").update(`${L}:3491113333`).digest().subarray(0, 16).toString("hex");
estado.antigo.cartoes = { [L]: { [sem9]: { nome: "Dani", final: "3333", pontos: 50, tSelo: Date.now() - 864e5, visitas: 1 } } };
r = await chamar({ f: "cartao", acao: "abrir", nome: "Dani", tel: "991113333" }); assert.equal(r.cartao.pontos, 50, "pontos do cartão sem o 9 vêm junto");
assert.equal(estado.antigo.cartoes[L][sem9], undefined);
// cartão antigo (código = SHA do celular, com selos) vem junto ao entrar de novo
const velha = crypto.createHash("sha256").update(`${L}:34991112222`).digest().subarray(0, 16).toString("hex");
estado.antigo.cartoes = { [L]: { [velha]: { nome: "Carlos Lima", final: "2222", selos: 3, tSelo: Date.now() - 864e5, visitas: 3 } } };
r = await chamar({ f: "cartao", acao: "abrir", nome: "carlos", tel: "34991112222" }); assert.equal(r.cartao.pontos, 180);
assert.equal(estado.antigo.cartoes[L][velha], undefined, "cartão antigo some do Firebase");
assert.equal(arvore.cartoes[L][velha], undefined, "e não fica com o código antigo no banco novo");
// apagar meus dados
const B = { k: r.k, s: r.s };
await chamar({ f: "cartao", acao: "mesa", ...B, mesa: "7" });
r = await chamar({ f: "cartao", acao: "apagar", ...B }); assert.equal(r.ok, true);
assert.equal(arvore.cartoes[L][B.k], undefined); assert.equal(arvore.lojas[L].fidmesa?.["7"]?.[B.k], undefined);
// trava do PIN: 5 erros travam
for (let i = 0; i < 5; i++) await chamar({ f: "entrar", uid: "g1", tela: "garcom", pin: String(1000 + i) });
r = await chamar({ f: "entrar", uid: "g1", tela: "garcom", pin: "1111" }); assert.equal(r.st, 429, "travado depois de 5 erros");
// equipe: PIN do dono, PIN fraco, troca derruba a sessão antiga
r = await chamar({ f: "pessoa", uid: "c1", nome: "Cozinha", papel: "cozinha", pin: "5831", prova: "0000" }); assert.equal(r.st, 403);
r = await chamar({ f: "pessoa", uid: "c1", nome: "Cozinha", papel: "cozinha", pin: "1111", prova: "1234" }); assert.equal(r.st, 400);
r = await chamar({ f: "pessoa", uid: "c1", nome: "Cozinha", papel: "cozinha", pin: "5831", prova: "1234" }); assert.equal(r.ok, true);
r = await chamar({ f: "gravar", token: C, ops: [{ c: `pedidos/${pid}/status`, v: "pronto" }] }); assert.equal(r.st, 401, "sessão antiga cai quando o PIN muda");
r = await chamar({ f: "pessoa", uid: "dono", nome: "Dono", pin: "7350", prova: "1234", minha: true, tela: "dono" }); assert.ok(r.token); const D1 = r.token;
r = await chamar({ f: "gravar", token: D, ops: [{ c: "esgotados/c39", v: true }] }); assert.equal(r.st, 401);
r = await chamar({ f: "gravar", token: D1, ops: [{ c: "esgotados/c39", v: true }] }); assert.equal(r.ok, true);
r = await chamar({ f: "gravar", ops: [{ c: "solicitacoes", novo: true, v: { mesa: "3", itens: [{ id: "c39", qtd: 1 }] } }] }); assert.equal(r.st, 400, "esgotado não entra");
// arrumar: PIN antigo em texto puro vira embaralhado
arvore.segredos[L].g9 = { papel: "garcom", pin: "4826", t: 5 }; arvore.lojas[L].equipe.g9 = { nome: "Velho", papel: "garcom", t: 5 };
r = await chamar({ f: "entrar", uid: "dono", tela: "dono", pin: "7350" }); const D2 = r.token;
r = await chamar({ f: "arrumar", token: D2 }); assert.equal(r.ok, true);
assert.equal(arvore.segredos[L].g9.pin, undefined); assert.ok(arvore.segredos[L].g9.pinHash);
r = await chamar({ f: "entrar", uid: "g9", tela: "garcom", pin: "4826" }); assert.ok(r.token, "PIN antigo continua valendo depois de embaralhado");
// aviso: só equipe inscreve
r = await chamar({ f: "aviso", acao: "ligar", id: "abcdefghijklmnopqrstuv-garcom", sub: { endpoint: "https://x.y/z", keys: { p256dh: "a", auth: "b" } } }); assert.equal(r.st, 401);
r = await chamar({ f: "aviso", acao: "ligar", token: r.token ?? D2, id: "abcdefghijklmnopqrstuv-garcom", sub: { endpoint: "https://x.y/z", keys: { p256dh: "a", auth: "b" } } }); assert.equal(r.ok, true, JSON.stringify(r));
// PIN que só existe no Firebase antigo: vem para o banco novo no primeiro acerto (e o errado não entra)
estado.antigo.segredos = { [L]: { g7: { papel: "garcom", pin: "3917" } } };
arvore.lojas[L].equipe.g7 = { nome: "Novo", papel: "garcom", t: 9 };   // veio pelo migrar
r = await chamar({ f: "gravar", token: D2, ops: [{ c: "equipe/g7", v: { nome: "x", papel: "dono", t: 1 } }] }); assert.equal(r.st, 403, "equipe só pelo PIN do dono");
r = await chamar({ f: "entrar", uid: "g7", tela: "garcom", pin: "8917" }); assert.equal(r.st, 403);
assert.equal(arvore.segredos[L].g7, undefined);
r = await chamar({ f: "entrar", uid: "g7", tela: "garcom", pin: "3917" }); assert.ok(r.token, "PIN do Firebase vale " + JSON.stringify(r));
assert.ok(arvore.segredos[L].g7.pinHash && !arvore.segredos[L].g7.pin);
// migrar do Firebase: copia uma vez só
estado.antigo.lojas = { [L]: { pedidos: { velho1: { mesa: "1", itens: [], pago: true } }, esgotados: { c09: true } } };
// (a 1ª entrada da equipe já marcou a loja como trazida; aqui simulo uma loja que ainda não veio)
delete arvore.privado[L].sistema;
r = await chamar({ f: "entrar", uid: "g7", tela: "garcom", pin: "3917" }); assert.ok(r.token);
assert.equal(arvore.lojas[L].pedidos.velho1.mesa, "1", "a entrada traz o Firebase uma vez");
estado.antigo.lojas[L].pedidos.velho2 = { mesa: "2", itens: [] };
r = await chamar({ f: "migrar" }); assert.equal(r.ja, true, "segunda vez não copia de novo");
assert.equal(arvore.lojas[L].pedidos.velho2, undefined);
console.log("todos os testes passaram");
