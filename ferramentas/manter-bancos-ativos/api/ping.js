// Mantém os projetos Supabase grátis ativos: a Vercel chama isto 1x por dia (vercel.json).
// Cada projeto precisa da função manter_ativo() (ver README.md). Ela só devolve a hora atual.
import projetos from '../projetos.js';

export async function pingarTodos(projetos, fazerFetch = fetch) {
  const resultados = [];
  for (const p of projetos) {
    try {
      const r = await fazerFetch(`${p.url}/rest/v1/rpc/manter_ativo`, {
        method: 'POST',
        headers: { apikey: p.chave, 'Content-Type': 'application/json' },
        body: '{}',
      });
      resultados.push({ nome: p.nome, ok: r.ok, status: r.status });
    } catch (e) {
      resultados.push({ nome: p.nome, ok: false, erro: String(e.message || e) });
    }
  }
  return resultados;
}

export default async function handler(req, res) {
  // A Vercel manda "Authorization: Bearer <CRON_SECRET>" nas chamadas agendadas.
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    res.status(401).json({ erro: 'não autorizado' });
    return;
  }
  const resultados = await pingarTodos(projetos);
  console.log(JSON.stringify(resultados));
  res.status(resultados.every(r => r.ok) ? 200 : 500).json({ quando: new Date().toISOString(), resultados });
}
