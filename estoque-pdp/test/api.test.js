import test from 'node:test';
import assert from 'node:assert/strict';
import { criarApi, contagemEmAberto, clienteRest } from '../js/api.js';

const falso = respostas => {
  const chamadas = [];
  return { chamadas, rpc: async (nome, args) => { chamadas.push([nome, args]); return respostas[nome] ?? { data: null, error: null }; } };
};

test('dados() devolve o JSON do banco', async () => {
  const api = criarApi(falso({ estoque_dados: { data: { fornecedores: [] }, error: null } }));
  assert.deepEqual(await api.dados(), { fornecedores: [] });
});

test('erro do Supabase vira exceção com a mensagem', async () => {
  const api = criarApi(falso({ estoque_dados: { data: null, error: { message: 'falhou' } } }));
  await assert.rejects(api.dados(), /falhou/);
});

test('enviarContagem manda fornecedor, itens e chave', async () => {
  const c = falso({ estoque_enviar_contagem: { data: 9, error: null } });
  assert.equal(await criarApi(c).enviarContagem(2, [{ produto_id: 1, contado: 3 }], 'k'), 9);
  assert.deepEqual(c.chamadas[0], ['estoque_enviar_contagem', { p_fornecedor: 2, p_itens: [{ produto_id: 1, contado: 3 }], p_chave: 'k' }]);
});

test('contagemEmAberto: a mais recente ainda não pedida', () => {
  const cs = [
    { id: 1, fornecedor_id: 5, criado_em: '2026-12-07T10:00:00Z', pedido_em: null },
    { id: 2, fornecedor_id: 5, criado_em: '2026-12-07T14:00:00Z', pedido_em: null },
    { id: 3, fornecedor_id: 6, criado_em: '2026-12-07T15:00:00Z', pedido_em: null }];
  assert.equal(contagemEmAberto(cs, 5).id, 2);
  cs[1].pedido_em = '2026-12-07T15:00:00Z';
  assert.equal(contagemEmAberto(cs, 5).id, 1);
  assert.equal(contagemEmAberto(cs, 7), null);
});

test('clienteRest chama /rest/v1/rpc/<nome> e devolve {data, error}', async () => {
  const pedidos = [];
  const fetchFalso = async (url, op) => { pedidos.push([url, op]); return { ok: true, status: 200, text: async () => '{"a":1}' }; };
  const c = clienteRest('https://x.supabase.co', 'chave', fetchFalso);
  assert.deepEqual(await c.rpc('estoque_dados', {}), { data: { a: 1 }, error: null });
  assert.equal(pedidos[0][0], 'https://x.supabase.co/rest/v1/rpc/estoque_dados');
  assert.equal(pedidos[0][1].headers.apikey, 'chave');
  const erro = clienteRest('u', 'k', async () => ({ ok: false, status: 400, text: async () => '{"message":"ruim"}' }));
  assert.deepEqual(await erro.rpc('f'), { data: null, error: { message: 'ruim' } });
  const vazio = clienteRest('u', 'k', async () => ({ ok: true, status: 204, text: async () => '' }));
  assert.deepEqual(await vazio.rpc('f'), { data: null, error: null });
});

test('historico manda o intervalo em ISO', async () => {
  const c = { chamadas: [], rpc: async (n, a) => { c.chamadas.push([n, a]); return { data: [], error: null }; } };
  await criarApi(c).historico(new Date('2026-12-01T03:00:00Z'), new Date('2026-12-08T03:00:00Z'));
  assert.deepEqual(c.chamadas[0], ['estoque_historico', { p_desde: '2026-12-01T03:00:00.000Z', p_ate: '2026-12-08T03:00:00.000Z' }]);
});
