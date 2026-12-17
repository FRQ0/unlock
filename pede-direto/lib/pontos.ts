import type { Fidelidade, Premio } from './tipos';

/** Clube de pontos do pedido direto: cada R$ 1 vira 1 ponto; com pontos, o cliente troca por um dos prêmios. */
export const MAX_PREMIOS = 6;

/** O clube está ligado? (lojas antigas com selos ou cashback passam a usar pontos) */
export const pontosLigado = (f: Fidelidade | null | undefined) => !!f && f.tipo !== 'off';

/** Pontos de um pedido: R$ 1 = 1 ponto, sem a taxa de entrega e sem o desconto. */
export function pontosDoPedido(subtotal: number, desconto = 0): number {
  return Math.max(0, Math.floor((Number(subtotal) || 0) - (Number(desconto) || 0)));
}

type ProdutoBase = { nome: string; preco: number | string; ativo?: boolean; esgotado?: boolean };

/** Sem prêmios cadastrados, a loja sugere sozinha até 6 itens do cardápio (do mais barato ao mais caro). Cada R$ 1 do item custa 10 pontos. */
export function premiosPadrao(produtos: ProdutoBase[]): Premio[] {
  const vistos = new Set<string>();
  const cand = produtos
    .filter((p) => p.ativo !== false && !p.esgotado && Number(p.preco) >= 10)
    .sort((a, b) => Number(a.preco) - Number(b.preco))
    .filter((p) => { const k = p.nome.trim().toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; });
  let escolhidos = cand;
  if (cand.length > MAX_PREMIOS) {
    const idx = new Set(Array.from({ length: MAX_PREMIOS }, (_, i) => Math.round((i * (cand.length - 1)) / (MAX_PREMIOS - 1))));
    escolhidos = [...idx].map((i) => cand[i]);
  }
  return escolhidos.map((p) => ({ nome: p.nome.trim().slice(0, 60), pontos: Math.ceil(Number(p.preco)) * 10, valor: Math.round(Number(p.preco) * 100) / 100 }));
}

/** Limpa a lista de prêmios: nome, pontos e valor válidos, no máximo 6, do mais barato ao mais caro. */
export function limparPremios(lista: Partial<Premio>[]): Premio[] {
  return lista
    .map((p) => ({ nome: String(p.nome ?? '').trim().slice(0, 60), pontos: Math.floor(Number(p.pontos) || 0), valor: Math.round((Number(p.valor) || 0) * 100) / 100 }))
    .filter((p) => p.nome.length >= 2 && p.pontos >= 10 && p.pontos <= 100000 && p.valor >= 0 && p.valor <= 10000)
    .slice(0, MAX_PREMIOS)
    .sort((a, b) => a.pontos - b.pontos);
}

/** Prêmios que valem para a loja: os que o dono cadastrou ou, sem cadastro, os sugeridos do cardápio. */
export function premiosDaLoja(f: Fidelidade | null | undefined, produtos: ProdutoBase[]): Premio[] {
  if (!pontosLigado(f)) return [];
  const salvos = limparPremios(f?.premios || []);
  return salvos.length ? salvos : premiosPadrao(produtos);
}

/** O prêmio mais barato que o cliente ainda não alcança (para mostrar quanto falta). */
export function proximoPremio(saldo: number, premios: Premio[]): Premio | null {
  return premios.filter((p) => p.pontos > saldo).sort((a, b) => a.pontos - b.pontos)[0] || null;
}

/** Formata "1.250 pontos". */
export const pts = (n: number) => `${Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('pt-BR')} ${Math.floor(Number(n) || 0) === 1 ? 'ponto' : 'pontos'}`;
