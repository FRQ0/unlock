// Conexão com o Supabase (tabela escala_espacos + funções em supabase/escala.sql).
// Sem as variáveis, o sistema funciona só neste aparelho (localStorage).
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || '';
export const cloudOn = Boolean(URL_ && KEY);
export const ESPACO_FIXO = process.env.NEXT_PUBLIC_ESPACO_ID || '';

async function rpc<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`);
  return r.json() as Promise<T>;
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export async function criarEspaco(nome: string, dados: unknown, id?: string) {
  const rows = await rpc<{ id: string; versao: number }[]>('escala_criar', { p_nome: nome, p_dados: dados, p_id: id ?? null });
  return rows[0];
}
export async function lerEspaco(id: string) {
  if (!isUuid(id)) return null;
  const rows = await rpc<{ dados: unknown; versao: number }[]>('escala_ler', { p_id: id });
  return rows[0] ?? null;
}
export async function versaoEspaco(id: string) {
  return rpc<number | null>('escala_versao', { p_id: id });
}
export async function salvarEspaco(id: string, dados: unknown) {
  return rpc<number | null>('escala_salvar', { p_id: id, p_dados: dados });
}
