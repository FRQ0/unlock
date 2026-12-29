// Servidor do salão do Sushi Höuze: TUDO que é gravado no banco passa por aqui.
// O navegador (cliente, garçom, cozinha, dono) só lê o banco; para gravar, chama esta função,
// que confere quem está pedindo e o que pode ser gravado.
//
//  - Cliente na mesa (sem login): só cria chamado e pedido para o garçom aprovar, cancela o PRÓPRIO
//    chamado e mexe no PRÓPRIO cartão do clube de pontos. Preço e nome do item vêm do cardápio do servidor.
//  - Equipe: entra com o PIN e recebe uma sessão assinada. PIN guardado embaralhado (scrypt), com trava
//    depois de 5 erros. Garçom, gerente e dono mexem na operação do salão; cozinha só no andamento do pedido.
//  - Clube de pontos: o cartão é achado por um código feito com um segredo do servidor (HMAC), então não dá
//    para descobrir o celular pelo código. Ninguém de fora lê os cartões. Pontos só mudam aqui, pelas regras.
import crypto from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { ler, gravarVarios, novoId, temCredencial, lerAntigo, pinAntigoConfere, apagarAntigo, sessaoDoEstoque, medirBanco } from "./_banco.js";
import MENU from "../cardapio-dados.js";
import { FID } from "../clube-regras.js";
import { normalizarCelular, celularOk, formasAntigas } from "../celular.js";

const PREVIA = process.env.VERCEL_ENV === "preview" || process.env.VERCEL_ENV === "development";
// na versão de teste só existe a loja de teste: nada dos dados reais é tocado
const LOJAS = PREVIA ? ["sushihouse-teste"] : ["sushihouse"];
const MESAS_MAX = 50;
const ITEM = Object.fromEntries(MENU.map(p => [p.id, p]));
const PREMIO = Object.fromEntries((FID.premios || []).filter(p => ITEM[p.id]).map(p => [p.id, Math.max(1, Math.round(p.pontos))]));
const PODE = { garcom: ["garcom", "gerente", "dono"], cozinha: ["cozinha", "gerente", "dono"], dono: ["dono", "gerente"] };
const VALIDADE = { dono: 12 * 3600e3, garcom: 30 * 864e5, cozinha: 30 * 864e5 };
const COLECOES = ["pedidos", "chamados", "contas", "solicitacoes", "esgotados", "fidmesa"];

// endereço de quem chamou (para limitar tentativas por aparelho/rede, e não travar a pessoa para todo mundo)
const PEDIDO = new AsyncLocalStorage();     // cada chamada guarda o seu endereço (várias podem rodar juntas)
const ipAtual = () => PEDIDO.getStore()?.ip || "";
const ipDe = req => String(req.headers?.["x-real-ip"] || String(req.headers?.["x-forwarded-for"] || "").split(",")[0] || "").trim().slice(0, 64);

class Erro extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

