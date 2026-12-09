'use client';
import { useState } from 'react';
import { criarPromocao } from '../acoes';
import { FormAcao } from '../ui';

const MODELOS = [
  { t: 'Terça em dobro', x: 'Hoje é dia de pizza em dobro! Na compra de uma grande, a segunda sai pela metade do preço. Só pelo pedido direto.', c: 'TERCA', tipo: 'pct', v: '15' },
  { t: 'Quarta do frete grátis', x: 'Quarta-feira é dia de entrega grátis em todos os bairros. Bora?', c: 'FRETEQUARTA', tipo: 'frete', v: '1' },
  { t: 'Dia de chuva', x: 'Chuva lá fora, pizza quentinha aí dentro. Hoje tem desconto pra quem pedir direto. ☔🍕', c: 'CHUVA', tipo: 'valor', v: '8' },
  { t: 'Aniversariante do mês', x: 'Fazendo aniversário este mês? Seu presente está aqui: desconto especial no seu pedido.', c: 'NIVER', tipo: 'valor', v: '15' },
  { t: 'Lançamento', x: 'Sabor novo no cardápio! Corre pra provar antes de todo mundo.', c: '', tipo: 'valor', v: '' },
];

export default function NovaPromo({ nomeLoja }: { nomeLoja: string }) {
  const [m, setM] = useState({ t: '', x: '', c: '', tipo: 'valor', v: '' });
  const [k, setK] = useState(0);
  return (
    <section className="card">
      <h2 className="h3">Nova promoção</h2>
      <p className="peq" style={{ margin: '4px 0 10px' }}>Modelos prontos para {nomeLoja}:</p>
      <div className="linha" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
        {MODELOS.map((x) => <button key={x.t} type="button" className="btn btn-con btn-pq" onClick={() => { setM(x); setK((n) => n + 1); }}>{x.t}</button>)}
      </div>
      <FormAcao key={k} acao={criarPromocao} className="pilha" limpar>
        <label className="campo">Título<input name="titulo" required defaultValue={m.t} /></label>
        <label className="campo">Texto<textarea name="texto" rows={3} required defaultValue={m.x} /></label>
        <div className="grade" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
          <label className="campo">Cupom<input name="cupom_codigo" defaultValue={m.c} placeholder="Opcional" /></label>
          <label className="campo">Tipo<select name="cupom_tipo" defaultValue={m.tipo}><option value="valor">R$ de desconto</option><option value="pct">% de desconto</option><option value="frete">Frete grátis</option></select></label>
          <label className="campo">Valor<input name="cupom_valor" inputMode="decimal" defaultValue={m.v} /></label>
        </div>
        <div className="grade g2">
          <label className="campo">Pedido mínimo do cupom (R$)<input name="cupom_minimo" inputMode="decimal" placeholder="0" /></label>
          <label className="campo">Válido até<input type="date" name="validade" /></label>
        </div>
        <small className="peq">Se o cupom não existir, ele é criado com esse valor (1 uso por cliente).</small>
        <button className="btn btn-pri">Criar promoção</button>
      </FormAcao>
    </section>
  );
}
