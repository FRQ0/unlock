export const brl = (v: number) =>
  (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const soDigitos = (s: string) => (s || '').replace(/\D/g, '');

/** Telefone brasileiro: guarda com DDD e sem 55. Aceita 10 ou 11 dígitos. */
export function normalizarTelefone(s: string): string | null {
  let d = soDigitos(s);
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  if (d.length === 10 || d.length === 11) return d;
  return null;
}

export function telefoneBonito(d: string) {
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

/** Link grátis do WhatsApp (wa.me): abre a conversa com o texto pronto. Não usa API paga. */
export function linkWhats(telefone: string | null | undefined, texto: string) {
  const t = encodeURIComponent(texto);
  const d = soDigitos(telefone || '');
  return d ? `https://wa.me/55${d.replace(/^55/, '')}?text=${t}` : `https://wa.me/?text=${t}`;
}

export const STATUS_NOME: Record<string, string> = {
  novo: 'Recebido', preparo: 'Em preparo', saiu: 'Saiu para entrega', entregue: 'Entregue', cancelado: 'Cancelado',
};

export const ORIGEM_NOME: Record<string, string> = {
  'sacola-ifood': 'Sacola do iFood', instagram: 'Instagram', mesa: 'Mesa', google: 'Google',
  indicacao: 'Indicação', whatsapp: 'WhatsApp', direto: 'Direto', promocao: 'Promoção',
};

export function slugify(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
}

export function dataHora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}
export function hora(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
}

export const RESERVADOS = new Set(['painel', 'admin', 'entrar', 'cadastro', 'api', 'sair', 'marca', 'planos', 'termos', 'privacidade', '_next', 'favicon.ico']);
