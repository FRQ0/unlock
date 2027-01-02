// Fotos e vídeos dos pratos que o dono sobe pelo painel (Cardápio → Foto e vídeo).
// Ficam no Supabase Storage (balde do plano, "qs-vitrine" trocado na montagem) e a lista em vitrine/pratos: { idDoPrato: { foto, video } }.
// O vídeo só é baixado quando a pessoa abre o prato (nada toca na lista).
import { CONFIG, MENU, db, aoTrocarCardapio } from "./sistema.js";

export const BALDE = "qs-vitrine";
export let MIDIA = {};

// põe as fotos e vídeos do dono por cima do cardápio (sem foto do dono, volta a foto original)
function aplicar(m) {
  MIDIA = m || {};
  for (const p of MENU) {
    const x = MIDIA[p.id] || {};
    p.foto = x.foto || p.fotoBase || undefined;
    p.video = x.video || p.videoBase || undefined;
  }
}
aoTrocarCardapio.add(() => aplicar(MIDIA));
export function ouvirMidia(aoMudar) {
  return db.on("vitrine/pratos", v => { aplicar(v); aoMudar?.(MIDIA); });
}

// ---------- só o painel do dono usa daqui pra baixo ----------
let pinGuardado = null, chave = null;
export const temBancoOnline = () => !!db.sb;

// confere o PIN do dono e pega a chave da pasta de envio (o PIN fica só na memória desta aba)
export async function liberar(pin) {
  if (!db.sb) throw new Error("Sem banco online");
  const { error } = await db.sb.rpc("qs_vitrine_pedir", { p_loja: CONFIG.loja, p_pin: String(pin), p_tipo: "testar" });
  if (error) throw new Error(/PIN/.test(error.message) ? "PIN do dono errado" : error.message);
  pinGuardado = String(pin); chave = true;
  return true;
}
export const liberado = () => !!chave;
export const pinDono = () => pinGuardado; // as promoções gravam com o mesmo PIN já confirmado

const ext = f => (f.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "") || (f.type.startsWith("video") ? "mp4" : "jpg");

// envia um arquivo e devolve o link público
export async function subir(arquivo, aoProgredir) {
  if (!chave) throw new Error("Confirme o PIN primeiro");
  if (arquivo.size > 50 * 1024 * 1024) throw new Error("Arquivo maior que 50 MB. Diminua o vídeo e tente de novo");
  // o servidor dá o nome do arquivo e uma licença de 10 minutos para subir só ele (ninguém de fora sobe nada)
  const { data: nome, error } = await db.sb.rpc("qs_vitrine_pedir", { p_loja: CONFIG.loja, p_pin: pinGuardado, p_tipo: "subir", p_ext: ext(arquivo) });
  if (error || !nome) throw new Error(error?.message || "Não deu para enviar agora");
  aoProgredir?.(0);
  const caminho = nome.split("/").map(encodeURIComponent).join("/");
  const r = await fetch(`${db.sb.url}/storage/v1/object/${BALDE}/${caminho}`, {
    method: "POST", body: arquivo,
    headers: { ...db.sb.H, "Content-Type": arquivo.type || "application/octet-stream", "cache-control": "max-age=31536000", "x-upsert": "false" },
  }).catch(() => null);
  if (!r || !r.ok) { const t = r ? await r.text().catch(() => "") : ""; throw new Error(/maximum|size|large/i.test(t) ? "Arquivo grande demais" : "Não deu para enviar. Confira a internet e tente de novo"); }
  aoProgredir?.(1);
  return `${db.sb.url}/storage/v1/object/public/${BALDE}/${caminho}`;
}

// apaga um arquivo que o dono tirou (só os da pasta desta loja)
export async function apagarArquivo(url) {
  if (!chave || !url) return;
  const i = url.indexOf(`/${BALDE}/`); if (i < 0) return;
  const nome = decodeURIComponent(url.slice(i + BALDE.length + 2));
  if (!nome.startsWith(`${CONFIG.loja}/`)) return;
  // licença de 10 minutos para apagar só este arquivo
  const { error } = await db.sb.rpc("qs_vitrine_pedir", { p_loja: CONFIG.loja, p_pin: pinGuardado, p_tipo: "apagar", p_nome: nome });
  if (error) return;
  await fetch(`${db.sb.url}/storage/v1/object/${BALDE}`, { method: "DELETE", headers: { ...db.sb.H, "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: [nome] }) }).catch(() => {});
}

// grava a foto e/ou o vídeo de um prato (null tira)
export async function gravarPrato(id, campos) {
  if (!pinGuardado) throw new Error("Confirme o PIN primeiro");
  const novo = { ...MIDIA };
  const x = { ...(novo[id] || {}), ...campos };
  Object.keys(x).forEach(k => x[k] == null && delete x[k]);
  if (Object.keys(x).length) novo[id] = x; else delete novo[id];
  const { error } = await db.sb.rpc("qs_midia_gravar", { p_loja: CONFIG.loja, p_pin: pinGuardado, p_chave: "pratos", p_valor: novo });
  if (error) throw new Error(error.message);
  aplicar(novo);
}