// ---------- segredo do servidor ----------
// SEGREDO_SALAO precisa ficar sempre o mesmo: é dele que saem os códigos dos cartões do clube.
function segredo() {
  const s = process.env.SEGREDO_SALAO || (PREVIA ? process.env.SH_CHAVE : "");
  if (!s || s.length < 32) throw new Error("sem SEGREDO_SALAO");
  return crypto.createHash("sha256").update("salao:" + s).digest();
}
const hmac = (txt, n = 32) => crypto.createHmac("sha256", segredo()).update(txt).digest("hex").slice(0, n);
const sha = txt => crypto.createHash("sha256").update(String(txt)).digest("hex");
const aleatorio = (n = 24) => crypto.randomBytes(n).toString("hex");
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// ---------- textos ----------
const limpo = (v, n) => typeof v === "string" ? v.replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, n) : "";
const primeiroNome = v => limpo(v, 30).split(" ")[0].slice(0, 20);
const comparavel = v => primeiroNome(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const digitos = tel => normalizarCelular(tel);
const mesaOk = m => { const s = String(m ?? "").replace(/\D/g, ""); const n = +s; if (!s || s.length > 3 || n < 1 || n > MESAS_MAX) throw new Erro("mesa inválida"); return String(n); };
const uidOk = id => { if (typeof id !== "string" || !/^[A-Za-z0-9_-]{2,40}$/.test(id)) throw new Erro("pessoa inválida"); return id; };
const idOk = id => { if (typeof id !== "string" || !/^[A-Za-z0-9_-]{4,40}$/.test(id)) throw new Erro("id inválido"); return id; };

// ---------- PIN (scrypt) ----------
const embaralhar = pin => { const sal = crypto.randomBytes(16).toString("hex"); return `s1$${sal}$${crypto.scryptSync(String(pin), sal, 32).toString("hex")}`; };
function pinConfere(seg, pin) {
  if (!seg || !/^\d{4}$/.test(String(pin || ""))) return false;
  if (typeof seg.pinHash === "string") { const [, sal, h] = seg.pinHash.split("$"); return !!sal && igual(crypto.scryptSync(String(pin), sal, 32).toString("hex"), h); }
  return typeof seg.pin === "string" && igual(seg.pin, String(pin));   // PIN antigo em texto puro: vale uma vez e já é trocado
}

// ---------- limite de tentativas ----------
// conta no banco (privado/<loja>/limite/<chave>) quantas vezes algo aconteceu na janela; devolve false se passou
async function dentroDoLimite(loja, chave, max, janelaMs) {
  const cam = `privado/${loja}/limite/${sha(chave).slice(0, 32)}`;
  const j = Math.floor(Date.now() / janelaMs);
  const v = await ler(cam);
  const n = v && v.j === j ? v.n : 0;
  if (n >= max) return false;
  await gravarVarios({ [cam]: { j, n: n + 1 } });
  return true;
}
// trava em dois níveis: 5 erros seguidos na MESMA rede travam só aquela rede (assim alguém de fora não
// tranca o dono para todo mundo); 30 erros somando todas as redes travam a pessoa (contra quem tenta de vários lugares)
const rede = () => sha("ip:" + ipAtual()).slice(0, 12);
const camTrava = (loja, uid, total) => `privado/${loja}/travas/${total ? uid : `${uid}-${rede()}`}`;
async function travado(loja, uid) {
  const [a, b] = await Promise.all([ler(camTrava(loja, uid, false)), ler(camTrava(loja, uid, true))]);
  return Math.max(a && a.ate > Date.now() ? a.ate : 0, b && b.ate > Date.now() ? b.ate : 0);
}
async function errou(loja, uid) {
  await errouEm(loja, uid, camTrava(loja, uid, false), 5);
  await errouEm(loja, uid, camTrava(loja, uid, true), 30);
}
async function errouEm(loja, uid, cam, max) {
  const t = (await ler(cam)) || { falhas: 0, rodada: 0 };
  const falhas = (t.falhas || 0) + 1, rodada = t.rodada || 0;
  if (falhas >= max) {
    const ms = Math.min(24 * 3600e3, 15 * 60e3 * 2 ** rodada);
    await gravarVarios({ [cam]: { falhas: 0, rodada: rodada + 1, ate: Date.now() + ms } });
    await registro(loja, uid, "pin travado", `${Math.round(ms / 60e3)} min`);
  } else await gravarVarios({ [cam]: { ...t, falhas } });
}
const acertou = (loja, uid) => gravarVarios({ [camTrava(loja, uid, false)]: null, [camTrava(loja, uid, true)]: null });
const linhaRegistro = (quem, acao, det = "") => ({ t: Date.now(), quem: String(quem || "").slice(0, 40), acao, det: String(det).slice(0, 200) });
const registro = (loja, quem, acao, det = "") => gravarVarios({ [`privado/${loja}/registro/${novoId()}`]: linhaRegistro(quem, acao, det) }).catch(() => {});

// ---------- sessão da equipe (assinada, sem guardar no banco) ----------
function criarSessao(loja, uid, papel, tela, t) {
  const dados = { l: loja, u: uid, p: papel, s: tela, t, e: Date.now() + VALIDADE[tela] };
  const corpo = Buffer.from(JSON.stringify(dados)).toString("base64url");
  return `${corpo}.${hmac("sessao:" + corpo, 43)}`;
}
// confere a assinatura e se a pessoa continua na equipe com o mesmo cargo e PIN (o dono trocou: a sessão cai)
async function sessao(loja, token) {
  if (typeof token !== "string" || token.length > 600) return null;
  const [corpo, ass] = token.split(".");
  if (!corpo || !ass || !igual(ass, hmac("sessao:" + corpo, 43))) return null;
  let d; try { d = JSON.parse(Buffer.from(corpo, "base64url").toString()); } catch { return null; }
  if (d.l !== loja || d.e < Date.now() || !PODE[d.s]) return null;
  const pub = await ler(`lojas/${loja}/equipe/${d.u}`);
  if (!pub || pub.t !== d.t || pub.papel !== d.p || !PODE[d.s].includes(pub.papel)) return null;
  return { uid: d.u, papel: d.p, tela: d.s, nome: pub.nome };
}
const ehSalao = s => s && ["garcom", "gerente", "dono"].includes(s.papel) && s.tela !== "cozinha";
const exigir = (s, ok) => { if (!s) throw new Erro("entre de novo com o seu PIN", 401); if (!ok) throw new Erro("sem permissão", 403); };

// ---------- itens que o cliente mandou: nome e preço sempre do cardápio ----------
async function itensOk(loja, itens) {
  if (!Array.isArray(itens) || !itens.length || itens.length > 40) throw new Erro("itens inválidos");
  const esg = (await ler(`lojas/${loja}/esgotados`)) || {};
  return itens.map(i => {
    const p = ITEM[i?.id];
    if (!p) throw new Erro("item fora do cardápio");
    if (esg[p.id]) throw new Erro(`item esgotado: ${p.nome}`);
    const qtd = Math.floor(+i.qtd);
    if (!(qtd >= 1 && qtd <= 50)) throw new Erro("quantidade inválida");
    return { id: p.id, nome: p.nome, preco: p.preco, qtd, ...(i.sug === true ? { sug: true } : {}) };
  });
}
const FORMAS = ["Pix", "Cartão", "Dinheiro"];
// o que o cliente pode criar: chamado do garçom/conta e pedido para o garçom aprovar
async function novoDoCliente(loja, col, v) {
  if (!v || typeof v !== "object") throw new Erro("valor inválido");
  const mesa = mesaOk(v.mesa), criado = Date.now();
  if (!(await dentroDoLimite(loja, `mesa:${mesa}`, 40, 10 * 60e3))) throw new Erro("muitos envios nesta mesa, chame o garçom", 429);
  // a mesa vem do link e pode ser trocada: limita também por rede, para ninguém de fora encher o garçom de chamados falsos
  if (ipAtual() && !(await dentroDoLimite(loja, `rede:${rede()}`, 60, 10 * 60e3))) throw new Erro("muitos envios, chame o garçom", 429);
  if (col === "solicitacoes") {
    const obs = limpo(v.obs, 140);
    return { mesa, status: "aberto", criado, itens: await itensOk(loja, v.itens), ...(obs ? { obs } : {}) };
  }
  if (!["garcom", "conta"].includes(v.tipo)) throw new Erro("chamado inválido");
  const r = { mesa, tipo: v.tipo, status: "aberto", criado };
  if (v.tipo === "garcom") { const m = limpo(v.motivo, 60); if (m) r.motivo = m; }
  else {
    if (["Pix", "Cartão", "Dinheiro", "Dividido"].includes(v.pagamento)) r.pagamento = v.pagamento;
    const n = Math.floor(+v.pessoas); if (n >= 1 && n <= 30) r.pessoas = n;
    if (Array.isArray(v.pagamentos)) r.pagamentos = v.pagamentos.slice(0, 30).map(f => FORMAS.includes(f) ? f : null);
  }
  return r;
}

// ---------- gravar (a escrita geral do salão) ----------
// ops = [{ c: "pedidos/abc", v: {...} | null, novo?: true }]  (c é relativo à loja; v null = apagar)
const CAMINHO = /^[A-Za-z0-9_-]{1,40}(\/[A-Za-z0-9_ -]{1,40}){0,4}$/;
const COZINHA_PODE = ["status", "tPreparo", "tPronto"];
async function gravar(loja, b) {
  const ops = b.ops;
  if (!Array.isArray(ops) || !ops.length || ops.length > 200) throw new Erro("pedido inválido");
  const s = b.token ? await sessao(loja, b.token) : null;
  if (b.token && !s) throw new Erro("entre de novo com o seu PIN", 401);
  const mapa = {}, criados = [];
  for (const op of ops) {
    const c = op?.c, v = op?.v === undefined ? null : op.v;
    if (typeof c !== "string" || !CAMINHO.test(c)) throw new Erro("caminho inválido");
    if (v !== null && JSON.stringify(v).length > 20000) throw new Erro("valor grande demais");
    const seg = c.split("/"), col = seg[0];
    if (!COLECOES.includes(col)) throw new Erro("sem permissão", 403);
    if (!s) {
      // cliente na mesa
      if (ops.length > 3) throw new Erro("sem permissão", 403);
      if (op.novo && seg.length === 1 && (col === "chamados" || col === "solicitacoes")) {
        const id = novoId(), dono = aleatorio(16);
        mapa[`lojas/${loja}/${col}/${id}`] = await novoDoCliente(loja, col, v);
        mapa[`privado/${loja}/dono-${col}/${id}`] = sha(dono);
        criados.push({ id, dono });
        continue;
      }
      if (col === "chamados" && seg.length === 2 && v === null) {
        idOk(seg[1]);
        const h = await ler(`privado/${loja}/dono-chamados/${seg[1]}`);
        if (!h || !igual(h, sha(op.dono || ""))) throw new Erro("sem permissão", 403);
        mapa[`lojas/${loja}/${c}`] = null;
        mapa[`privado/${loja}/dono-chamados/${seg[1]}`] = null;
        continue;
      }
      throw new Erro("sem permissão", 403);
    }
    // equipe
    if (s.tela === "cozinha" || s.papel === "cozinha") {
      // cozinha: só o andamento do pedido (status, hora do preparo e de pronto)
      if (col !== "pedidos" || op.novo || seg.length !== 3 || !COZINHA_PODE.includes(seg[2])) throw new Erro("sem permissão", 403);
      if (v !== null && typeof v !== "number" && !["novo", "preparando", "pronto", "entregue"].includes(v)) throw new Erro("valor inválido");
    } else exigir(s, ehSalao(s) || s.tela === "dono");
    if (col === "fidmesa" && v !== null) throw new Erro("sem permissão", 403);   // presença na mesa só pelo clube
    // ninguém troca uma coleção inteira de uma vez (isso apagaria tudo)
    if (seg.length === 1 && !op.novo) throw new Erro("sem permissão", 403);
    // pedidos e contas são o caixa do restaurante: no sistema de verdade não se apaga, só se marca
    if (!PREVIA && v === null && seg.length === 2 && (col === "pedidos" || col === "contas")) throw new Erro("pedido e conta não se apagam", 403);
    if (op.novo) {
      if (seg.length !== 1) throw new Erro("caminho inválido");
      const id = novoId();
      mapa[`lojas/${loja}/${col}/${id}`] = v;
      criados.push({ id });
    } else mapa[`lojas/${loja}/${c}`] = v;
  }
  // o banco não aceita um caminho e outro dentro dele na mesma gravação
  const ks = Object.keys(mapa).sort();
  for (let i = 1; i < ks.length; i++) if (ks[i].startsWith(ks[i - 1] + "/")) throw new Erro("caminhos repetidos");
  await gravarVarios(mapa);
  return { ok: true, criados };
}

// ---------- equipe ----------
async function entrar(loja, b) {
  const uid = uidOk(String(b.uid || "")), tela = String(b.tela || "");
  if (!PODE[tela]) throw new Erro("tela inválida");
  // tudo o que precisa ler vai numa leva só (cada ida ao banco custa tempo)
  const camLim = `privado/${loja}/limite/${sha("entrar").slice(0, 32)}`, janela = Math.floor(Date.now() / (10 * 60e3));
  let [trava, travaTotal, lim, migrado, seg, pub] = await Promise.all([ler(camTrava(loja, uid, false)), ler(camTrava(loja, uid, true)), ler(camLim), ler(`privado/${loja}/sistema/migrado`), ler(`segredos/${loja}/${uid}`), ler(`lojas/${loja}/equipe/${uid}`)]);
  const ate = Math.max(trava && trava.ate > Date.now() ? trava.ate : 0, travaTotal && travaTotal.ate > Date.now() ? travaTotal.ate : 0);
  if (ate) throw new Erro(`Muitas tentativas erradas. Tente de novo às ${new Date(ate).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}`, 429);
  const n = lim && lim.j === janela ? lim.n : 0;
  if (n >= 300) throw new Erro("muitas tentativas, espere uns minutos", 429);
  // primeira entrada depois da mudança: traz do Firebase a equipe, os esgotados, os pedidos e as contas (uma vez só)
  if (!migrado) { await migrar(loja); [seg, pub] = await Promise.all([ler(`segredos/${loja}/${uid}`), ler(`lojas/${loja}/equipe/${uid}`)]); }
  const mapa = { [camLim]: { j: janela, n: n + 1 } };
  // primeira entrada depois da mudança do Firebase: confere o PIN no banco antigo e já guarda embaralhado aqui
  if (!seg && pub && PODE[tela].includes(pub.papel) && /^\d{4}$/.test(String(b.pin || "")) && await pinDoFirebase(loja, uid, pub.papel, String(b.pin))) {
    seg = { papel: pub.papel, t: pub.t, pinHash: embaralhar(String(b.pin)) };
    mapa[`segredos/${loja}/${uid}`] = seg;
    mapa[`privado/${loja}/registro/${novoId()}`] = linhaRegistro(uid, "PIN trazido do Firebase");
  }
  if (!pub || !PODE[tela].includes(pub.papel) || !seg || seg.papel !== pub.papel || !pinConfere(seg, b.pin)) {
    await gravarVarios(mapa);
    await errou(loja, uid); await registro(loja, uid, "pin errado", tela);
    throw new Erro("PIN errado", 403);
  }
  if (trava) mapa[camTrava(loja, uid, false)] = null;
  if (travaTotal) mapa[camTrava(loja, uid, true)] = null;
  if (typeof seg.pin === "string" && !mapa[`segredos/${loja}/${uid}`]) mapa[`segredos/${loja}/${uid}`] = { ...seg, pin: undefined, prova: undefined, pinHash: embaralhar(seg.pin) };
  mapa[`privado/${loja}/registro/${novoId()}`] = linhaRegistro(uid, "entrou", tela);
  await gravarVarios(JSON.parse(JSON.stringify(mapa)));
  return { ok: true, token: criarSessao(loja, uid, pub.papel, tela, pub.t), uid, nome: pub.nome, papel: pub.papel, t: pub.t };
}
// o Firebase antigo só aceitava gravar em /entradas com o PIN certo. Para confiar nisso, primeiro confere
// que ele RECUSA um PIN errado; se aceitar qualquer coisa, não vale como conferência.
async function pinDoFirebase(loja, uid, papel, pin) {
  const errado = String((+pin + 5000) % 10000).padStart(4, "0");
  if (await pinAntigoConfere(loja, uid, papel, errado)) return false;
  return pinAntigoConfere(loja, uid, papel, pin);
}

// salvar ou tirar pessoa: confirma com o PIN do dono (com a mesma trava)
async function pessoa(loja, b) {
  const ate = await travado(loja, "dono");
  if (ate) throw new Erro("Muitas tentativas erradas com o PIN do dono. Espere um pouco", 429);
  let segDono = await ler(`segredos/${loja}/dono`);
  let donoDoFirebase = false;
  if (!segDono && await pinDoFirebase(loja, "dono", "dono", String(b.prova || ""))) { segDono = { papel: "dono", t: Date.now(), pinHash: embaralhar(String(b.prova)) }; donoDoFirebase = true; }
  if (!pinConfere(segDono, b.prova)) { await errou(loja, "dono"); throw new Erro("PIN do dono errado", 403); }
  await acertou(loja, "dono");
  const uid = b.uid ? uidOk(String(b.uid)) : `p${aleatorio(5)}`, t = Date.now();
  const mapa = {};
  if (typeof segDono.pin === "string") { mapa[`segredos/${loja}/dono/pinHash`] = embaralhar(segDono.pin); mapa[`segredos/${loja}/dono/pin`] = null; }
  else if (donoDoFirebase && uid !== "dono") mapa[`segredos/${loja}/dono`] = segDono;
  if (b.tirar) {
    if (uid === "dono") throw new Erro("o dono não sai da equipe");
    mapa[`segredos/${loja}/${uid}`] = { papel: "fora", t };
    mapa[`lojas/${loja}/equipe/${uid}`] = null;
    await gravarVarios(mapa); await registro(loja, "dono", "tirou pessoa", uid);
    return { ok: true, uid };
  }
  const papel = uid === "dono" ? "dono" : String(b.papel || "");
  if (!["dono", "gerente", "garcom", "cozinha"].includes(papel) || (papel === "dono" && uid !== "dono")) throw new Erro("cargo inválido");
  const nome = limpo(b.nome, 24);
  if (nome.length < 2) throw new Erro("nome inválido");
  const pin = b.pin == null || b.pin === "" ? null : String(b.pin);
  if (pin !== null && !/^\d{4}$/.test(pin)) throw new Erro("o PIN precisa ter 4 números");
  if (["1234", "1111", "2222", "0000", "1212", "4321"].includes(pin)) throw new Erro("escolha um PIN menos óbvio");
  const atual = await ler(`segredos/${loja}/${uid}`);
  if (!pin && !(atual?.pinHash || atual?.pin)) throw new Erro("o PIN precisa ter 4 números");
  if (pin) mapa[`segredos/${loja}/${uid}`] = { papel, t, pinHash: embaralhar(pin) };
  else { mapa[`segredos/${loja}/${uid}/papel`] = papel; mapa[`segredos/${loja}/${uid}/t`] = t; }
  mapa[`lojas/${loja}/equipe/${uid}`] = { nome, papel, t };
  await gravarVarios(mapa); await registro(loja, "dono", "salvou pessoa", `${uid} ${papel}`);
  // mexeu na própria conta (ex.: dono trocando o PIN): este aparelho continua logado com uma sessão nova
  const token = b.minha && PODE[b.tela]?.includes(papel) ? criarSessao(loja, uid, papel, b.tela, t) : undefined;
  return { ok: true, uid, t, ...(token ? { token } : {}) };
}

// ---------- clube de pontos ----------
const chaveCartao = (loja, dig) => hmac(`cartao:${loja}:${dig}`);
// chave antiga (antes da correção): SHA-256 do celular, que dava para descobrir; só serve para trazer o cartão
async function chaveAntiga(loja, dig) {
  return crypto.createHash("sha256").update(`${loja}:${dig}`).digest().subarray(0, 16).toString("hex");
}
const vencido = c => !!(c && c.tSelo && Date.now() - c.tSelo > FID.validadeDias * 864e5);
const saldo = c => !c ? 0 : (typeof c.pontos === "number" ? c.pontos : (c.selos || 0) * (FID.pontosPorSelo || 0));
const valendo = c => (!c || vencido(c)) ? 0 : Math.max(0, Math.floor(saldo(c)));
const JANELA = (FID.intervaloHoras || 12) * 3600e3;
const publicoCartao = (k, c, staff) => ({ k, nome: primeiroNome(c.nome), pontos: valendo(c), bruto: saldo(c), tSelo: c.tSelo || 0, visitas: c.visitas || 0, resgates: c.resgates || 0, ...(staff || c.final ? { final: c.final || "" } : {}) });

// dois cartões do mesmo celular viram um: soma pontos, visitas e trocas; vale a última visita
function juntarCartoes(a, b) {
  if (!a) return { ...b };
  return { ...a, pontos: valendo(a) + valendo(b), visitas: (a.visitas || 0) + (b.visitas || 0), resgates: (a.resgates || 0) + (b.resgates || 0),
    tSelo: Math.max(a.tSelo || 0, b.tSelo || 0), criado: Math.min(a.criado || Date.now(), b.criado || Date.now()), seg: { ...(b.seg || {}), ...(a.seg || {}) } };
}
async function cartaoDoCliente(loja, k, s) {
  if (typeof k !== "string" || !/^[0-9a-f]{32}$/.test(k) || typeof s !== "string" || s.length < 32 || s.length > 100) throw new Erro("cartão inválido", 401);
  const c = await ler(`cartoes/${loja}/${k}`);
  if (!c || !c.seg || !c.seg[sha(s).slice(0, 40)]) throw new Erro("cartão inválido", 401);
  return c;
}
async function cartao(loja, b) {
  const acao = b.acao;
  if (acao === "abrir") {
    const dig = digitos(b.tel);
    if (!celularOk(dig)) throw new Erro("celular inválido");
    const nome = primeiroNome(b.nome);
    if (nome.length < 2) throw new Erro("nome inválido");
    if (!(await dentroDoLimite(loja, `cel:${dig}`, 8, 3600e3)) || !(await dentroDoLimite(loja, "abrir", 300, 3600e3))) throw new Erro("muitas tentativas, tente mais tarde", 429);
    const k = chaveCartao(loja, dig), cam = `cartoes/${loja}/${k}`;
    const apagarDoFirebase = [];
    let c = await ler(cam);
    const mapa = {};
    if (c && comparavel(c.nome) !== comparavel(nome)) throw new Erro("Esse celular já está no clube com outro nome. Fale com o garçom", 409);
    // o mesmo celular pode ter sido guardado de outro jeito (sem o 9, ou com o código antigo): junta tudo num cartão só
    // (tudo lido de uma vez; o banco antigo, que é mais lento, só quando o cartão ainda não existe aqui)
    const velhos = [];
    for (const d of [dig, ...formasAntigas(dig)]) {
      if (d !== dig) velhos.push({ banco: true, cam: `cartoes/${loja}/${chaveCartao(loja, d)}` });
      const ka = `cartoes/${loja}/${await chaveAntiga(loja, d)}`;
      velhos.push({ banco: true, cam: ka });
      if (!c) velhos.push({ banco: false, cam: ka });
    }
    const achados = await Promise.all(velhos.map(v => (v.banco ? ler(v.cam) : lerAntigo(v.cam)).catch(() => null)));
    velhos.forEach((v, i) => {
      const antigo = achados[i];
      if (!antigo || (antigo.nome && comparavel(antigo.nome) !== comparavel(nome))) return;
      c = juntarCartoes(c, antigo);
      if (v.banco) mapa[v.cam] = null; else apagarDoFirebase.push(v.cam);
    });
    const s = aleatorio(24), seg = { ...(c?.seg || {}) };
    seg[sha(s).slice(0, 40)] = Date.now();
    const ordem = Object.entries(seg).sort((a, z) => z[1] - a[1]).slice(0, 5);
    c = { ...(c || { pontos: 0, visitas: 0, tSelo: 0, criado: Date.now() }), nome, final: dig.slice(-4), seg: Object.fromEntries(ordem), aceite: Date.now() };
    if (typeof c.pontos !== "number") c.pontos = saldo(c);
    delete c.selos;
    mapa[cam] = c;
    await gravarVarios(mapa);
    for (const cam2 of apagarDoFirebase) await apagarAntigo(cam2);   // o cartão sai do banco antigo (que qualquer um lia)
    return { ok: true, k, s, cartao: publicoCartao(k, c, false) };
  }
  if (acao === "ler") { const c = await cartaoDoCliente(loja, b.k, b.s); return { ok: true, cartao: publicoCartao(b.k, c, false) }; }
  if (acao === "mesa") {
    const c = await cartaoDoCliente(loja, b.k, b.s), mesa = mesaOk(b.mesa);
    const quer = b.quer ? String(b.quer) : null;
    if (quer && !PREMIO[quer]) throw new Erro("prêmio inválido");
    if (quer && valendo(c) < PREMIO[quer]) throw new Erro("ainda faltam pontos para este prêmio");
    if (!(await dentroDoLimite(loja, `fid:${b.k}`, 30, 10 * 60e3))) throw new Erro("muitas tentativas", 429);
    // tira o cartão de outras mesas (ninguém ganha pontos em duas mesas)
    const fm = (await ler(`lojas/${loja}/fidmesa`, "&shallow=true")) || {};
    const mapa = {};
    for (const m of Object.keys(fm)) if (m !== mesa) mapa[`lojas/${loja}/fidmesa/${m}/${b.k}`] = null;
    mapa[`lojas/${loja}/fidmesa/${mesa}/${b.k}`] = { nome: primeiroNome(c.nome), t: Date.now(), ...(quer ? { quer } : {}) };
    await gravarVarios(mapa);
    return { ok: true };
  }
  if (acao === "apagar") {
    await cartaoDoCliente(loja, b.k, b.s);
    const fm = (await ler(`lojas/${loja}/fidmesa`, "&shallow=true")) || {};
    const mapa = { [`cartoes/${loja}/${b.k}`]: null };
    for (const m of Object.keys(fm)) mapa[`lojas/${loja}/fidmesa/${m}/${b.k}`] = null;
    await gravarVarios(mapa); await registro(loja, "cliente", "apagou o cartão");
    return { ok: true };
  }
  throw new Erro("ação inválida");
}
// equipe: ler cartões (nome, final e pontos) dos clientes marcados nas mesas
async function cartoesEquipe(loja, s, ks) {
  exigir(s, ehSalao(s));
  if (!Array.isArray(ks) || ks.length > 60) throw new Erro("pedido inválido");
  const r = {};
  await Promise.all(ks.filter(k => typeof k === "string" && /^[0-9a-f]{32}$/.test(k)).map(async k => { const c = await ler(`cartoes/${loja}/${k}`); r[k] = c ? publicoCartao(k, c, true) : null; }));
  return { ok: true, cartoes: r };
}
// fechar a conta: cada cartão marcado na mesa ganha os pontos da visita
async function darPontos(loja, s, b) {
  exigir(s, ehSalao(s));
  const mesa = mesaOk(b.mesa), total = +b.total;
  if (!(total >= 0 && total <= 20000)) throw new Erro("total inválido");
  const naMesa = (await ler(`lojas/${loja}/fidmesa/${mesa}`)) || {};
  const ks = Object.keys(naMesa).filter(k => /^[0-9a-f]{32}$/.test(k));
  const porPessoa = ks.length ? total / ks.length : 0;
  const ganho = porPessoa >= (FID.minimo || 0) ? Math.floor(porPessoa * (FID.pontosPorReal || 1)) : 0;
  const mapa = { [`lojas/${loja}/fidmesa/${mesa}`]: null }, res = [];
  for (const k of ks) {
    const c = await ler(`cartoes/${loja}/${k}`); if (!c) continue;
    const base = valendo(c), nome = primeiroNome(c.nome), final = c.final || "";
    if (ganho && c.tSelo && Date.now() < c.tSelo + JANELA) { res.push({ k, nome, final, ganho: 0, pontos: base, jaGanhou: true, proximo: c.tSelo + JANELA }); continue; }
    if (ganho) { mapa[`cartoes/${loja}/${k}/pontos`] = base + ganho; mapa[`cartoes/${loja}/${k}/visitas`] = (c.visitas || 0) + 1; mapa[`cartoes/${loja}/${k}/tSelo`] = Date.now(); mapa[`cartoes/${loja}/${k}/selos`] = null; }
    res.push({ k, nome, final, ganho, pontos: base + ganho });
  }
  await gravarVarios(mapa);
  if (ganho && ks.length) await registro(loja, s.uid, "deu pontos", `mesa ${mesa}: ${ganho} x ${ks.length}`);
  return { ok: true, ganhos: res };
}
// resgatar um prêmio (o garçom confirma): desconta os pontos e lança o item de graça na comanda
async function resgatar(loja, s, b) {
  exigir(s, ehSalao(s));
  const mesa = mesaOk(b.mesa), k = String(b.k || ""), id = String(b.id || "");
  if (!/^[0-9a-f]{32}$/.test(k) || !PREMIO[id]) throw new Erro("prêmio inválido");
  const c = await ler(`cartoes/${loja}/${k}`);
  if (!c || valendo(c) < PREMIO[id]) return { ok: false };
  const p = ITEM[id], nome = primeiroNome(c.nome);
  await gravarVarios({
    [`cartoes/${loja}/${k}/pontos`]: valendo(c) - PREMIO[id],
    [`cartoes/${loja}/${k}/resgates`]: (c.resgates || 0) + 1,
    [`cartoes/${loja}/${k}/selos`]: null,
    [`lojas/${loja}/pedidos/${novoId()}`]: { mesa, itens: [{ id: p.id, nome: `PRÊMIO: ${p.nome}`, preco: 0, qtd: 1, obs: `Clube de pontos de ${nome} (${PREMIO[id]} pontos)` }], status: "novo", criado: Date.now(), pago: false },
    [`lojas/${loja}/fidmesa/${mesa}/${k}/quer`]: null,
  });
  await registro(loja, s.uid, "resgatou prêmio", `${id} mesa ${mesa}`);
  return { ok: true };
}

// ---------- notificações (o aparelho da equipe se inscreve) ----------
async function aviso(loja, s, b) {
  const id = String(b.id || "");
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(id)) throw new Erro("aviso inválido");
  if (b.acao === "desligar") { await gravarVarios({ [`avisos/${loja}/${id}`]: null }); return { ok: true }; }
  exigir(s, !!s);
  const sub = b.sub || {};
  const papel = s.tela === "cozinha" ? "cozinha" : "garcom";
  if (typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 600 || typeof sub.keys?.p256dh !== "string" || typeof sub.keys?.auth !== "string") throw new Erro("aviso inválido");
  await gravarVarios({ [`avisos/${loja}/${id}`]: { papel, endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh.slice(0, 200), auth: sub.keys.auth.slice(0, 100) }, nome: limpo(s.nome, 30), t: Date.now() } });
  return { ok: true };
}

