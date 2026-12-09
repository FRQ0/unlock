import type { Cupom, Grupo, ItemCarrinho, ItemPedido, Produto } from './tipos';

export class ErroPedido extends Error {}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Confere as escolhas de um item contra os grupos do produto e devolve o preço unitário. */
export function precoItem(p: Produto, escolhas: ItemCarrinho['escolhas']): number {
  let total = Number(p.preco);
  const grupos: Grupo[] = Array.isArray(p.grupos) ? p.grupos : [];
  for (const g of grupos) {
    const esc = escolhas.find((e) => e.g === g.nome);
    const nomes = esc ? Array.from(new Set(esc.o)) : [];
    if (nomes.length < (g.min || 0)) throw new ErroPedido(`Escolha ${g.min > 1 ? `pelo menos ${g.min} opções` : 'uma opção'} em "${g.nome}" (${p.nome}).`);
    if (g.max && nomes.length > g.max) throw new ErroPedido(`Máximo de ${g.max} em "${g.nome}" (${p.nome}).`);
    for (const n of nomes) {
      const op = g.opcoes.find((o) => o.nome === n);
      if (!op) throw new ErroPedido(`O cardápio mudou: "${n}" não existe mais em ${p.nome}. Revise o carrinho.`);
      total += Number(op.preco) || 0;
    }
  }
  for (const e of escolhas) {
    if (!grupos.some((g) => g.nome === e.g)) throw new ErroPedido(`O cardápio mudou em ${p.nome}. Revise o carrinho.`);
  }
  return r2(total);
}

/** Monta os itens do pedido só com dados do servidor (nunca confia no preço do navegador). */
export function montarItens(carrinho: ItemCarrinho[], produtos: Produto[]): { itens: ItemPedido[]; subtotal: number } {
  if (!Array.isArray(carrinho) || carrinho.length === 0) throw new ErroPedido('Seu carrinho está vazio.');
  if (carrinho.length > 60) throw new ErroPedido('Carrinho grande demais.');
  const mapa = new Map(produtos.map((p) => [p.id, p]));
  const itens: ItemPedido[] = carrinho.map((c) => {
    const p = mapa.get(c.produto_id);
    if (!p || !p.ativo) throw new ErroPedido('Um item do carrinho não está mais no cardápio. Revise o carrinho.');
    if (p.esgotado) throw new ErroPedido(`${p.nome} esgotou. Tire do carrinho para continuar.`);
    const qtd = Math.floor(Number(c.qtd));
    if (!(qtd >= 1 && qtd <= 50)) throw new ErroPedido('Quantidade inválida.');
    const unit = precoItem(p, c.escolhas || []);
    return {
      produto_id: p.id, nome: p.nome, qtd, preco_unit: unit, total: r2(unit * qtd),
      escolhas: (c.escolhas || []).filter((e) => e.o.length), obs: (c.obs || '').slice(0, 200) || undefined,
      ...(c.sug ? { sug: true } : {}),
    };
  });
  return { itens, subtotal: r2(itens.reduce((s, i) => s + i.total, 0)) };
}

/** Desconto do cupom (o servidor já conferiu validade, uso e dono antes de chamar). */
export function descontoCupom(c: Pick<Cupom, 'tipo' | 'valor' | 'minimo'>, subtotal: number, taxaEntrega: number): number {
  if (subtotal < Number(c.minimo || 0)) throw new ErroPedido(`Esse cupom vale para pedidos a partir de R$ ${Number(c.minimo).toFixed(2).replace('.', ',')}.`);
  if (c.tipo === 'frete') return r2(taxaEntrega);
  if (c.tipo === 'pct') return r2(Math.min(subtotal, (subtotal * Number(c.valor)) / 100));
  return r2(Math.min(subtotal, Number(c.valor)));
}

export function totais(o: { subtotal: number; taxa: number; desconto: number; cashbackDisponivel: number; usarCashback: boolean }) {
  const base = r2(Math.max(0, o.subtotal + o.taxa - o.desconto));
  const cashback = o.usarCashback ? r2(Math.min(base, Math.max(0, o.cashbackDisponivel))) : 0;
  return { cashback, total: r2(base - cashback) };
}

/** Quanto a loja deixou de pagar ao iFood nos pedidos diretos. */
export const economiaIfood = (faturamentoDireto: number, taxaPct: number) => r2((faturamentoDireto * taxaPct) / 100);
