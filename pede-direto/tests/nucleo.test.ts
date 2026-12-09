import { describe, it, expect } from 'vitest';
import { crc16, gerarPix, normalizarChave } from '@/lib/pix';
import { montarItens, descontoCupom, totais, economiaIfood, ErroPedido } from '@/lib/preco';
import { estaAberta, proximaAbertura } from '@/lib/horario';
import { normalizarTelefone } from '@/lib/formato';
import type { Produto } from '@/lib/tipos';

describe('pix', () => {
  it('crc16 bate com o exemplo oficial do BC', () => {
    // exemplo do Manual de Padrões para Iniciação do Pix
    const semCrc = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304';
    expect(crc16(semCrc)).toBe('1D3D');
  });
  it('gera payload com valor e CRC válido', () => {
    const p = gerarPix({ chave: 'pix@loja.com', nome: 'Pizzaria do Beto', cidade: 'Frutal', valor: 54.9, txid: 'PD12' });
    expect(p).toContain('540554.90');
    expect(p).toContain('5916PIZZARIA DO BETO');
    expect(crc16(p.slice(0, -4))).toBe(p.slice(-4));
  });
  it('normaliza chaves', () => {
    expect(normalizarChave('(34) 99777-2264')).toBe('+5534997772264');
    expect(normalizarChave('529.982.247-25')).toBe('52998224725');
    expect(normalizarChave('Pix@Loja.com')).toBe('pix@loja.com');
  });
});

const pizza: Produto = {
  id: 'p1', loja_id: 'l', categoria_id: null, nome: 'Calabresa', descricao: '', preco: 50, foto_url: null, video_url: null, modelo_url: null,
  destaque: false, ativo: true, esgotado: false, ordem: 0, sugestoes: [], tamanho_cm: null,
  grupos: [
    { nome: 'Tamanho', min: 1, max: 1, opcoes: [{ nome: 'Média', preco: 0 }, { nome: 'Grande', preco: 10 }] },
    { nome: 'Borda', min: 0, max: 1, opcoes: [{ nome: 'Catupiry', preco: 8 }] },
  ],
};

describe('preço', () => {
  it('recalcula com opções', () => {
    const r = montarItens([{ produto_id: 'p1', qtd: 2, escolhas: [{ g: 'Tamanho', o: ['Grande'] }, { g: 'Borda', o: ['Catupiry'] }] }], [pizza]);
    expect(r.subtotal).toBe(136);
    expect(r.itens[0].preco_unit).toBe(68);
  });
  it('marca o item que veio da sugestão de acompanhamento', () => {
    const r = montarItens([
      { produto_id: 'p1', qtd: 1, escolhas: [{ g: 'Tamanho', o: ['Grande'] }] },
      { produto_id: 'p1', qtd: 1, escolhas: [{ g: 'Tamanho', o: ['Grande'] }], sug: true },
    ], [pizza]);
    expect(r.itens[0].sug).toBeUndefined();
    expect(r.itens[1].sug).toBe(true);
  });
  it('exige grupo obrigatório', () => {
    expect(() => montarItens([{ produto_id: 'p1', qtd: 1, escolhas: [] }], [pizza])).toThrow(ErroPedido);
  });
  it('recusa opção inventada e preço vindo do navegador não importa', () => {
    expect(() => montarItens([{ produto_id: 'p1', qtd: 1, escolhas: [{ g: 'Tamanho', o: ['Gigante'] }] }], [pizza])).toThrow(/mudou/);
  });
  it('recusa esgotado e inativo', () => {
    expect(() => montarItens([{ produto_id: 'p1', qtd: 1, escolhas: [{ g: 'Tamanho', o: ['Média'] }] }], [{ ...pizza, esgotado: true }])).toThrow(/esgotou/);
    expect(() => montarItens([{ produto_id: 'p1', qtd: 1, escolhas: [{ g: 'Tamanho', o: ['Média'] }] }], [{ ...pizza, ativo: false }])).toThrow();
  });
  it('cupons', () => {
    expect(descontoCupom({ tipo: 'pct', valor: 10, minimo: 0 }, 100, 8)).toBe(10);
    expect(descontoCupom({ tipo: 'frete', valor: 0, minimo: 0 }, 100, 8)).toBe(8);
    expect(descontoCupom({ tipo: 'valor', valor: 200, minimo: 0 }, 100, 8)).toBe(100);
    expect(() => descontoCupom({ tipo: 'valor', valor: 5, minimo: 60 }, 50, 0)).toThrow(/a partir/);
  });
  it('cashback não deixa total negativo', () => {
    expect(totais({ subtotal: 20, taxa: 5, desconto: 0, cashbackDisponivel: 40, usarCashback: true })).toEqual({ cashback: 25, total: 0 });
    expect(totais({ subtotal: 20, taxa: 5, desconto: 0, cashbackDisponivel: 40, usarCashback: false })).toEqual({ cashback: 0, total: 25 });
  });
  it('economia iFood', () => expect(economiaIfood(30000, 27)).toBe(8100));
});

describe('horário', () => {
  const loja = { modo_abertura: 'auto' as const, horarios: { '5': { ativo: true, abre: '18:00', fecha: '01:00' } } };
  it('aberta sexta 22h e sábado 00:30 (passa da meia-noite)', () => {
    expect(estaAberta(loja, new Date('2026-12-12T01:00:00Z'))).toBe(true); // sex 22:00 BR
    expect(estaAberta(loja, new Date('2026-12-12T03:30:00Z'))).toBe(true); // sáb 00:30 BR
    expect(estaAberta(loja, new Date('2026-12-12T04:30:00Z'))).toBe(false); // sáb 01:30 BR
  });
  it('próxima abertura', () => {
    expect(proximaAbertura(loja, new Date('2026-12-09T15:00:00Z'))).toBe('Abre sexta às 18:00');
  });
  it('modo manual', () => expect(estaAberta({ ...loja, modo_abertura: 'fechada' }, new Date('2026-12-12T01:00:00Z'))).toBe(false));
});

describe('telefone', () => {
  it('normaliza', () => {
    expect(normalizarTelefone('+55 (34) 99777-2264')).toBe('34997772264');
    expect(normalizarTelefone('123')).toBeNull();
  });
});
