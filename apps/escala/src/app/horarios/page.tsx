'use client';
import Link from 'next/link';
import { Topo } from '@/components/ui';
import { COLORS } from '@/lib/derive';
import { resolveLaw } from '@/lib/input';
import { uid, type CompanyData } from '@/lib/model';
import { DAYS_SHORT, DAYS_TITLE, fmtHours, hhmm, span, workHours } from '@/lib/scheduler/time';
import { useApp } from '@/lib/store';
import { today, weekStartOf } from '@/lib/dates';

function Dias({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="dias" role="group" aria-label="Dias">
      {DAYS_SHORT.map((d, i) => (
        <button
          key={d}
          type="button"
          className={value.includes(i) ? 'on' : ''}
          aria-pressed={value.includes(i)}
          onClick={() => onChange(value.includes(i) ? value.filter((x) => x !== i) : [...value, i].sort())}
        >
          {d.slice(0, 3)}
        </button>
      ))}
    </div>
  );
}

const HORAS = Array.from({ length: 48 }, (_, i) => i * 30);

function Hora({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="campo">
      {label}
      <select className="inp" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {HORAS.includes(value) ? null : <option value={value}>{hhmm(value)}</option>}
        {HORAS.map((m) => (
          <option key={m} value={m}>
            {hhmm(m)}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Horarios() {
  const { data, update } = useApp();
  const law = resolveLaw(data, weekStartOf(today()));
  const set = (fn: (d: CompanyData) => void) => update(fn);

  return (
    <>
      <Topo />
      <main className="pagina">
        <div className="titulo-pag">
          <div>
            <h1>Horários e regras</h1>
            <p>
              Como o lugar funciona. Depois de mudar algo, volte na{' '}
              <Link href="/" style={{ fontWeight: 700 }}>
                Escala da semana
              </Link>
              : ela mostra se ficou algum problema e corrige sozinha.
            </p>
          </div>
        </div>

        <section className="cartao">
          <h2>Regra da escala</h2>
          <p>Escala 5x2: cada pessoa trabalha 5 dias e folga 2 por semana, com {law.interjornadaH}h de descanso entre um dia e outro.</p>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <b>Máximo por semana</b>
            <div className="seg">
              {[44, 42, 40].map((h) => (
                <button
                  key={h}
                  className={law.maxWeek === h ? 'on' : ''}
                  onClick={() =>
                    set((d) => {
                      const l = d.laws.find((x) => x.id === law.id);
                      if (l) l.maxWeek = h;
                    })
                  }
                >
                  {h}h
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginTop: 14 }}>
            <b>Dias em que ninguém folga</b>
            <Dias value={data.noOffDays ?? []} onChange={(v) => set((d) => void (d.noOffDays = v))} />
            <span className="muted" style={{ fontSize: 14 }}>
              {(data.noOffDays ?? []).length ? 'As 2 folgas de cada um caem nos outros dias.' : 'Nenhum: a folga pode cair em qualquer dia.'}
            </span>
          </div>
        </section>

        <section className="cartao">
          <h2>Funcionamento</h2>
          <p>Dias e horários em que o lugar fica aberto.</p>
          <div className="lista">
            {[...data.opening]
              .sort((a, b) => a.day - b.day)
              .map((o) => (
                <div key={o.day} className="item dia">
                  <b style={{ alignSelf: 'center' }}>{DAYS_TITLE[o.day]}</b>
                  {o.closed ? (
                    <span className="muted" style={{ alignSelf: 'center', gridColumn: 'span 2' }}>
                      Fechado
                    </span>
                  ) : (
                    <>
                      <Hora label="Abre" value={o.open} onChange={(v) => set((d) => void (d.opening.find((x) => x.day === o.day)!.open = v))} />
                      <Hora label="Fecha" value={o.close} onChange={(v) => set((d) => void (d.opening.find((x) => x.day === o.day)!.close = v))} />
                    </>
                  )}
                  <label className="check">
                    <input type="checkbox" checked={!o.closed} onChange={(e) => set((d) => void (d.opening.find((x) => x.day === o.day)!.closed = !e.target.checked))} />
                    Aberto
                  </label>
                </div>
              ))}
          </div>
        </section>

        <section className="cartao">
          <h2>Turnos</h2>
          <p>Os horários que alguém pode fazer. O intervalo de almoço não conta como hora trabalhada.</p>
          <div className="lista">
            {data.templates.map((t) => (
              <div key={t.id} className="item turno" style={{ borderLeft: `8px solid var(--t-${t.color})` }}>
                <Hora label="Começa" value={t.start} onChange={(v) => set((d) => void (d.templates.find((x) => x.id === t.id)!.start = v))} />
                <Hora label="Termina" value={t.end} onChange={(v) => set((d) => void (d.templates.find((x) => x.id === t.id)!.end = v))} />
                <label className="campo">
                  Intervalo · {fmtHours(workHours(t))} de trabalho
                  <select className="inp" value={t.breakMin} onChange={(e) => set((d) => void (d.templates.find((x) => x.id === t.id)!.breakMin = Number(e.target.value)))}>
                    {[0, 15, 30, 60, 90, 120].map((m) => (
                      <option key={m} value={m}>
                        {m === 0 ? 'Sem intervalo' : m < 60 ? `${m} min` : `${m / 60}h${m % 60 ? '30' : ''}`}
                      </option>
                    ))}
                  </select>
                  {span(t) > 360 && t.breakMin < 30 && <small className="nota-clt">Pela CLT, turno de mais de 6h pede 1h de intervalo (30 min com acordo coletivo).</small>}
                </label>
                <div className="campo">
                  Em quais dias
                  <Dias value={t.days} onChange={(v) => set((d) => void (d.templates.find((x) => x.id === t.id)!.days = v))} />
                </div>
                <button className="btn sm perigo" onClick={() => set((d) => void (d.templates = d.templates.filter((x) => x.id !== t.id)))} disabled={data.templates.length <= 1}>
                  Apagar
                </button>
              </div>
            ))}
          </div>
          <button
            className="btn"
            onClick={() =>
              set((d) => {
                d.templates.push({ id: uid('t'), start: 8 * 60, end: 17 * 60, breakMin: 60, color: COLORS[d.templates.length % COLORS.length], days: [0, 1, 2, 3, 4] });
              })
            }
          >
            + Novo turno
          </button>
        </section>

        <section className="cartao">
          <h2>Mínimo de pessoas</h2>
          <p>Quantas pessoas de cada função precisam estar trabalhando em cada horário. A escala nunca deixa faltar.</p>
          <div className="lista">
            {data.coverage.map((c) => (
              <div key={c.id} className="item minimo">
                <label className="campo">
                  Função
                  <select className="inp" value={c.role} onChange={(e) => set((d) => void (d.coverage.find((x) => x.id === c.id)!.role = e.target.value))}>
                    {data.roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="campo">
                  Dias
                  <Dias value={c.days} onChange={(v) => set((d) => void (d.coverage.find((x) => x.id === c.id)!.days = v))} />
                </div>
                <Hora label="Das" value={c.start} onChange={(v) => set((d) => void (d.coverage.find((x) => x.id === c.id)!.start = v))} />
                <Hora label="Até" value={c.end} onChange={(v) => set((d) => void (d.coverage.find((x) => x.id === c.id)!.end = v))} />
                <label className="campo">
                  Mínimo
                  <input
                    className="inp"
                    type="number"
                    min={1}
                    max={20}
                    value={c.min}
                    onChange={(e) => set((d) => void (d.coverage.find((x) => x.id === c.id)!.min = Math.max(1, Number(e.target.value) || 1)))}
                  />
                </label>
                <button className="btn sm perigo" onClick={() => set((d) => void (d.coverage = d.coverage.filter((x) => x.id !== c.id)))}>
                  Apagar
                </button>
              </div>
            ))}
          </div>
          <button
            className="btn"
            onClick={() => set((d) => void d.coverage.push({ id: uid('c'), role: d.roles[0]?.id ?? '', days: [0, 1, 2, 3, 4], start: 8 * 60, end: 18 * 60, min: 1 }))}
          >
            + Nova regra de mínimo
          </button>
        </section>

        <section className="cartao">
          <h2>Funções</h2>
          <p>Os setores da equipe. Aparecem como grupos na folha impressa.</p>
          <div className="lista">
            {data.roles.map((r) => {
              const usada = data.employees.some((e) => e.roles.includes(r.id)) || data.coverage.some((c) => c.role === r.id);
              return (
                <div key={r.id} className="item" style={{ gridTemplateColumns: '1fr auto' }}>
                  <input className="inp" value={r.name} aria-label="Nome da função" onChange={(e) => set((d) => void (d.roles.find((x) => x.id === r.id)!.name = e.target.value))} />
                  <button
                    className="btn sm perigo"
                    disabled={usada}
                    title={usada ? 'Tem gente ou regra usando esta função' : undefined}
                    onClick={() => set((d) => void (d.roles = d.roles.filter((x) => x.id !== r.id)))}
                  >
                    Apagar
                  </button>
                </div>
              );
            })}
          </div>
          <button className="btn" onClick={() => set((d) => void d.roles.push({ id: uid('f'), name: 'Nova função' }))}>
            + Nova função
          </button>
        </section>
      </main>
    </>
  );
}
