'use client';
import { useState } from 'react';
import { brl } from '@/lib/formato';

export default function Calculadora({ plano }: { plano: number }) {
  const [vendas, setVendas] = useState(30000);
  const [taxa, setTaxa] = useState(27);
  const [migra, setMigra] = useState(30);
  const taxaMes = (vendas * taxa) / 100;
  const economia = (taxaMes * migra) / 100;
  const sobra = economia - plano;
  return (
    <div className="calc">
      <div className="pilha" style={{ gap: 22 }}>
        <label className="campo">Quanto você vende por mês no iFood
          <div className="entre"><input type="range" min={3000} max={150000} step={1000} value={vendas} onChange={(e) => setVendas(+e.target.value)} style={{ flex: 1, accentColor: 'var(--laranja)' }} /><b className="num" style={{ minWidth: 110, textAlign: 'right' }}>{brl(vendas)}</b></div>
        </label>
        <label className="campo">Sua taxa no iFood
          <div className="entre"><input type="range" min={12} max={32} step={1} value={taxa} onChange={(e) => setTaxa(+e.target.value)} style={{ flex: 1, accentColor: 'var(--laranja)' }} /><b className="num" style={{ minWidth: 110, textAlign: 'right' }}>{taxa}%</b></div>
        </label>
        <label className="campo">Quanto dos pedidos você leva pro direto
          <div className="entre"><input type="range" min={10} max={80} step={5} value={migra} onChange={(e) => setMigra(+e.target.value)} style={{ flex: 1, accentColor: 'var(--laranja)' }} /><b className="num" style={{ minWidth: 110, textAlign: 'right' }}>{migra}%</b></div>
        </label>
      </div>
      <div className="calc-res">
        <span className="rot">Hoje você paga ao iFood</span>
        <div className="num" style={{ fontSize: 22, fontWeight: 800, textDecoration: 'line-through', textDecorationColor: 'var(--erro)', opacity: .8 }}>{brl(taxaMes)} por mês</div>
        <span className="rot" style={{ marginTop: 14 }}>Fica com você</span>
        <div className="num calc-grande">{brl(economia)}<small>/mês</small></div>
        <div className="peq">Plano Pro: {brl(plano)} · <b style={{ color: sobra > 0 ? 'var(--ok)' : 'var(--aviso)' }}>{sobra > 0 ? `sobram ${brl(sobra)} no seu bolso` : 'ainda não compensa, fale com a gente'}</b></div>
        <div className="peq" style={{ marginTop: 4 }}>Em 12 meses: <b className="num">{brl(Math.max(0, sobra) * 12)}</b></div>
      </div>
    </div>
  );
}
