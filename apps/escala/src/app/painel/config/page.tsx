'use client';
import { useState } from 'react';
import { dayMonth } from '@/lib/dates';
import { useApp } from '@/lib/store';
import { fetchForecast } from '@/lib/weather';

export default function ConfigPage() {
  const { data, update, reset, toast } = useApp();
  const c = data.company;
  const [hol, setHol] = useState({ date: '', name: '' });
  const [geo, setGeo] = useState('');
  const set = (patch: Partial<typeof c>) => update((d) => void Object.assign(d.company, patch));

  async function findCity() {
    if (!geo.trim()) return;
    try {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(geo)}&count=1&language=pt&country=BR`);
      const j = await r.json();
      const x = j.results?.[0];
      if (!x) return toast('Cidade não encontrada', 'erro');
      set({ city: x.name, uf: x.admin1 ?? c.uf, lat: x.latitude, lon: x.longitude });
      toast(`Localização: ${x.name}`);
    } catch {
      toast('Sem conexão para buscar a cidade', 'erro');
    }
  }

  return (
    <>
      <div className="pagehead">
        <div>
          <span className="mono lime">// CONFIGURAÇÕES</span>
          <h1 className="wide">{c.name}</h1>
        </div>
      </div>
      <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' }}>
        <div className="card stack">
          <span className="mono muted">// DADOS DA LOJA</span>
          <label className="field">
            <span className="mono muted">NOME</span>
            <input className="input" value={c.name} onChange={(e) => set({ name: e.target.value })} />
          </label>
          <label className="field">
            <span className="mono muted">RAMO</span>
            <input className="input" value={c.segment} onChange={(e) => set({ segment: e.target.value })} />
          </label>
          <label className="field">
            <span className="mono muted">NOME DO DONO (APARECE NOS PEDIDOS)</span>
            <input className="input" value={c.ownerName} onChange={(e) => set({ ownerName: e.target.value })} />
          </label>
        </div>
        <div className="card stack">
          <span className="mono muted">// LOCALIZAÇÃO (PARA A PREVISÃO DO TEMPO)</span>
          <div>
            <b>
              {c.city}-{c.uf}
            </b>
            <div className="muted num" style={{ fontSize: 12 }}>
              {c.lat.toFixed(4)}, {c.lon.toFixed(4)}
            </div>
          </div>
          <div className="row">
            <input className="input grow" placeholder="Buscar cidade" value={geo} onChange={(e) => setGeo(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && findCity()} style={{ width: 'auto' }} />
            <button className="btn sm" onClick={findCity}>
              Buscar
            </button>
          </div>
          <button
            className="btn sm"
            onClick={async () => {
              const f = await fetchForecast(c.lat, c.lon);
              toast(f.source === 'open-meteo' ? `Previsão ok · ${Object.keys(f.days).length} dias` : 'Previsão indisponível agora', f.source === 'open-meteo' ? 'ok' : 'erro');
            }}
          >
            Testar previsão
          </button>
        </div>
        <div className="card stack">
          <span className="mono muted">// FERIADOS</span>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Os nacionais já vêm cadastrados. Adicione os de {c.city}.
          </p>
          <div className="row">
            <input className="input" type="date" value={hol.date} onChange={(e) => setHol({ ...hol, date: e.target.value })} style={{ width: 160 }} />
            <input className="input grow" placeholder="Nome" value={hol.name} onChange={(e) => setHol({ ...hol, name: e.target.value })} style={{ width: 'auto' }} />
            <button
              className="btn sm"
              onClick={() => {
                if (!hol.date || !hol.name) return;
                update((d) => {
                  d.holidays.push(hol);
                  d.holidays.sort((a, b) => a.date.localeCompare(b.date));
                });
                setHol({ date: '', name: '' });
              }}
            >
              +
            </button>
          </div>
          <div style={{ maxHeight: 220, overflow: 'auto' }}>
            {data.holidays.map((h) => (
              <div key={h.date + h.name} className="row between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)', fontSize: 14 }}>
                <span>
                  <span className="num muted">
                    {dayMonth(h.date)}/{h.date.slice(2, 4)}
                  </span>{' '}
                  {h.name}
                </span>
                <button className="iconbtn" style={{ width: 26, height: 26, fontSize: 11 }} aria-label="Remover" onClick={() => update((d) => void (d.holidays = d.holidays.filter((x) => !(x.date === h.date && x.name === h.name))))}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="card stack">
          <span className="mono muted">// DADOS E PRIVACIDADE</span>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Nesta versão de demonstração os dados ficam salvos só neste navegador. Exporte para guardar uma cópia.
          </p>
          <button
            className="btn sm"
            onClick={() => {
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `unlock-escala-${c.id}.json`;
              a.click();
            }}
          >
            Exportar dados (JSON)
          </button>
          <button
            className="btn sm danger"
            onClick={() => {
              if (confirm('Apagar tudo e voltar para a demonstração original?')) {
                reset();
                toast('Demonstração restaurada');
              }
            }}
          >
            Restaurar demonstração
          </button>
        </div>
      </div>
    </>
  );
}
