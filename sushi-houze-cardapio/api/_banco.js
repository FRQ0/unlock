// Acesso do SERVIDOR ao banco do Sushi Höuze no Supabase (projeto da padaria, tabelas sh_).
// O navegador só lê as coleções do salão. Quem grava, e quem lê cartões e PINs, é este servidor,
// pelas funções sh_ler e sh_gravar, com a chave SH_CHAVE (variável da Vercel; o banco guarda só o embaralhado dela).
// O formato dos caminhos é o mesmo do Firebase de antes ("lojas/<loja>/pedidos/<id>", "cartoes/<loja>/<k>"…).
import crypto from "node:crypto";

export const SUPABASE_URL = process.env.SH_SUPABASE_URL || "https://qpeczcshneodlxqfqtso.supabase.co";
// chave pública (anon) do projeto: a mesma que está nas telas; sozinha não grava nada
const ANON = process.env.SH_SUPABASE_ANON || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwZWN6Y3NobmVvZGx4cWZxdHNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyNjIzNDEsImV4cCI6MjEwOTgzODM0MX0.XTJJy9sS2KBs4CNblW6PT4OD5r0Jx30OTSUzmadDEFY";
const chave = () => process.env.SH_CHAVE || "";
export const temCredencial = () => chave().length >= 32;

async function rpc(fn, args) {
  if (!temCredencial()) throw new Error("sem SH_CHAVE");
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_chave: chave(), ...args }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`banco: ${fn} ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}
// lê um caminho (ou null). O segundo parâmetro (ex.: "&shallow=true" do Firebase) é ignorado.
export const ler = cam => rpc("sh_ler", { p_cam: cam.replace(/^\/+/, "") });
// grava vários caminhos de uma vez, tudo ou nada (null apaga)
export async function gravarVarios(mapa) {
  if (!Object.keys(mapa).length) return;
  await rpc("sh_gravar", { p_mapa: mapa });
}
// sessão do estoque (tabelas est_*) para quem já entrou no painel do dono ou do gerente
export const sessaoDoEstoque = loja => rpc("est_entrar_servidor", { p_loja: loja });
// mede o tempo de ida e volta ao banco (só na versão de teste)
export async function medirBanco(n = 3) {
  const t = [];
  for (let i = 0; i < n; i++) { const t0 = Date.now(); await ler("privado/sushihouse-teste/medida"); t.push(Date.now() - t0); }
  return t;
}
// id no mesmo formato dos ids do Firebase (em ordem de criação)
const CH = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
export function novoId() {
  let t = Date.now(), s = "";
  for (let i = 0; i < 8; i++) { s = CH[t % 64] + s; t = Math.floor(t / 64); }
  const r = crypto.randomBytes(12);
  for (let i = 0; i < 12; i++) s += CH[r[i] % 64];
  return s;
}

// ---------- Firebase antigo (só para trazer o que ainda está lá) ----------
// O banco antigo deixava qualquer um ler as coleções do salão e um cartão pela chave dele,
// e conferia o PIN quando o aparelho gravava em /entradas. Sem chave nenhuma, só o que já era aberto.
export const FIREBASE_ANTIGO = "https://unlock-cardapio-default-rtdb.firebaseio.com";
export async function lerAntigo(cam) {
  try { const r = await fetch(`${FIREBASE_ANTIGO}/${cam}.json`); return r.ok ? r.json() : null; } catch { return null; }
}
export async function pinAntigoConfere(loja, uid, papel, pin) {
  try {
    const id = novoId(), url = `${FIREBASE_ANTIGO}/entradas/${loja}/${id}.json`;
    const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid, papel, pin }) });
    if (r.ok) fetch(url, { method: "DELETE" }).catch(() => {});
    return r.ok;
  } catch { return false; }
}
export async function apagarAntigo(cam) {
  try { await fetch(`${FIREBASE_ANTIGO}/${cam}.json`, { method: "DELETE" }); } catch {}
}
