// Central do dono: junta o salão (hz_) e o delivery (pd_) do Sushi Höuze numa tela só.
// POST { pin } → entra (cookie assinado, 12 h) · GET → números de hoje · DELETE → sai.
// A chave service_role e o segredo do cookie ficam só aqui, em variáveis de ambiente.
import crypto from "node:crypto";

const URL_SB = process.env.SUPABASE_URL, CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY, SEGREDO = process.env.CENTRAL_SECRET;
const LOJA = "sushihouse", COOKIE = "hz_central", VALE = 12 * 3600e3;
const tentativas = new Map(); // ip -> [quando...]: no máximo 8 PINs errados por 10 min

const sb = async (caminho, init = {}) => {
  const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, { ...init, headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`banco: ${r.status} ${await r.text()}`);
  return r.json();
};
const assinar = v => crypto.createHmac("sha256", SEGREDO).update(v).digest("base64url");
const token = () => { const exp = String(Date.now() + VALE); return `${exp}.${assinar(exp)}`; };
const valido = t => {
  const [exp, sig] = String(t || "").split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(assinar(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const lerCookie = req => Object.fromEntries((req.headers.cookie || "").split(";").map(c => c.trim().split("=")).filter(([k]) => k))[COOKIE];

// meia-noite de hoje e dia 1 do mês, no horário de Brasília (UTC-3, sem horário de verão)
function marcos() {
  const sp = new Date(Date.now() - 3 * 3600e3);
  const y = sp.getUTCFullYear(), m = sp.getUTCMonth(), d = sp.getUTCDate();
  return { hoje: Date.UTC(y, m, d, 3), mes: Date.UTC(y, m, 1, 3) };
}

async function numeros() {
  const { hoje, mes } = marcos();
  const [lojaDel] = await sb(`pd_lojas?select=id,taxa_ifood&slug=eq.sushi-houze`);
  const [linhas, deliv, delivMes] = await Promise.all([
    sb(`hz_no?select=colecao,caminho,valor&loja=eq.${LOJA}&colecao=in.(contas,pedidos,chamados)`),
    lojaDel ? sb(`pd_pedidos?select=numero,status,total,tipo,bairro,pagamento,criado_em&loja_id=eq.${lojaDel.id}&criado_em=gte.${new Date(hoje).toISOString()}&order=criado_em.desc`) : [],
    lojaDel ? sb(`pd_pedidos?select=total&loja_id=eq.${lojaDel.id}&status=neq.cancelado&criado_em=gte.${new Date(mes).toISOString()}`) : [],
  ]);
  const de = col => linhas.filter(l => l.colecao === col).map(l => ({ id: l.caminho.split("/")[1], ...l.valor }));
  const contasHoje = de("contas").filter(c => c.pagoEm >= hoje);
  const pedidos = de("pedidos"), chamados = de("chamados");
  const salao = { total: contasHoje.reduce((s, c) => s + (Number(c.total) || 0), 0), contas: contasHoje.length };
  const validos = deliv.filter(p => p.status !== "cancelado");
  const delivery = { total: validos.reduce((s, p) => s + Number(p.total), 0), pedidos: validos.length };
  const abertas = {};
  pedidos.filter(p => !p.pago && p.origem !== "delivery").forEach(p => {
    const a = (abertas[p.mesa] ||= { mesa: p.mesa, total: 0, desde: p.criado });
    a.total += (p.itens || []).reduce((s, i) => s + i.preco * i.qtd, 0); a.desde = Math.min(a.desde, p.criado);
  });
  const cozinha = { novo: 0, preparando: 0, pronto: 0 };
  pedidos.filter(p => p.criado >= hoje && cozinha[p.status] != null).forEach(p => cozinha[p.status]++);
  const vendidoMes = delivMes.reduce((s, p) => s + Number(p.total), 0);
  return {
    agora: Date.now(),
    hoje: { salao, delivery, total: salao.total + delivery.total, ticketSalao: salao.contas ? salao.total / salao.contas : 0, ticketDelivery: delivery.pedidos ? delivery.total / delivery.pedidos : 0 },
    mesasAbertas: Object.values(abertas).sort((a, b) => a.desde - b.desde),
    chamadosAbertos: chamados.filter(c => c.status !== "ok").map(c => ({ mesa: c.mesa, tipo: c.tipo, criado: c.criado })),
    cozinha,
    deliveryAgora: deliv.filter(p => ["novo", "preparo", "saiu"].includes(p.status)).map(p => ({ numero: p.numero, status: p.status, total: Number(p.total), bairro: p.bairro, tipo: p.tipo, criado: p.criado_em })),
    mes: { delivery: vendidoMes, ficouNoCaixa: vendidoMes * (Number(lojaDel?.taxa_ifood) || 27) / 100, taxa: Number(lojaDel?.taxa_ifood) || 27 },
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_SB || !CHAVE || !SEGREDO) return res.status(500).json({ erro: "Central sem configuração no servidor." });
  try {
    if (req.method === "POST") {
      const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0] || "?";
      const lista = (tentativas.get(ip) || []).filter(t => Date.now() - t < 10 * 60e3);
      if (lista.length >= 8) return res.status(429).json({ erro: "Muitas tentativas. Espere 10 minutos." });
      let b = req.body; if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
      const pin = String(b?.pin || "");
      const ok = /^\d{4}$/.test(pin) && (await sb(`hz_segredo?select=uid&loja=eq.${LOJA}&papel=in.(dono,gerente)&pin=eq.${pin}`)).length > 0;
      if (!ok) { tentativas.set(ip, [...lista, Date.now()]); await new Promise(r => setTimeout(r, 400)); return res.status(401).json({ erro: "PIN errado." }); }
      res.setHeader("Set-Cookie", `${COOKIE}=${token()}; Path=/api/central; HttpOnly; Secure; SameSite=Lax; Max-Age=${VALE / 1000}`);
      return res.json({ ok: true });
    }
    if (req.method === "DELETE") { res.setHeader("Set-Cookie", `${COOKIE}=; Path=/api/central; HttpOnly; Secure; SameSite=Lax; Max-Age=0`); return res.json({ ok: true }); }
    if (!valido(lerCookie(req))) return res.status(401).json({ erro: "Entre com o PIN do dono." });
    return res.json(await numeros());
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: "Não deu para ler os números agora." });
  }
}