// ---------- uma vez, ao colocar no ar: embaralha os PINs antigos e limpa as mesas do clube antigo ----------
async function arrumar(loja, s) {
  exigir(s, s && s.papel === "dono");
  const segs = (await ler(`segredos/${loja}`)) || {}, mapa = {};
  for (const [uid, seg] of Object.entries(segs)) {
    if (seg && typeof seg.pin === "string") { mapa[`segredos/${loja}/${uid}/pinHash`] = embaralhar(seg.pin); mapa[`segredos/${loja}/${uid}/pin`] = null; }
    if (seg && seg.prova !== undefined) mapa[`segredos/${loja}/${uid}/prova`] = null;
  }
  mapa[`lojas/${loja}/fidmesa`] = null;    // presenças antigas tinham o final do celular
  mapa[`entradas/${loja}`] = null;
  await gravarVarios(mapa); await registro(loja, s.uid, "arrumou o banco");
  return { ok: true, pins: Object.keys(mapa).filter(k => k.endsWith("/pinHash")).length };
}
// uma vez, na troca do Firebase pelo Supabase: traz a equipe (nomes e cargos), os esgotados, os pedidos e as contas.
// Os PINs vêm na primeira entrada de cada pessoa (conferidos no Firebase) e os cartões quando o cliente digita o celular.
// As presenças do clube não vêm (tinham o final do celular). Só roda se a loja ainda não tiver sido trazida.
async function migrar(loja) {
  if (await ler(`privado/${loja}/sistema/migrado`)) return { ok: true, ja: true };
  const r = {}, mapa = {};
  for (const col of ["equipe", "esgotados", "pedidos", "contas"]) {
    const v = await lerAntigo(`lojas/${loja}/${col}`);
    const itens = v && typeof v === "object" ? Object.entries(v).filter(([id]) => /^[A-Za-z0-9_-]{1,60}$/.test(id)) : [];
    for (const [id, x] of itens) {
      if (col === "equipe") { if (!x || !PODE.garcom.concat("cozinha").includes(x.papel)) continue; mapa[`lojas/${loja}/equipe/${id}`] = { nome: limpo(x.nome, 24), papel: x.papel, t: x.t || Date.now() }; }
      else if (JSON.stringify(x).length <= 20000) mapa[`lojas/${loja}/${col}/${id}`] = x;
    }
    r[col] = Object.keys(mapa).filter(k => k.startsWith(`lojas/${loja}/${col}/`)).length;
  }
  mapa[`privado/${loja}/sistema/migrado`] = { t: Date.now(), ...r };
  const ks = Object.keys(mapa);
  for (let i = 0; i < ks.length; i += 300) await gravarVarios(Object.fromEntries(ks.slice(i, i + 300).map(k => [k, mapa[k]])));
  await registro(loja, "sistema", "trouxe do Firebase", JSON.stringify(r));
  return { ok: true, ...r };
}

