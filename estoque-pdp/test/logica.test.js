import test from 'node:test';
import assert from 'node:assert/strict';
import { idealDoProduto, sugestao, fornecedoresDoDia, itensDaContagem, textoPedido, novaChave, criarFila } from '../js/logica.js';

test('ideal definido vence o histórico', () => assert.equal(idealDoProduto({ ideal: 12 }, [{ contado: 1, pedido: 30 }]), 12));
test('ideal aprendido = média das últimas 4 com pedido', () =>
  assert.equal(idealDoProduto({ ideal: null }, [
    { contado: 2, pedido: 8 }, { contado: 4, pedido: null }, { contado: 1, pedido: 9 },
    { contado: 3, pedido: 9 }, { contado: 0, pedido: 11 }, { contado: 50, pedido: 50 }]), 11));
test('pedido de produto não contado entra como só o pedido', () =>
  assert.equal(idealDoProduto({ ideal: null }, [{ contado: null, pedido: 6 }]), 6));
test('sem histórico, sem ideal', () => assert.equal(idealDoProduto({ ideal: null }, []), null));
test('sugestão nunca negativa', () => assert.equal(sugestao(15, 12), 0));
test('sugestão normal', () => assert.equal(sugestao(4, 12), 8));
test('não contado não tem sugestão', () => assert.equal(sugestao(null, 12), null));
test('sem ideal não tem sugestão', () => assert.equal(sugestao(3, null), null));

test('segunda traz os fornecedores de segunda; os sem dia vão para quandoPrecisar', () => {
  const fs = [
    { id: 1, nome: 'Coca', dias: [1], ordem: 1 }, { id: 2, nome: 'Cotuba', dias: [1], ordem: 0 },
    { id: 3, nome: 'Líder', dias: [5], ordem: 2 }, { id: 4, nome: 'Nestlé', dias: [], ordem: 3 }];
  const r = fornecedoresDoDia(fs, 1);
  assert.deepEqual(r.doDia.map(f => f.nome), ['Cotuba', 'Coca']);
  assert.deepEqual(r.quandoPrecisar.map(f => f.nome), ['Nestlé']);
  assert.deepEqual(fornecedoresDoDia(fs, 2).doDia, []);
});

test('em branco não entra na contagem, zero entra', () =>
  assert.deepEqual(itensDaContagem({ 1: '', 2: '0', 3: '5', 4: 'abc', 5: '-2' }),
    [{ produto_id: 2, contado: 0 }, { produto_id: 3, contado: 5 }]));

test('texto do pedido ignora zeros e mostra a unidade', () =>
  assert.equal(textoPedido('Coca-Cola', [
    { nome: 'Coca 2 L', unidade: 'un', pedido: 8 }, { nome: 'Fanta lata', unidade: 'cx', pedido: 2 },
    { nome: 'Sprite', unidade: 'un', pedido: 0 }, { nome: 'Kapo', unidade: 'un', pedido: null }]),
    'Pedido Pão Doce Pão: Coca-Cola\n8 un: Coca 2 L\n2 cx: Fanta lata'));

test('novaChave gera chaves diferentes', () => assert.notEqual(novaChave(), novaChave()));

function memoria() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}

test('fila: falha mantém o item, sucesso remove, reenvio com a mesma chave', async () => {
  const fila = criarFila(memoria());
  fila.adicionar({ chave: 'k1', fornecedor_id: 2, itens: [{ produto_id: 1, contado: 3 }] });
  const recebidas = [];
  let falhar = true;
  const enviar = async item => { recebidas.push(item.chave); if (falhar) throw new Error('offline'); };
  await fila.enviarTodos(enviar);
  assert.equal(fila.pendentes().length, 1);
  falhar = false;
  await fila.enviarTodos(enviar);
  assert.equal(fila.pendentes().length, 0);
  assert.deepEqual(recebidas, ['k1', 'k1']);
});

test('fila sobrevive a recarregar a página (mesmo storage)', () => {
  const s = memoria();
  criarFila(s).adicionar({ chave: 'k2', fornecedor_id: 1, itens: [] });
  assert.equal(criarFila(s).pendentes()[0].chave, 'k2');
});

import { htmlCupom } from '../js/logica.js';

test('cupom: só itens com pedido, largura do papel e nome escapado', () => {
  const h = htmlCupom({
    fornecedor: 'Coca-Cola', quando: '07/12/2026 10:00', papel: 58,
    linhas: [{ nome: 'Coca 2 L', unidade: 'un', pedido: 8 }, { nome: 'Fanta <lata>', unidade: 'cx', pedido: 2 }, { nome: 'Sprite', unidade: 'un', pedido: 0 }],
  });
  assert.match(h, /width:\s*58mm/);
  assert.match(h, /Coca-Cola/);
  assert.match(h, /Coca 2 L/);
  assert.match(h, /Fanta &lt;lata&gt;/);
  assert.doesNotMatch(h, /Sprite/);
  assert.match(h, /2 itens/);
});

test('cupom sem nenhum item avisa', () =>
  assert.match(htmlCupom({ fornecedor: 'X', quando: '', papel: 80, linhas: [] }), /Nada para pedir/));

import { periodo, totaisPorProduto } from '../js/logica.js';

test('periodo: esta semana vai de segunda 00:00 até agora', () => {
  const agora = new Date(2026, 11, 9, 15, 0); // quarta 09/12
  const p = periodo('semana', agora);
  assert.equal(p.desde.getDay(), 1);
  assert.equal(p.desde.getDate(), 7);
  assert.equal(p.desde.getHours(), 0);
  assert.equal(p.ate, agora);
});
test('periodo: domingo pertence à semana que começou na segunda anterior', () =>
  assert.equal(periodo('semana', new Date(2026, 11, 13, 10)).desde.getDate(), 7));
test('periodo: este mês começa no dia 1', () => {
  const p = periodo('mes', new Date(2026, 11, 9));
  assert.equal(p.desde.getDate(), 1); assert.equal(p.desde.getMonth(), 11);
});
test('periodo: mês passado vai do dia 1 ao último dia do mês anterior', () => {
  const p = periodo('mes-passado', new Date(2026, 0, 15));
  assert.equal(p.desde.getFullYear(), 2025); assert.equal(p.desde.getMonth(), 11); assert.equal(p.desde.getDate(), 1);
  assert.equal(p.ate.getMonth(), 0); assert.equal(p.ate.getDate(), 1); // exclusivo: 01/01 00:00
});

test('totaisPorProduto soma o pedido do mesmo produto em vários pedidos e ignora zero/vazio', () => {
  const pedidos = [
    { fornecedor_id: 1, itens: [{ produto_id: 10, nome: 'Coca 2 L', unidade: 'un', pedido: 8 }, { produto_id: 11, nome: 'Fanta', unidade: 'cx', pedido: 0 }] },
    { fornecedor_id: 1, itens: [{ produto_id: 10, nome: 'Coca 2 L', unidade: 'un', pedido: 4 }, { produto_id: 12, nome: 'Sprite', unidade: 'un', pedido: null }] },
    { fornecedor_id: 2, itens: [{ produto_id: 20, nome: 'Presunto', unidade: 'un', pedido: 6 }] }];
  assert.deepEqual(totaisPorProduto(pedidos), [
    { fornecedor_id: 1, produto_id: 10, nome: 'Coca 2 L', unidade: 'un', total: 12, vezes: 2 },
    { fornecedor_id: 2, produto_id: 20, nome: 'Presunto', unidade: 'un', total: 6, vezes: 1 }]);
});
