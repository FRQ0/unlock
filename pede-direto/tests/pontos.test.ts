import { describe, expect, it } from 'vitest';
import { limparPremios, pontosDoPedido, pontosLigado, premiosDaLoja, premiosPadrao, proximoPremio, pts } from '../lib/pontos';

describe('pontos', () => {
  it('R$ 1 = 1 ponto, sem o desconto', () => {
    expect(pontosDoPedido(89.9)).toBe(89);
    expect(pontosDoPedido(50, 10)).toBe(40);
    expect(pontosDoPedido(5, 10)).toBe(0);
  });
  it('lojas antigas com selos continuam com o clube ligado', () => {
    expect(pontosLigado({ tipo: 'selos' })).toBe(true);
    expect(pontosLigado({ tipo: 'off' })).toBe(false);
  });
  it('sugere até 6 prêmios do cardápio', () => {
    const prods = Array.from({ length: 12 }, (_, i) => ({ nome: `Item ${i}`, preco: 10 + i * 10 }));
    const p = premiosPadrao(prods);
    expect(p).toHaveLength(6);
    expect(p[0]).toEqual({ nome: 'Item 0', pontos: 100, valor: 10 });
    expect(p[5].nome).toBe('Item 11');
  });
  it('usa os prêmios salvos e descarta os inválidos', () => {
    const f = { tipo: 'pontos' as const, premios: [{ nome: 'Temaki', pontos: 300, valor: 30 }, { nome: '', pontos: 100, valor: 5 }, { nome: 'Coca', pontos: 80, valor: 8 }] };
    expect(premiosDaLoja(f, [])).toEqual([{ nome: 'Coca', pontos: 80, valor: 8 }, { nome: 'Temaki', pontos: 300, valor: 30 }]);
    expect(limparPremios([{ nome: 'X', pontos: 5, valor: 1 }])).toEqual([]);
  });
  it('mostra o próximo prêmio', () => {
    const lista = [{ nome: 'A', pontos: 100, valor: 10 }, { nome: 'B', pontos: 300, valor: 30 }];
    expect(proximoPremio(150, lista)?.nome).toBe('B');
    expect(proximoPremio(400, lista)).toBeNull();
    expect(pts(1250)).toBe('1.250 pontos');
  });
});
