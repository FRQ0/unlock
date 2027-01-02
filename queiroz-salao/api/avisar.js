// Notificação no celular do garçom e da cozinha, mesmo com o app fechado ou o celular no WhatsApp.
// O aparelho que cria o chamado ou o pedido chama esta função. Ela confere no banco que o chamado
// ou pedido existe e é de agora, monta a mensagem e manda para os aparelhos que ligaram as notificações.
import webpush from "web-push";

// Banco: Supabase (tabelas do plano: qm_, qc_ ou qp_, pela variável QS_PLANO; uma marca por casa). A chave service_role fica só aqui no servidor (variável de ambiente).
const URL_SB = process.env.SUPABASE_URL, CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;
// qualquer casa do programa (o aviso só sai se o pedido ou chamado existir de verdade no banco)
const P = { basico: "qm", mesa: "qm", completo: "qc", premium: "qp" }[process.env.QS_PLANO];
const LOJA_OK = l => /^[a-z0-9-]{3,40}$/.test(l || "");
const PUBLICA = "BNXvdPu6XI37ZAkDSXEVXHhprskmzNeydDzMyKbNrhqWyWf0_DPc57R-qCGRVIYWtL2IEdyPNBTGDa1VXPCiJeY";
const VALE_MS = 3 * 60e3;          // só avisa de coisa criada nos últimos 3 minutos
const jaAvisados = new Map();      // evita mandar o mesmo aviso duas vezes (enquanto a função está quente)

const sb = (caminho, init = {}) => fetch(`${URL_SB}/rest/v1/${caminho}`, { ...init, headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, ...(init.headers || {}) } });
// lê uma linha do salão: coleção + id (ex.: pedidos/abc)
const ler = async (loja, col, id) => {
  const r = await sb(`${P}_no?select=valor&loja=eq.${encodeURIComponent(loja)}&caminho=eq.${encodeURIComponent(`${col}/${id}`)}`);
  return r.ok ? (await r.json())[0]?.valor ?? null : null;
};
const aparelhosDa = async loja => {
  const r = await sb(`${P}_aviso?select=id,valor&loja=eq.${encodeURIComponent(loja)}`);
  return r.ok ? (await r.json()).map(a => [a.id, a.valor]) : [];
};
const apagarAparelho = (loja, id) => sb(`${P}_aviso?loja=eq.${encodeURIComponent(loja)}&id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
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
  // pedido novo para a cozinha
  const itens = (v.itens || []).map(i => `${i.qtd || 1}× ${i.nome}`).join(", ");
  return { papel: "cozinha", titulo: `Pedido novo · ${mesa}`, corpo: itens.slice(0, 140) || "Toque para ver", som: "pedido" };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  // sem as chaves do servidor configuradas na Vercel, não avisa (e não cai em tabela de outro plano)
  if (!P || !URL_SB || !CHAVE || !process.env.VAPID_PRIVATE) return res.status(503).json({ ok: false, motivo: "avisos não configurados" });
  let b = req.body; if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  const { loja, tipo, id } = b || {};
  if (!LOJA_OK(loja) || !["chamados", "solicitacoes", "pedidos", "pronto"].includes(tipo) || !/^[A-Za-z0-9_-]{4,40}$/.test(id || "")) return res.status(400).json({ ok: false });
  const chave = `${loja}/${tipo}/${id}`;
  if (jaAvisados.has(chave)) return res.json({ ok: true, repetido: true });

  const v = await ler(loja, tipo === "pronto" ? "pedidos" : tipo, id);
  const quando = tipo === "pronto" ? v?.tPronto : v?.criado;
  if (!v || !quando || Math.abs(Date.now() - quando) > VALE_MS || (tipo === "pronto" && v.status !== "pronto") || (tipo === "pedidos" && v.status !== "novo") || (tipo !== "pedidos" && tipo !== "pronto" && v.status !== "aberto"))
    return res.json({ ok: false, motivo: "nada novo" });
  jaAvisados.set(chave, Date.now());
  for (const [k, t] of jaAvisados) if (Date.now() - t > VALE_MS) jaAvisados.delete(k);

  const m = mensagem(tipo, v);
  const aparelhos = (await aparelhosDa(loja)).filter(([, a]) => a?.papel === m.papel && a.endpoint && a.keys);
  webpush.setVapidDetails("https://queiroz-salao.vercel.app", PUBLICA, process.env.VAPID_PRIVATE);
  const pagina = `/${loja}/${m.papel === "cozinha" ? "cozinha" : "garcom"}.html`;
  const carga = JSON.stringify({ titulo: m.titulo, corpo: m.corpo, tag: chave, url: pagina, som: m.som });
  let enviados = 0;
  await Promise.all(aparelhos.map(async ([aid, a]) => {
    try { await webpush.sendNotification({ endpoint: a.endpoint, keys: a.keys }, carga, { TTL: 300, urgency: "high" }); enviados++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await apagarAparelho(loja, aid).catch(() => {}); }
  }));
  res.json({ ok: true, enviados });
}
