// Banco falso para os testes (nada sai daqui): imita as funções sh_ler e sh_gravar do Supabase,
// a leitura pública da tabela sh_no e o Firebase antigo (só leitura aberta e a conferência de PIN em /entradas).
import crypto from "node:crypto";
export const SB = "https://qpeczcshneodlxqfqtso.supabase.co";
export const FB = "https://unlock-cardapio-default-rtdb.firebaseio.com";
export const CHAVE = "k".repeat(40);
export const LOJAS_DA_CHAVE = ["sushihouse-teste"];
export const estado = { arvore: {}, antigo: {}, chamadas: [] };
const pegarEm = (raiz, cam) => cam.split("/").filter(Boolean).reduce((o, k) => (o == null ? undefined : o[k]), raiz);
function pôrEm(raiz, cam, v) {
  const ks = cam.split("/").filter(Boolean); const u = ks.pop(); let o = raiz;
  for (const k of ks) { if (typeof o[k] !== "object" || !o[k]) o[k] = {}; o = o[k]; }
  if (v === null || v === undefined) delete o[u]; else o[u] = JSON.parse(JSON.stringify(v));
}
export const pegar = cam => pegarEm(estado.arvore, cam);
const SEG = /^[A-Za-z0-9_ -]{1,60}$/;
function conferir(cam) {
  const s = cam.split("/").filter(Boolean);
  if (s.length < 2 || !["lojas", "cartoes", "segredos", "avisos", "privado", "entradas"].includes(s[0]) || s.some(x => !SEG.test(x))) throw new Error("caminho inválido: " + cam);
  if (!LOJAS_DA_CHAVE.includes(s[1])) throw new Error("loja não permitida");
  if (s[0] === "lojas" && s.length < 3) throw new Error("caminho curto");
}
const resp = (v, st = 200) => new Response(v === undefined ? null : JSON.stringify(v), { status: st });
const TS = () => Date.now();
export async function fetchFalso(url, op = {}) {
  url = String(url);
  if (url.startsWith(`${SB}/rest/v1/rpc/`)) {
    const fn = url.split("/").pop(), b = JSON.parse(op.body);
    estado.chamadas.push(fn);
    if (b.p_chave !== CHAVE) return resp({ message: "chave inválida" }, 400);
    try {
      if (fn === "est_entrar_servidor") return resp(["sushihouse", "teste"].includes(b.p_loja) ? { token: "est-" + b.p_loja } : null);
      if (fn === "sh_ler") { conferir(b.p_cam); return resp(pegar(b.p_cam) ?? null); }
      if (fn === "sh_gravar") {
        const ks = Object.keys(b.p_mapa).sort(); ks.forEach(conferir);
        for (const k of ks) pôrEm(estado.arvore, k, b.p_mapa[k]);
        return resp(undefined, 204);
      }
    } catch (e) { return resp({ message: e.message }, 400); }
    return resp({ message: "função" }, 404);
  }
  if (url.startsWith(`${SB}/rest/v1/sh_no?`)) {
    const q = new URL(url).searchParams, loja = q.get("loja").slice(3), col = q.get("colecao").slice(3);
    const de = Number(q.get("offset") || 0), ate = de + Number(q.get("limit") || 1000);
    const obj = pegar(`lojas/${loja}/${col}`) || {};
    return resp(Object.keys(obj).sort().slice(de, ate).map(k => ({ caminho: `${col}/${k}`, valor: obj[k], atualizado: TS() })));
  }
  if (url.startsWith(FB)) {
    const cam = decodeURIComponent(new URL(url).pathname.replace(/\.json$/, "")), m = op.method || "GET";
    if (m === "GET") return resp(pegarEm(estado.antigo, cam) ?? null);
    if (m === "DELETE") { pôrEm(estado.antigo, cam, null); return resp(null); }
    if (m === "PUT" && cam.startsWith("/entradas/")) {
      const [, , loja] = cam.split("/"), v = JSON.parse(op.body), seg = pegarEm(estado.antigo, `segredos/${loja}/${v.uid}`);
      return seg && seg.pin === v.pin && seg.papel === v.papel ? resp(v) : resp({ error: "Permission denied" }, 401);
    }
    return resp({ error: "Permission denied" }, 401);
  }
  return null;
}
export const ligar = (extra) => { globalThis.fetch = async (url, op) => (await fetchFalso(url, op)) ?? extra?.(url, op) ?? (() => { throw new Error("fetch inesperado " + url); })(); };
export const shaAntigo = (loja, tel) => crypto.createHash("sha256").update(`${loja}:${tel}`).digest().subarray(0, 16).toString("hex");
