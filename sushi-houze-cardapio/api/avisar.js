// Notificação no celular do garçom e da cozinha, mesmo com o app fechado ou o celular no WhatsApp.
// O aparelho que cria o chamado ou o pedido chama esta função. Ela confere no banco que o chamado
// ou pedido existe e é de agora, monta a mensagem e manda para os aparelhos que ligaram as notificações.
// (as inscrições dos aparelhos ficam num lugar do banco que só o servidor lê)
import webpush from "web-push";
import { ler, gravarVarios, temCredencial } from "./_firebase.js";

const PREVIA = process.env.VERCEL_ENV === "preview" || process.env.VERCEL_ENV === "development";
const LOJAS = PREVIA ? ["sushihouse-teste"] : ["sushihouse"];
const PUBLICA = "BNREDBeqIAYJrY-atShzM_7iwc0DB90xlAyGm7iezfzAAxvjR7Cgp12uObe7qBh-uYLWI9uWJ9v8LdpOHDHXLM0";
const VALE_MS = 3 * 60e3;          // só avisa de coisa criada nos últimos 3 minutos
const jaAvisados = new Map();      // evita mandar o mesmo aviso duas vezes (enquanto a função está quente)
const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;

function mensagem(tipo, v) {
  const mesa = `Mesa ${v.mesa}`;
  if (tipo === "chamados") {
    if (v.tipo === "conta") return { papel: "garcom", titulo: `${mesa} pediu a conta`, corpo: v.pagamento ? `Pagamento: ${v.pagamento}${v.pessoas > 1 ? ` · ${v.pessoas} pessoas` : ""}` : "Toque para ver", som: "chamado" };
    return { papel: "garcom", titulo: `${mesa} chamou o garçom`, corpo: v.motivo || "Toque para ver", som: "chamado" };
  }
  if (tipo === "solicitacoes") {
    const n = (v.itens || []).reduce((s, i) => s + (i.qtd || 1), 0);
    return { papel: "garcom", titulo: `${mesa} mandou um pedido`, corpo: `${plural(n, "item", "itens")} esperando você aprovar`, som: "chamado" };
  }
  if (tipo === "pronto") return { papel: "garcom", titulo: `Pedido pronto · ${mesa}`, corpo: "Pode buscar na cozinha", som: "pronto" };
  const itens = (v.itens || []).map(i => `${i.qtd || 1}× ${i.nome}`).join(", ");
  return { papel: "cozinha", titulo: `Pedido novo · ${mesa}`, corpo: itens.slice(0, 140) || "Toque para ver", som: "pedido" };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  if (!temCredencial()) return res.status(503).json({ ok: false });
  let b = req.body; if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  const { loja, tipo, id } = b || {};
  if (!LOJAS.includes(loja) || !["chamados", "solicitacoes", "pedidos", "pronto"].includes(tipo) || !/^[A-Za-z0-9_-]{4,40}$/.test(id || "")) return res.status(400).json({ ok: false });
  const chave = `${loja}/${tipo}/${id}`;
  if (jaAvisados.has(chave)) return res.json({ ok: true, repetido: true });
  try {
    const v = await ler(`lojas/${loja}/${tipo === "pronto" ? "pedidos" : tipo}/${id}`);
    const quando = tipo === "pronto" ? v?.tPronto : v?.criado;
    if (!v || !quando || Math.abs(Date.now() - quando) > VALE_MS || (tipo === "pronto" && v.status !== "pronto") || (tipo === "pedidos" && v.status !== "novo") || (tipo !== "pedidos" && tipo !== "pronto" && v.status !== "aberto"))
      return res.json({ ok: false, motivo: "nada novo" });
    jaAvisados.set(chave, Date.now());
    for (const [k, t] of jaAvisados) if (Date.now() - t > VALE_MS) jaAvisados.delete(k);

    const m = mensagem(tipo, v);
    const aparelhos = Object.entries(await ler(`avisos/${loja}`) || {}).filter(([, a]) => a?.papel === m.papel && a.endpoint && a.keys);
    webpush.setVapidDetails("https://unlock-cardapio.vercel.app", PUBLICA, process.env.VAPID_PRIVATE);
    const pagina = m.papel === "cozinha" ? "cozinha.html" : "garcom.html";
    const carga = JSON.stringify({ titulo: m.titulo, corpo: m.corpo, tag: chave, url: pagina, som: m.som });
    let enviados = 0;
    await Promise.all(aparelhos.map(async ([aid, a]) => {
      try { await webpush.sendNotification({ endpoint: a.endpoint, keys: a.keys }, carga, { TTL: 300, urgency: "high" }); enviados++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await gravarVarios({ [`avisos/${loja}/${aid}`]: null }).catch(() => {}); }
    }));
    res.json({ ok: true, enviados });
  } catch (e) { console.error("avisar:", e); res.status(500).json({ ok: false }); }
}
