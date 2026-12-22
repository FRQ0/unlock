// Emissão de NFC-e (servidor). AINDA NÃO LIGADA: responde 503 até existirem
// EMISSORA_TOKEN (token da emissora) e o credenciamento do Sabor do Espeto na SEF-MG.
// Quando ligar: montar aqui o JSON da emissora (itens com NCM/CFOP/CST definidos pelo contador,
// formas de pagamento, CSC) e devolver { status: "autorizada", chave }.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ erro: "use POST" });
  if (!process.env.EMISSORA_TOKEN) return res.status(503).json({ status: "desligada", erro: "Nota fiscal ainda não configurada" });
  return res.status(501).json({ status: "pendente", erro: "Integração com a emissora ainda não feita" });
}