// estoque dentro do painel: o dono ou o gerente já entrou com o PIN dele, então o estoque não pede outro
async function estoque(loja, s) {
  if (!s || s.tela !== "dono" || !PODE.dono.includes(s.papel)) throw new Erro("sem permissão", 403);
  const r = await sessaoDoEstoque(loja === "sushihouse-teste" ? "teste" : "sushihouse");
  if (!r?.token) throw new Error("estoque sem sessão");
  return { ok: true, token: r.token };
}

// loja de teste: cria a equipe de exemplo (só na versão de teste)
async function semearTeste(loja) {
  if (!PREVIA || loja !== "sushihouse-teste") throw new Erro("sem permissão", 403);
  if (await ler(`segredos/${loja}/dono`)) return { ok: true, ja: true };
  const t = Date.now(), mapa = {};
  for (const [uid, nome, papel, pin] of [["dono", "Dono (teste)", "dono", "1234"], ["g1", "Garçom (teste)", "garcom", "1111"], ["c1", "Cozinha (teste)", "cozinha", "2222"]]) {
    mapa[`segredos/${loja}/${uid}`] = { papel, t, pinHash: embaralhar(pin) };
    mapa[`lojas/${loja}/equipe/${uid}`] = { nome, papel, t };
  }
  await gravarVarios(mapa);
  return { ok: true };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  // versão de teste: GET ?medir=1 mostra quanto tempo leva cada ida ao banco (nada é lido de ninguém)
  if (req.method === "GET" && PREVIA && req.query?.medir) { try { return res.status(200).json({ ok: true, regiao: process.env.VERCEL_REGION || "", idas: await medirBanco(4) }); } catch (e) { return res.status(500).json({ ok: false }); } }
  if (req.method !== "POST") return res.status(405).json({ ok: false, v: "2026-12-29" });
  const t0 = Date.now();
  let b = req.body; if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== "object") return res.status(400).json({ ok: false, erro: "pedido inválido" });
  return PEDIDO.run({ ip: ipDe(req) }, () => atender(req, res, b, t0));
}
async function atender(req, res, b, t0) {
  try {
    if (!temCredencial() || !(process.env.SEGREDO_SALAO || PREVIA)) throw new Erro("O servidor ainda não tem a chave do banco. Fale com a Queiroz Gestão", 503);
    const loja = String(b.loja || "");
    if (!LOJAS.includes(loja)) throw new Erro("loja desconhecida", 404);
    let r;
    switch (b.f) {
      case "gravar": r = await gravar(loja, b); break;
      case "entrar": r = await entrar(loja, b); break;
      case "pessoa": r = await pessoa(loja, b); break;
      case "cartao": r = await cartao(loja, b); break;
      case "cartoes": r = await cartoesEquipe(loja, await sessao(loja, b.token), b.ks); break;
      case "pontos": r = await darPontos(loja, await sessao(loja, b.token), b); break;
      case "resgatar": r = await resgatar(loja, await sessao(loja, b.token), b); break;
      case "aviso": r = await aviso(loja, b.acao === "desligar" ? null : await sessao(loja, b.token), b); break;
      case "arrumar": r = await arrumar(loja, await sessao(loja, b.token)); break;
      case "estoque": r = await estoque(loja, await sessao(loja, b.token)); break;
      case "semear": r = await semearTeste(loja); break;
      case "migrar": r = await migrar(loja); break;
      default: throw new Erro("pedido inválido");
    }
    res.setHeader("Server-Timing", `app;dur=${Date.now() - t0}`);
    if (b.f === "entrar") console.log(`entrar ${Date.now() - t0} ms`);
    res.status(200).json(r);
  } catch (e) {
    const st = e instanceof Erro ? e.status : 500;
    if (st === 500) console.error("salao:", e);
    res.status(st).json({ ok: false, erro: st === 500 ? "Não deu agora. Tente de novo" : e.message });
  }
}
