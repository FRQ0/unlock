export const PLANOS = {
  essencial: { nome: 'Essencial', preco: 197, itens: ['Cardápio próprio com sua marca', 'Pix direto na sua conta, sem taxa', 'Painel de pedidos ao vivo + impressão', 'Clientes (seus dados, não do iFood)', 'Cartão fidelidade digital', 'Avaliação no Google pós-pedido', 'Panfleto do desmame com QR rastreado'] },
  pro: { nome: 'Pro', preco: 347, itens: ['Tudo do Essencial', 'Promoções prontas com cupom', 'Lembrete "pedido de sempre" com 1 toque', 'Clientes sumindo + recuperação', 'Destaques animados (vídeo e 3D)', 'Relatório "o sistema se pagou?"'] },
  rede: { nome: 'Rede', preco: 597, itens: ['Tudo do Pro', 'Até 3 unidades', 'Atendentes ilimitados', 'Consultoria mensal da Queiroz', 'Domínio próprio (pedir.sualoja.com.br)'] },
} as const;
export type PlanoId = keyof typeof PLANOS;
export const IMPLANTACAO = 497;
