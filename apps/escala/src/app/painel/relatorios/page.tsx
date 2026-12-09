'use client';
import { useMemo, useState } from 'react';
import { addDays, dateTime, longDate, today, weekDates, weekLabel, weekStartOf } from '@/lib/dates';
import { holidayOn, hoursOf, kindLabel, orderedEmployees, tplMap } from '@/lib/derive';
import { buildInput } from '@/lib/input';
import { coverageCounts, normalize, prepare, validateSchedule, weekLimit } from '@/lib/scheduler';
import { DAYS_SHORT, SLOTS, fmtHours, shortLabel } from '@/lib/scheduler/time';
import { useApp } from '@/lib/store';

export default function RelatoriosPage() {
  const { data } = useApp();
  const [ws, setWs] = useState(() => weekStartOf(today()));
  const sched = data.schedules[ws];
  const input = useMemo(() => buildInput(data, ws), [data, ws]);
  const grid = useMemo(() => normalize(input, sched?.grid), [input, sched]);
  const violations = useMemo(() => (sched ? validateSchedule(input, grid) : []), [input, grid, sched]);
  const errors = violations.filter((v) => v.severity === 'erro');
  const tpl = tplMap(data);
  const dates = weekDates(ws);
  const emps = orderedEmployees(data);

  const coverage = useMemo(() => {
    if (!sched) return null;
    const ctx = prepare(input);
    const cov = coverageCounts(ctx, grid);
    let need = 0;
    let ok = 0;
    for (let d = 0; d < 7; d++)
      for (let r = 0; r < input.roles.length; r++)
        for (let s = 0; s < SLOTS; s++) {
          const n = ctx.minNeed[d][r][s];
          need += n;
          ok += Math.min(n, cov[d][r][s]);
        }
    return need ? Math.round((ok / need) * 1000) / 10 : 100;
  }, [input, grid, sched]);

  const rows = emps.map((e) => {
    const normal = hoursOf(data, grid, e.id, true);
    const total = hoursOf(data, grid, e.id);
    const lim = e.kind === 'dono' || e.kind === 'intermitente' ? 0 : weekLimit(e, input);
    const sundays = grid[e.id]?.[6]?.t ? 1 : 0;
    const holidays = dates.filter((dt, d) => grid[e.id]?.[d]?.t && holidayOn(data, dt)).length;
    const days = grid[e.id]?.filter((c) => c.t).length ?? 0;
    return { e, normal, total, lim, extra: lim ? Math.max(0, total - lim) : 0, sundays, holidays, days };
  });
  const totalH = rows.filter((r) => r.e.kind !== 'dono').reduce((s, r) => s + r.total, 0);
  const extraH = rows.reduce((s, r) => s + r.extra, 0);
  const month = ws.slice(0, 7);
  const swapsMonth = data.requests.filter((r) => r.createdAt.slice(0, 7) === month).length;
  const ownerShifts = rows.filter((r) => r.e.kind === 'dono').reduce((s, r) => s + r.days, 0);
  const audit = data.audit.slice(0, 40);

  return (
    <>
      <div className="pagehead">
        <div>
          <span className="mono acc">// RELATÓRIOS</span>
          <h1 className="wide">Semana de {weekLabel(ws)}</h1>
        </div>
        <div className="row noprint">
          <button className="iconbtn" onClick={() => setWs(addDays(ws, -7))} aria-label="Semana anterior">
            ‹
          </button>
          <button className="iconbtn" onClick={() => setWs(addDays(ws, 7))} aria-label="Próxima semana">
            ›
          </button>
          <button className="btn primary" onClick={() => window.print()} disabled={!sched}>
            Imprimir relatório de conformidade
          </button>
        </div>
      </div>

      {!sched ? (
        <div className="card empty">Ainda não tem escala para esta semana.</div>
      ) : (
        <>
          <div className="printonly" style={{ marginBottom: 16 }}>
            <h2 style={{ margin: 0 }}>Relatório de conformidade da escala</h2>
            <div>
              {data.company.name} · {data.company.city}-{data.company.uf} · Semana de {longDate(ws)} a {longDate(addDays(ws, 6))}
            </div>
            <div>
              Perfil legal aplicado: {input.law.name} · emitido em {dateTime(new Date().toISOString())} pelo Queiroz Escala
            </div>
          </div>
          <div className="grid-cards" style={{ marginBottom: 16 }}>
            <div className="card tight kpi">
              <span className="mono muted">// SITUAÇÃO</span>
              <div className="v" style={{ color: errors.length ? 'var(--danger)' : 'var(--laranja)' }}>
                {errors.length ? `${errors.length} ✕` : 'OK ✓'}
              </div>
              <div className="muted">{errors.length ? 'problema(s) na escala' : 'todas as regras conferidas'}</div>
            </div>
            <div className="card tight kpi">
              <span className="mono muted">// COBERTURA</span>
              <div className="v">{coverage}%</div>
              <div className="muted">do mínimo atendido</div>
            </div>
            <div className="card tight kpi">
              <span className="mono muted">// HORAS DA EQUIPE</span>
              <div className="v">{fmtHours(totalH)}</div>
              <div className="muted">
                {fmtHours(extraH)} de hora extra{ownerShifts ? ` · dono cobriu ${ownerShifts} turno(s)` : ''}
              </div>
            </div>
            <div className="card tight kpi">
              <span className="mono muted">// TROCAS NO MÊS</span>
              <div className="v">{swapsMonth}</div>
              <div className="muted">pedidos pelo app</div>
            </div>
          </div>

          <div className="card" style={{ padding: 0, marginBottom: 16, overflowX: 'auto' }}>
            <table className="list">
              <thead>
                <tr>
                  <th>Funcionário</th>
                  {DAYS_SHORT.map((d, i) => (
                    <th key={d} style={{ textAlign: 'center' }}>
                      {d} {dates[i].slice(8)}
                    </th>
                  ))}
                  <th>Horas</th>
                  <th>Extra</th>
                  <th>Dom.</th>
                  <th>Fer.</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.e.id}>
                    <td>
                      <b>{r.e.name}</b>
                      <div className="mono muted" style={{ fontSize: 9.5 }}>
                        {kindLabel(r.e)}
                        {r.lim ? ` · ${r.lim}h` : ''}
                      </div>
                    </td>
                    {grid[r.e.id].map((c, d) => (
                      <td key={d} className="num" style={{ textAlign: 'center', fontSize: 12, color: c.t ? undefined : 'var(--muted)' }}>
                        {c.t ? shortLabel(tpl.get(c.t)!) : 'F'}
                        {c.o === 'extra' ? '*' : ''}
                      </td>
                    ))}
                    <td className="num">{fmtHours(r.total)}</td>
                    <td className="num" style={{ color: r.extra ? 'var(--areia)' : undefined }}>
                      {r.extra ? fmtHours(r.extra) : '—'}
                    </td>
                    <td className="num">{r.sundays}</td>
                    <td className="num">{r.holidays}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="muted" style={{ padding: '8px 12px', fontSize: 12 }}>
              F = folga · * = turno extra
            </div>
          </div>

          <div className="layout2" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="card panel-list">
              <span className="mono muted">// CONFERÊNCIA DAS REGRAS · {input.law.name.toUpperCase()}</span>
              {[
                ['Cobertura mínima por função', !errors.some((v) => v.code === 'COBERTURA')],
                [`${input.law.daysOff} folga(s) por semana (${input.law.regime})`, !errors.some((v) => v.code === 'FOLGAS')],
                [`Máximo de ${input.law.maxWeek}h por semana`, !errors.some((v) => v.code === 'MAX_SEMANA')],
                [`Máximo de ${input.law.maxDay}h + ${input.law.maxExtraDay}h extras por dia`, !errors.some((v) => v.code === 'MAX_DIA')],
                [`${input.law.interjornadaH}h de descanso entre turnos`, !errors.some((v) => v.code === 'INTERJORNADA')],
                [`Folga em 1 domingo a cada ${input.law.sundayEveryN} semanas`, !errors.some((v) => v.code === 'DOMINGO')],
                ['Intervalo dentro do turno', !errors.some((v) => v.code === 'INTERVALO')],
                ['Menores de idade (sem noite, máx. por dia)', !errors.some((v) => v.code === 'MENOR')],
                ['Férias, atestados e indisponibilidades', !errors.some((v) => v.code === 'INDISPONIVEL')],
              ].map(([label, ok]) => (
                <div key={String(label)} className={`check ${ok ? 'ok' : 'no'}`}>
                  <span className="ic">{ok ? '✓' : '✕'}</span>
                  <span>{label}</span>
                </div>
              ))}
              {errors.map((v, i) => (
                <div key={i} className="issue erro">
                  <span className="ic">!</span>
                  <div>{v.message}</div>
                </div>
              ))}
            </div>
            <div className="card panel-list">
              <span className="mono muted">// HISTÓRICO DE ALTERAÇÕES</span>
              {audit.length === 0 && <div className="muted">Sem registros.</div>}
              {audit.map((a) => (
                <div key={a.id} style={{ fontSize: 13, borderBottom: '1px solid var(--line)', paddingBottom: 6 }}>
                  <span className="mono muted" style={{ fontSize: 10 }}>
                    {dateTime(a.at)}
                  </span>{' '}
                  <b>{a.who}</b> · {a.action}
                  <div className="muted">{a.detail}</div>
                </div>
              ))}
            </div>
          </div>
          <p className="muted" style={{ fontSize: 12, marginTop: 16 }}>
            Este relatório mostra a escala planejada conferida contra os números do perfil legal cadastrado. Ele não substitui o controle de ponto nem a orientação do contador.
          </p>
        </>
      )}
    </>
  );
}
