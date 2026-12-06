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

const escapar = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Cupom para impressora térmica (papel de 80 mm ou 58 mm).
export function htmlCupom({ fornecedor, quando, linhas, papel }) {
  const itens = linhas.filter(l => l.pedido > 0);
  const corpo = itens.length
    ? itens.map(l => `<tr><td class="q">${l.pedido} ${escapar(l.unidade)}</td><td>${escapar(l.nome)}</td></tr>`).join('')
    : '<tr><td colspan="2">Nada para pedir.</td></tr>';
  return `<div class="cupom" style="width: ${papel}mm">
  <div class="c-loja">PÃO DOCE PÃO</div>
  <div class="c-tit">PEDIDO · ${escapar(fornecedor)}</div>
  <div class="c-data">${escapar(quando)}</div>
  <table>${corpo}</table>
  <div class="c-total">${itens.length} ${itens.length === 1 ? 'item' : 'itens'}</div>
</div>`;
}

// Intervalo [desde, ate) do histórico. A semana começa na segunda-feira.
export function periodo(nome, agora = new Date()) {
  const dia = (a, m, d) => new Date(a, m, d);
  const a = agora.getFullYear(), m = agora.getMonth();
  if (nome === 'semana') {
    const voltar = (agora.getDay() + 6) % 7; // segunda = 0
    return { desde: dia(a, m, agora.getDate() - voltar), ate: agora };
  }
  if (nome === 'mes') return { desde: dia(a, m, 1), ate: agora };
  if (nome === 'mes-passado') return { desde: dia(a, m - 1, 1), ate: dia(a, m, 1) };
  return { desde: dia(a - 1, m, agora.getDate()), ate: agora }; // tudo: último ano
}

// Total pedido de cada produto num conjunto de pedidos, na ordem em que aparecem.
export function totaisPorProduto(pedidos) {
  const mapa = new Map();
  for (const p of pedidos) {
    for (const i of p.itens) {
      if (!(i.pedido > 0)) continue;
      const t = mapa.get(i.produto_id) ?? { fornecedor_id: p.fornecedor_id, produto_id: i.produto_id, nome: i.nome, unidade: i.unidade, total: 0, vezes: 0 };
      t.total += i.pedido; t.vezes += 1;
      mapa.set(i.produto_id, t);
    }
  }
  return [...mapa.values()];
}
