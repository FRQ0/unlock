// Conversa com as funções estoque_* do Supabase. `cliente` é o createClient do supabase-js.
export function criarApi(cliente) {
  const chamar = async (nome, args = {}) => {
    const { data, error } = await cliente.rpc(nome, args);
    if (error) throw new Error(error.message);
    return data;
  };
  return {
    dados: () => chamar('estoque_dados'),
    enviarContagem: (fornecedorId, itens, chave) =>
      chamar('estoque_enviar_contagem', { p_fornecedor: fornecedorId, p_itens: itens, p_chave: chave }),
    salvarPedido: (contagemId, itens, feito) =>
      chamar('estoque_salvar_pedido', { p_contagem: contagemId, p_itens: itens, p_feito: feito }),
    salvarProduto: p => chamar('estoque_salvar_produto', { p_produto: p }),
    removerProduto: id => chamar('estoque_remover_produto', { p_id: id }),
    salvarFornecedor: (id, dias) => chamar('estoque_salvar_fornecedor', { p_id: id, p_dias: dias }),
  };
}

// A contagem mais recente do fornecedor que ainda não virou pedido.
export function contagemEmAberto(contagens, fornecedorId) {
  return contagens
    .filter(c => c.fornecedor_id === fornecedorId && !c.pedido_em)
    .sort((a, b) => b.criado_em.localeCompare(a.criado_em))[0] ?? null;
}
