// Acesso do SERVIDOR ao Firebase (Realtime Database) do Sushi Höuze.
// O navegador só LÊ o banco. Quem grava é este servidor, com uma credencial que fica só na Vercel:
//   FIREBASE_CONTA  = o arquivo JSON da "conta de serviço" do Firebase (Configurações do projeto → Contas de serviço → Gerar nova chave privada)
//   (ou FIREBASE_SEGREDO = o "segredo do banco de dados", em Contas de serviço → Segredos do banco de dados)
// Com a credencial, o servidor passa por cima das regras do banco; sem ela, nada é gravado.
import crypto from "node:crypto";

export const BANCO = process.env.FIREBASE_URL || "https://unlock-cardapio-default-rtdb.firebaseio.com";

let conta = null;
try { if (process.env.FIREBASE_CONTA) conta = JSON.parse(process.env.FIREBASE_CONTA); } catch { conta = null; }
const segredoBanco = process.env.FIREBASE_SEGREDO || "";
export const temCredencial = () => !!(conta?.private_key && conta?.client_email) || !!segredoBanco;

let token = null, validade = 0;
const b64url = b => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
async function acesso() {
  if (segredoBanco && !conta) return `auth=${encodeURIComponent(segredoBanco)}`;
  if (!conta) throw new Error("sem credencial do Firebase");
  if (token && Date.now() < validade - 60e3) return `access_token=${encodeURIComponent(token)}`;
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const corpo = b64url(JSON.stringify({
    iss: conta.client_email, aud: "https://oauth2.googleapis.com/token", iat: agora, exp: agora + 3600,
    scope: "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email",
  }));
  const ass = b64url(crypto.sign("RSA-SHA256", Buffer.from(`${cab}.${corpo}`), conta.private_key));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${cab}.${corpo}.${ass}` }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error("Firebase recusou a credencial");
  token = j.access_token; validade = Date.now() + (j.expires_in || 3600) * 1000;
  return `access_token=${encodeURIComponent(token)}`;
}

const url = async (cam, extra = "") => `${BANCO}/${cam.replace(/^\/+/, "")}.json?${await acesso()}${extra}`;

// lê um caminho (ou null)
export async function ler(cam, extra = "") {
  const r = await fetch(await url(cam, extra));
  if (!r.ok) throw new Error(`banco: leitura ${r.status}`);
  return r.json();
}
// grava vários caminhos de uma vez, tudo ou nada ({ "lojas/x/pedidos/abc": {...}, "lojas/x/pedidos/def/pago": true, "...": null })
export async function gravarVarios(mapa) {
  if (!Object.keys(mapa).length) return;
  const r = await fetch(await url(""), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mapa) });
  if (!r.ok) throw new Error(`banco: gravação ${r.status} ${(await r.text()).slice(0, 200)}`);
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
