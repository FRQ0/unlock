import test from 'node:test';
import assert from 'node:assert/strict';
import { criarApi, contagemEmAberto } from '../js/api.js';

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
