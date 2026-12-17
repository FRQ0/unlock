export type Opcao = { nome: string; preco: number };
export type Grupo = { nome: string; min: number; max: number; opcoes: Opcao[] };

export type Produto = {
  id: string; loja_id: string; categoria_id: string | null; nome: string; descricao: string | null;
  preco: number; foto_url: string | null; video_url: string | null; modelo_url: string | null;
  destaque: boolean; ativo: boolean; esgotado: boolean; ordem: number; grupos: Grupo[];
  sugestoes: string[]; tamanho_cm: number | null;
};

export type Categoria = { id: string; loja_id: string; nome: string; ordem: number };
export type Bairro = { id: string; loja_id: string; nome: string; taxa: number; ativo: boolean };

export type Horario = { ativo: boolean; abre: string; fecha: string };
/** Prêmio do clube de pontos: nome, quantos pontos custa e quanto vale o cupom que o cliente ganha (R$). */
export type Premio = { nome: string; pontos: number; valor: number };
/** tipo 'pontos' é o clube de pontos (R$ 1 = 1 ponto). 'selos' e 'cashback' são de lojas antigas e hoje também funcionam como pontos. */
export type Fidelidade = { tipo: 'pontos' | 'selos' | 'cashback' | 'off'; meta?: number; premio?: string; cashback_pct?: number; premio_valor?: number; minimo?: number; premios?: Premio[] };

export type Loja = {
  id: string; slug: string; nome: string; cor: string; logo_url: string | null; capa_url: string | null;
  whatsapp: string | null; instagram: string | null; endereco: string | null; cidade: string | null;
  chave_pix: string | null; nome_pix: string | null; cidade_pix: string | null;
  taxa_ifood: number; meta_direto: number; google_review_url: string | null;
  horarios: Record<string, Horario>; modo_abertura: 'auto' | 'aberta' | 'fechada';
  pedido_minimo: number; tempo_entrega: string | null; aceita_entrega: boolean; aceita_retirada: boolean;
  pagamentos: { pix: boolean; dinheiro: boolean; cartao: boolean };
  fidelidade: Fidelidade; cupom_sacola: string | null; oferta_sacola: string | null;
  plano: string; assinatura_status: string; assinatura_vence: string | null; criado_em: string;
};

/** sug: entrou no carrinho por uma sugestão de acompanhamento (para medir quanto a sugestão vende). */
export type ItemCarrinho = { produto_id: string; qtd: number; escolhas: { g: string; o: string[] }[]; obs?: string; sug?: boolean };

export type ItemPedido = {
  produto_id: string; nome: string; qtd: number; preco_unit: number; total: number;
  escolhas: { g: string; o: string[] }[]; obs?: string; sug?: boolean;
};

export type StatusPedido = 'novo' | 'preparo' | 'saiu' | 'entregue' | 'cancelado';

export type Pedido = {
  id: string; loja_id: string; numero: number; token: string; cliente_id: string | null; status: StatusPedido;
  tipo: 'entrega' | 'retirada'; endereco: Endereco | null; bairro: string | null; itens: ItemPedido[];
  subtotal: number; taxa_entrega: number; desconto: number; cashback_usado: number; total: number;
  pagamento: 'pix' | 'dinheiro' | 'cartao'; troco_para: number | null; pago: boolean; origem: string | null;
  cupom_codigo: string | null; observacao: string | null; fidelidade_creditada: boolean;
  nota: number | null; comentario: string | null; avaliado_em: string | null; clicou_google: boolean;
  criado_em: string; atualizado_em: string;
};

export type Endereco = { rua: string; numero: string; complemento?: string; referencia?: string; bairro: string };

export type Cliente = {
  id: string; loja_id: string; telefone: string; nome: string; token: string; endereco: Endereco | null;
  origem: string | null; aniversario: string | null; opt_in: boolean;
  /** Saldo de pontos do clube (a coluna se chama selos desde o cartão antigo). */
  selos: number; cashback: number;
  total_gasto: number; pedidos_count: number; ultimo_pedido_em: string | null; criado_em: string;
};

export type Cupom = {
  id: string; loja_id: string; codigo: string; tipo: 'valor' | 'pct' | 'frete'; valor: number; minimo: number;
  primeiro_pedido: boolean; uso_unico: boolean; limite_usos: number | null; usos: number; validade: string | null;
  ativo: boolean; cliente_id: string | null; criado_em: string;
};
