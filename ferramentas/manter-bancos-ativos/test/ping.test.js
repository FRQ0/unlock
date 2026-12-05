import test from 'node:test';
import assert from 'node:assert/strict';
import { pingarTodos } from '../api/ping.js';

const projetos = [{ nome: 'A', url: 'https://a.supabase.co', chave: 'ka' }, { nome: 'B', url: 'https://b.supabase.co', chave: 'kb' }];

test('chama manter_ativo de cada projeto com a chave dele', async () => {
  const chamadas = [];
  const r = await pingarTodos(projetos, async (url, op) => { chamadas.push([url, op.headers.apikey]); return { ok: true, status: 200 }; });
  assert.deepEqual(chamadas, [['https://a.supabase.co/rest/v1/rpc/manter_ativo', 'ka'], ['https://b.supabase.co/rest/v1/rpc/manter_ativo', 'kb']]);
  assert.deepEqual(r.map(x => x.ok), [true, true]);
});

test('um projeto com erro não impede os outros', async () => {
  const r = await pingarTodos(projetos, async url => {
    if (url.includes('//a.')) throw new Error('fora do ar');
    return { ok: true, status: 200 };
  });
  assert.deepEqual(r.map(x => [x.nome, x.ok]), [['A', false], ['B', true]]);
  assert.match(r[0].erro, /fora do ar/);
});
