// Notificações do garçom e da cozinha: o celular toca e vibra mesmo no WhatsApp ou com a tela apagada.
// Cada aparelho liga ou desliga por conta própria (botão do sininho no topo da tela).
import { CONFIG, db, servidor } from "./sistema.js";

const PUBLICA = "BNREDBeqIAYJrY-atShzM_7iwc0DB90xlAyGm7iezfzAAxvjR7Cgp12uObe7qBh-uYLWI9uWJ9v8LdpOHDHXLM0";
export const TEM_AVISO = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const emApp = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ehIphone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const CH = papel => `unlock-avisos:${CONFIG.loja}:${papel}`;
export const ligado = papel => !!localStorage.getItem(CH(papel)) && TEM_AVISO && Notification.permission === "granted";
export const jaDecidiu = papel => localStorage.getItem(CH(papel)) !== null;

const chaveB = s => { const b = atob((s + "=".repeat((4 - s.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const idDe = async (endpoint, papel) => b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint))).slice(0, 22) + "-" + papel;

async function inscricao(pedir) {
  const reg = await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) || (pedir ? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveB(PUBLICA) }) : null);
}
async function gravar(sub, papel, sessao) {
  const j = sub.toJSON(), id = await idDe(j.endpoint, papel);
  // a inscrição fica num lugar do banco que só o servidor lê
  if (db.modo === "local") await db.set(`/avisos/${CONFIG.loja}/${id}`, { papel, endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth }, nome: String(sessao?.nome || "").slice(0, 30), t: Date.now() });
  else await servidor("aviso", { acao: "ligar", id, sub: { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } } });
  localStorage.setItem(CH(papel), id);
}

// liga as notificações neste aparelho (pede a permissão do navegador)
export async function ligar(papel, sessao) {
  if (!TEM_AVISO) throw new Error(ehIphone && !emApp() ? "No iPhone, instale como app primeiro (Compartilhar → Adicionar à Tela de Início) e ligue por lá." : "Este navegador não tem notificações. Use o Chrome.");
  const p = await Notification.requestPermission();
  if (p !== "granted") throw new Error(p === "denied" ? "As notificações estão bloqueadas. Libere em: cadeado ao lado do endereço → Notificações → Permitir." : "Você não permitiu as notificações.");
  await gravar(await inscricao(true), papel, sessao);
}
// desliga neste aparelho; a inscrição só é apagada se a outra função também estiver desligada
export async function desligar(papel) {
  const id = localStorage.getItem(CH(papel));
  localStorage.setItem(CH(papel), "");
  if (id) await (db.modo === "local" ? db.del(`/avisos/${CONFIG.loja}/${id}`) : servidor("aviso", { acao: "desligar", id })).catch(() => {});
  if (!TEM_AVISO) return;
  const outra = ["garcom", "cozinha"].some(x => x !== papel && localStorage.getItem(CH(x)));
  if (!outra) (await inscricao(false).catch(() => null))?.unsubscribe().catch(() => {});
}
// ao abrir a tela: confere se a inscrição continua valendo (o navegador às vezes troca)
export async function renovar(papel, sessao) {
  if (!ligado(papel)) return;
  try { const sub = await inscricao(true); if (sub) await gravar(sub, papel, sessao); } catch {}
}
