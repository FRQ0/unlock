// Regras do estoque, sem tela e sem banco: fáceis de testar.

// Ideal do produto: o definido pelo dono; senão, a média de (contado + pedido)
// das últimas 4 contagens com pedido. `historico` vem do mais novo para o mais velho.
export function idealDoProduto(produto, historico) {
  if (produto.ideal != null) return produto.ideal;
  const usados = historico.filter(h => h.pedido != null).slice(0, 4);
  if (!usados.length) return null;
  const soma = usados.reduce((t, h) => t + (h.contado ?? 0) + h.pedido, 0);
  return Math.round(soma / usados.length);
}

export function sugestao(contado, ideal) {
  if (contado == null || ideal == null) return null;
  return Math.max(0, ideal - contado);
}

// diaSemana no formato de Date.getDay(): 0 = domingo, 1 = segunda ...
export function fornecedoresDoDia(fornecedores, diaSemana) {
  const ordenar = lista => [...lista].sort((a, b) => a.ordem - b.ordem);
  return {
    doDia: ordenar(fornecedores.filter(f => f.dias.includes(diaSemana))),
    quandoPrecisar: ordenar(fornecedores.filter(f => !f.dias.length)),
  };
}

// Campo vazio = não contado (fica de fora). Só inteiros >= 0 entram.
export function itensDaContagem(valores) {
  return Object.entries(valores)
    .filter(([, v]) => /^\d+$/.test(String(v).trim()))
    .map(([id, v]) => ({ produto_id: Number(id), contado: Number(v) }));
}

export function textoPedido(nomeFornecedor, linhas) {
  const itens = linhas.filter(l => l.pedido > 0).map(l => `${l.pedido} ${l.unidade}: ${l.nome}`);
  return [`Pedido Pão Doce Pão: ${nomeFornecedor}`, ...itens].join('\n');
}

export function novaChave() {
  return crypto.randomUUID();
}

// Contagens que ainda não chegaram ao banco (sem internet). Guardadas no aparelho.
export function criarFila(storage, nome = 'estoque-fila') {
  const ler = () => JSON.parse(storage.getItem(nome) || '[]');
  const gravar = lista => storage.setItem(nome, JSON.stringify(lista));
  return {
    adicionar(item) { gravar([...ler().filter(i => i.chave !== item.chave), item]); },
    pendentes: ler,
    remover(chave) { gravar(ler().filter(i => i.chave !== chave)); },
    async enviarTodos(enviar) {
      for (const item of ler()) {
        try { await enviar(item); this.remover(item.chave); } catch { /* fica para a próxima */ }
      }
    },
  };
}
