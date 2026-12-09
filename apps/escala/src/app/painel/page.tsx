'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Modal, useOutside } from '@/components/ui';
import { addDays, dayMonth, longDate, today, weekDates, weekLabel, weekStartOf } from '@/lib/dates';
import {
  download,
  holidayOn,
  hoursOf,
  kindLabel,
  orderedEmployees,
  scheduleCSV,
  scheduleText,
  tplMap,
  tplOptions,
} from '@/lib/derive';
import { buildInput, resolveLaw, upcomingLaw } from '@/lib/input';
import { REGIME_DAYS_OFF } from '@/lib/law';
import type { CompanyData, ExtraCall } from '@/lib/model';
import { uid } from '@/lib/model';
import { extraCandidates, generateSchedule, normalize, suggestFixes, validateSchedule, weekLimit } from '@/lib/scheduler';
import { DAYS_LONG, DAYS_SHORT, DAYS_TITLE, fmtHours, hm, longLabel, shortLabel } from '@/lib/scheduler/time';
import type { Cell, Grid, Violation } from '@/lib/scheduler/types';
import { useApp } from '@/lib/store';
import { useForecast, weatherIcon } from '@/lib/weather';

type Busy = null | 'gerando' | 'corrigindo' | 'refazendo';

export default function EscalaPage() {
  const app = useApp();
  const { data, update, toast, notify } = app;
  const [ws, setWs] = useState(() => weekStartOf(today()));
  const sched = data.schedules[ws];
  const input = useMemo(() => buildInput(data, ws), [data, ws]);
  const law = input.law;
  const grid = useMemo(() => normalize(input, sched?.grid), [input, sched]);
  const violations = useMemo(() => (sched ? validateSchedule(input, grid) : []), [input, grid, sched]);
  const errors = violations.filter((v) => v.severity === 'erro');
  const alerts = violations.filter((v) => v.severity === 'alerta');
  const [busy, setBusy] = useState<Busy>(null);
  const [fillKey, setFillKey] = useState(0);
  const [history, setHistory] = useState<Grid[]>([]);
  const [pop, setPop] = useState<{ emp: string; day: number; x: number; y: number } | null>(null);
  const [covPop, setCovPop] = useState<{ day: number; role: string; x: number; y: number } | null>(null);
  const [extraModal, setExtraModal] = useState<{ day: number; templateId: string; role: string; reason: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const [flashMax, setFlashMax] = useState(false);
  const [drag, setDrag] = useState<{ emp: string; day: number } | null>(null);
  const forecast = useForecast(data.company.lat, data.company.lon);
  const dates = weekDates(ws);
  const tpl = tplMap(data);
  const emps = orderedEmployees(data);
  const lawEmps = emps.filter((e) => e.kind !== 'dono' && e.kind !== 'intermitente');
  const upcoming = upcomingLaw(data, today());
  const pending = data.requests.filter((r) => r.status === 'aguardando' && r.weekStart === ws).length;

  useEffect(() => setHistory([]), [ws, data.company.id]);

  function save(next: Grid, opts: { audit?: string; keepStatus?: boolean; seed?: number } = {}) {
    if (sched) setHistory((h) => [...h.slice(-30), sched.grid]);
    update(
      (d) => {
        const cur = d.schedules[ws];
        const wasPublished = cur?.status === 'publicada';
        d.schedules[ws] = {
          weekStart: ws,
          status: opts.keepStatus && cur ? cur.status : 'rascunho',
          grid: next,
          seed: opts.seed ?? cur?.seed ?? 1,
          lawId: law.id,
          generatedAt: new Date().toISOString(),
          publishedAt: cur?.publishedAt,
          version: (cur?.version ?? 0) + (wasPublished ? 1 : 0),
        };
      },
      opts.audit ? { action: opts.audit, detail: `Semana de ${weekLabel(ws)}` } : undefined,
    );
  }

  function runGenerate(kind: Busy, fn: () => Grid, done: string, seed?: number) {
    setBusy(kind);
    setTimeout(() => {
      const next = fn();
      save(next, { audit: kind === 'gerando' ? 'Gerou a escala automática' : kind === 'corrigindo' ? 'Corrigiu problemas' : 'Refez a escala pela regra nova', seed });
      setFillKey((k) => k + 1);
      setBusy(null);
      const errs = validateSchedule(input, next).filter((v) => v.severity === 'erro').length;
      toast(errs ? `${done} · ${errs} problema${errs > 1 ? 's' : ''} pra revisar` : done, errs ? 'info' : 'ok');
    }, 60);
  }

  const generate = (seed: number) =>
    runGenerate('gerando', () => generateSchedule(input, { seed, current: sched?.grid }).grid, 'Escala montada', seed);
  const fix = () => runGenerate('corrigindo', () => suggestFixes(input, grid, (sched?.seed ?? 1) + 11).grid, 'Problemas corrigidos');

  function changeLaw(patch: Partial<typeof law>) {
    const nextLaw = { ...law, ...patch };
    update((d) => {
      const l = d.laws.find((x) => x.id === law.id);
      if (l) Object.assign(l, patch);
    }, { action: 'Mudou a regra da escala', detail: `${nextLaw.regime} · máx. ${nextLaw.maxWeek}h por semana` });
    if (!sched) return;
    const nextInput = { ...input, law: nextLaw };
    setBusy('refazendo');
    setTimeout(() => {
      const res = generateSchedule(nextInput, { current: grid, stabilityWeight: 4, seed: (sched.seed ?? 1) + 3 });
      setHistory((h) => [...h.slice(-30), sched.grid]);
      update((d) => {
        const cur = d.schedules[ws];
        if (cur) {
          cur.grid = res.grid;
          cur.status = 'rascunho';
          cur.lawId = law.id;
        }
      });
      setFillKey((k) => k + 1);
      setBusy(null);
      setFlashMax(true);
      setTimeout(() => setFlashMax(false), 1300);
      const errs = res.violations.filter((v) => v.severity === 'erro').length;
      toast(errs ? `Escala refeita · ${errs} problema(s): faltou gente pra cobrir` : 'Escala refeita sozinha', errs ? 'info' : 'ok');
    }, 80);
  }

  function publish() {
    if (!sched) return;
    update(
      (d) => {
        const s = d.schedules[ws];
        s.status = 'publicada';
        s.publishedAt = new Date().toISOString();
        notify(d, 'all', s.version > 1 ? 'Escala atualizada' : 'Escala publicada', `A escala de ${weekLabel(ws)} está no app.`);
      },
      { action: 'Publicou a escala', detail: `Semana de ${weekLabel(ws)}${errors.length ? ` com ${errors.length} problema(s)` : ''}` },
    );
    toast('Publicada · a equipe já vê no celular');
  }

  function undo() {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    update((d) => {
      if (d.schedules[ws]) d.schedules[ws].grid = prev;
    });
  }

  function setCell(emp: string, day: number, cell: Cell) {
    const next = structuredClone(grid);
    next[emp][day] = cell;
    save(next, { audit: sched?.status === 'publicada' ? 'Editou a escala publicada' : undefined });
  }

  function onDrop(emp: string, day: number) {
    if (!drag) return;
    const next = structuredClone(grid);
    if (drag.day === day && drag.emp !== emp) {
      const a = next[drag.emp][day];
      const b = next[emp][day];
      const ea = data.employees.find((e) => e.id === emp)!;
      const eb = data.employees.find((e) => e.id === drag.emp)!;
      if ((a.t && a.r && !ea.roles.includes(a.r)) || (b.t && b.r && !eb.roles.includes(b.r))) {
        toast('Essa pessoa não faz essa função', 'erro');
        setDrag(null);
        return;
      }
      next[drag.emp][day] = { ...b, o: 'manual', lock: false };
      next[emp][day] = { ...a, o: 'manual', lock: false };
    } else if (drag.emp === emp && drag.day !== day) {
      const a = next[emp][drag.day];
      next[emp][drag.day] = { ...next[emp][day], o: 'manual', lock: false };
      next[emp][day] = { ...a, o: 'manual', lock: false };
    } else {
      setDrag(null);
      return;
    }
    setDrag(null);
    save(next);
  }

  // problemas por célula / por dia
  const badCells = new Set(errors.filter((v) => v.employeeId && v.day !== undefined).map((v) => `${v.employeeId}|${v.day}`));
  const badRows = new Set(errors.filter((v) => v.employeeId && v.day === undefined).map((v) => v.employeeId!));

  // sugestões de clima
  const suggestions = useMemo(() => {
    const out: { key: string; day: number; temp: number; templateId: string; role: string; add: number }[] = [];
    if (!forecast || forecast.source !== 'open-meteo') return out;
    for (const r of data.weatherRules.filter((x) => x.active)) {
      dates.forEach((date, d) => {
        const f = forecast.days[date];
        if (!f || f.tmax < r.minTemp) return;
        const key = `${ws}|${d}|${r.id}`;
        if (data.dismissedSuggestions.includes(key)) return;
        if (data.extras.some((x) => x.weekStart === ws && x.day === d && x.status !== 'cancelado' && x.reason.startsWith('Calor'))) return;
        out.push({ key, day: d, temp: f.tmax, templateId: r.templateId, role: r.role, add: r.add });
      });
    }
    return out;
  }, [forecast, data, ws, dates]);
  const hotDays = new Set(suggestions.map((s) => s.day));
  const extrasWeek = data.extras.filter((x) => x.weekStart === ws && x.status !== 'cancelado');

  const status = busy ? (
    <span className="badge busy">{busy === 'refazendo' ? 'Refazendo…' : busy === 'corrigindo' ? 'Corrigindo…' : 'Montando…'}</span>
  ) : !sched ? (
    <span className="badge">Sem escala</span>
  ) : errors.length ? (
    <span className="badge bad">! {errors.length} problema{errors.length > 1 ? 's' : ''}</span>
  ) : (
    <span className="badge ok">✓ Tudo certo</span>
  );

  const roleRules = data.roles.filter((r) => data.coverage.some((c) => c.role === r.id));
  const covMinLabel = roleRules
    .map((r) => {
      const min = Math.max(...data.coverage.filter((c) => c.role === r.id).map((c) => c.min));
      return `Mín. ${min} no ${r.name.toLowerCase()}`;
    })
    .slice(0, 2);
  const open = data.opening.filter((o) => !o.closed);
  const sameHours = open.length > 0 && open.every((o) => o.open === open[0].open && o.close === open[0].close);
  const hoursLabel = sameHours ? `${hm(open[0].open)} às ${hm(open[0].close)}${open.length === 7 ? ', todo dia' : ''}` : 'Horário por dia';

  return (
    <>
      <div className="pagehead noprint">
        <div>
          <span className="mono lime">// ESCALA DA SEMANA</span>
          <h1 className="wide">{data.company.name}</h1>
        </div>
        <div className="row">
          {sched?.status === 'publicada' ? (
            <span className="badge ok">Publicada{sched.publishedAt ? ` · v${sched.version}` : ''}</span>
          ) : sched ? (
            <span className="badge">Rascunho · não publicada</span>
          ) : null}
          {pending > 0 && (
            <Link href="/painel/pedidos/" className="chip">
              <span className="dot" /> {pending} pedido{pending > 1 ? 's' : ''} de troca
            </Link>
          )}
        </div>
      </div>

      {upcoming && (
        <div className="card tight noprint" style={{ marginBottom: 16, borderColor: 'rgba(92,225,230,.4)' }}>
          <div className="row between">
            <span>
              <span className="mono cyan">// REGRA NOVA CHEGANDO</span>
              <br />A partir de {longDate(upcoming.validFrom!)} vale <b>{upcoming.name}</b>.
            </span>
            <button className="btn sm" onClick={() => setPreview(true)}>
              Ver como fica
            </button>
          </div>
        </div>
      )}

      <div className="layout2">
        <div className="card sched aim">
          <div className="printonly" style={{ padding: '16px 20px 0' }}>
            <b>{data.company.name}</b> · Escala da semana de {weekLabel(ws)} · {law.name}
          </div>
          <div className="sched-head">
            <div className="sched-title">
              <span className="ico">
                <Lock size={18} open={!busy && !!sched && errors.length === 0} />
              </span>
              <div>
                <b>Escala · {data.company.name}</b>
                <div className="muted" style={{ fontSize: 13 }}>
                  Semana de {weekLabel(ws)}
                </div>
              </div>
            </div>
            <div className="row">
              {status}
              <div className="weeknav noprint">
                <button className="iconbtn" onClick={() => setWs(addDays(ws, -7))} aria-label="Semana anterior">
                  ‹
                </button>
                <button className="btn sm" onClick={() => setWs(weekStartOf(today()))}>
                  Hoje
                </button>
                <button className="iconbtn" onClick={() => setWs(addDays(ws, 7))} aria-label="Próxima semana">
                  ›
                </button>
              </div>
            </div>
          </div>

          <div className="rules-bar">
            <span className="mono muted">// REGRAS</span>
            <Link href="/painel/regras/" className="chip">
              🕐 {hoursLabel}
            </Link>
            {covMinLabel.map((l) => (
              <Link key={l} href="/painel/regras/" className="chip">
                👥 {l}
              </Link>
            ))}
            <Link href="/painel/regras/" className="chip">
              📅 {law.regime} · até {law.maxWeek}h
            </Link>
            {data.weatherRules
              .filter((w) => w.active)
              .map((w) => (
                <Link key={w.id} href="/painel/regras/" className="chip">
                  ☀ Calor: +{w.add} no {data.roles.find((r) => r.id === w.role)?.name.toLowerCase()}
                </Link>
              ))}
          </div>

          <div className="tablewrap">
            <table className={`week${fillKey ? ' fill' : ''}`} key={fillKey}>
              <thead>
                {data.weatherRules.some((w) => w.active) && (
                  <tr className="forecast">
                    <td className="who">
                      <span className="mono muted" style={{ fontSize: 9.5 }}>
                        {forecast?.source === 'open-meteo' ? '// PREVISÃO' : forecast ? '// SEM PREVISÃO' : '// PREVISÃO…'}
                      </span>
                    </td>
                    {dates.map((date, d) => {
                      const f = forecast?.days[date];
                      return (
                        <td key={date}>
                          {f ? (
                            <span className={`fc${hotDays.has(d) ? ' hot' : ''}`} title={`Chuva: ${f.rain}%`}>
                              <span className="i">{weatherIcon(f.code, f.tmax)}</span>
                              {f.tmax}°
                            </span>
                          ) : (
                            <span className="fc muted">–</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                )}
                <tr>
                  <th style={{ textAlign: 'left', paddingLeft: 20 }}>EQUIPE</th>
                  {dates.map((date, d) => {
                    const hol = holidayOn(data, date);
                    return (
                      <th key={date} className={`${hol ? 'hol' : ''} ${date === today() ? 'today' : ''}`} title={hol?.name}>
                        {DAYS_SHORT[d]}
                        <span className="date">{hol ? `★ ${dayMonth(date)}` : dayMonth(date)}</span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {emps.map((e, i) => {
                  const showSep = e.kind === 'intermitente' && emps[i - 1]?.kind !== 'intermitente';
                  const h = hoursOf(data, grid, e.id);
                  const lim = e.kind === 'dono' || e.kind === 'intermitente' ? 0 : weekLimit(e, input);
                  return [
                    showSep && (
                      <tr className="sep" key={`sep-${e.id}`}>
                        <td colSpan={8}>
                          <span className="mono muted">// EXTRAS · CHAMADOS QUANDO PRECISA</span>
                        </td>
                      </tr>
                    ),
                    <tr key={e.id}>
                      <td className="who">
                        <b style={badRows.has(e.id) ? { color: 'var(--danger)' } : undefined}>{e.name}</b>
                        <div className="meta">
                          {lim ? (
                            <>
                              <span className={`hbar${h > lim ? ' over' : ''}`}>
                                <i style={{ width: `${Math.min(100, (h / lim) * 100)}%` }} />
                              </span>
                              <span className="num muted" style={{ fontSize: 11 }}>
                                {fmtHours(h)}/{lim}h
                              </span>
                            </>
                          ) : (
                            <span className="mono muted" style={{ fontSize: 9.5 }}>
                              {kindLabel(e)}
                              {h ? ` · ${fmtHours(h)}` : ''}
                            </span>
                          )}
                        </div>
                      </td>
                      {dates.map((date, d) => {
                        const c = grid[e.id][d];
                        const t = c.t ? tpl.get(c.t) : undefined;
                        const closed = input.closedDays?.includes(d);
                        const multiRole = data.roles.length > 1;
                        return (
                          <td key={date}>
                            <button
                              className={`cell ${t ? t.color : 'off'}${c.o === 'extra' ? ' extra' : ''}${badCells.has(`${e.id}|${d}`) ? ' bad' : ''}${drag && (drag.day === d || drag.emp === e.id) ? ' drop' : ''}`}
                              style={{ animationDelay: `${(i * 7 + d) * 16}ms` }}
                              draggable={!!sched}
                              onDragStart={() => setDrag({ emp: e.id, day: d })}
                              onDragEnd={() => setDrag(null)}
                              onDragOver={(ev) => drag && (drag.day === d || drag.emp === e.id) && ev.preventDefault()}
                              onDrop={() => onDrop(e.id, d)}
                              onClick={(ev) => {
                                const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                                setPop({ emp: e.id, day: d, x: Math.min(r.left, window.innerWidth - 276), y: r.bottom + 6 });
                              }}
                              aria-label={`${e.name}, ${DAYS_LONG[d]}, ${t ? longLabel(t) : closed ? 'loja fechada' : 'folga'}`}
                            >
                              {t ? shortLabel(t) : closed ? '—' : 'FOLGA'}
                              {c.lock && <span className="lk">🔒</span>}
                              {t && multiRole && c.r && <span className="rl">{data.roles.find((r) => r.id === c.r)?.name.slice(0, 6).toUpperCase()}</span>}
                            </button>
                          </td>
                        );
                      })}
                    </tr>,
                  ];
                })}
                {sched &&
                  roleRules.map((r) => (
                    <tr className="covrow" key={r.id}>
                      <td className="who">
                        <span className="mono muted">{r.name.toUpperCase()}</span>
                      </td>
                      {dates.map((date, d) => {
                        const errs = errors.filter((v) => v.code === 'COBERTURA' && v.day === d && v.role === r.id);
                        const warns = alerts.filter((v) => v.code === 'ABAIXO_IDEAL' && v.day === d && v.role === r.id);
                        const has = data.coverage.some((c) => c.role === r.id && c.days.includes(d)) && !input.closedDays?.includes(d);
                        if (!has)
                          return (
                            <td key={date}>
                              <span className="muted">·</span>
                            </td>
                          );
                        const cls = errs.length ? 'bad' : warns.length ? 'warn' : '';
                        return (
                          <td key={date}>
                            <button
                              className={`cov ${cls}`}
                              aria-label={errs.length ? errs[0].message : warns.length ? warns[0].message : 'Cobertura ok'}
                              onClick={(ev) => {
                                if (!cls) return;
                                const rc = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                                setCovPop({ day: d, role: r.id, x: Math.min(rc.left - 120, window.innerWidth - 300), y: rc.bottom + 8 });
                              }}
                            >
                              {errs.length ? '!' : warns.length ? '~' : '✓'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {!sched && (
            <div className="empty noprint">
              <p style={{ marginTop: 0 }}>Ainda não tem escala para esta semana.</p>
              <button className="btn primary lg" onClick={() => generate(1)} disabled={!!busy}>
                Montar escala sozinha
              </button>
            </div>
          )}

          <div className="sched-foot">
            <div className="row">
              <span className="mono muted">// ESCALA</span>
              <div className="seg noprint">
                {(['6x1', '5x2'] as const).map((r) => (
                  <button key={r} className={law.regime === r ? 'on' : ''} disabled={!!busy} onClick={() => law.regime !== r && changeLaw({ regime: r, daysOff: REGIME_DAYS_OFF[r] })}>
                    {r}
                  </button>
                ))}
              </div>
              <span className="printonly">{law.regime}</span>
            </div>
            <div className="maxweek">
              <span className="muted" style={{ fontSize: 13 }}>
                Máx. por semana
              </span>
              <div className={`box${flashMax ? ' flash' : ''}`}>
                <button className="noprint" disabled={!!busy || law.maxWeek <= 20} onClick={() => changeLaw({ maxWeek: law.maxWeek - 1 })} aria-label="Diminuir">
                  −
                </button>
                <span>{law.maxWeek}h</span>
                <button className="noprint" disabled={!!busy || law.maxWeek >= 48} onClick={() => changeLaw({ maxWeek: law.maxWeek + 1 })} aria-label="Aumentar">
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        <aside className="stack noprint">
          <div className="card tight stack">
            <span className="mono muted">// AÇÕES</span>
            {sched?.status !== 'publicada' && sched && (
              <button className="btn primary block" onClick={publish} disabled={!!busy}>
                Publicar pra equipe
              </button>
            )}
            <div className="row">
              <button className="btn sm grow" onClick={() => generate((sched?.seed ?? 0) + 1)} disabled={!!busy}>
                {sched ? 'Gerar outra opção' : 'Gerar automático'}
              </button>
              <button className="btn sm" onClick={undo} disabled={!history.length || !!busy} title="Desfazer">
                ↶
              </button>
            </div>
            {errors.length > 0 && (
              <button className="btn sm block" style={{ borderColor: 'var(--lime)', color: 'var(--lime)' }} onClick={fix} disabled={!!busy}>
                Corrigir {errors.length} problema{errors.length > 1 ? 's' : ''}
              </button>
            )}
            {sched && (
              <div className="row">
                <button className="btn sm grow" onClick={() => window.print()}>
                  PDF
                </button>
                <button className="btn sm grow" onClick={() => download(`escala-${ws}.csv`, scheduleCSV(data, sched))}>
                  Excel
                </button>
                <button
                  className="btn sm grow"
                  onClick={async () => {
                    const txt = scheduleText(data, sched);
                    try {
                      await navigator.clipboard.writeText(txt);
                      toast('Copiado · é só colar no grupo');
                    } catch {
                      window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
                    }
                  }}
                >
                  WhatsApp
                </button>
              </div>
            )}
          </div>

          {(suggestions.length > 0 || extrasWeek.length > 0) && (
            <div className="card tight panel-list">
              <span className="mono muted">// SUGESTÕES</span>
              {suggestions.map((s) => {
                const t = tpl.get(s.templateId);
                const role = data.roles.find((r) => r.id === s.role)?.name.toLowerCase();
                return (
                  <div className="issue sug" key={s.key}>
                    <span className="ic">☀</span>
                    <div className="grow">
                      <b>
                        {DAYS_TITLE[s.day]}, {s.temp}°C
                      </b>
                      <div className="muted">
                        Sugestão: +{s.add} no {role}
                        {t ? `, das ${hm(t.start)} às ${hm(t.end)}` : ''}.
                      </div>
                      <div className="row" style={{ marginTop: 8 }}>
                        <button className="btn sm primary" onClick={() => setExtraModal({ day: s.day, templateId: s.templateId, role: s.role, reason: `Calor de ${s.temp}°C` })}>
                          Chamar extra
                        </button>
                        <button
                          className="btn sm ghost"
                          onClick={() =>
                            update((d) => {
                              d.dismissedSuggestions.push(s.key);
                            })
                          }
                        >
                          Ignorar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              {extrasWeek.map((x) => (
                <ExtraStatus key={x.id} x={x} data={data} />
              ))}
            </div>
          )}

          <div className="card tight panel-list">
            <div className="row between">
              <span className="mono muted">// CONFERÊNCIA</span>
              <span className="mono muted">{law.name}</span>
            </div>
            {!sched && <div className="muted">Monte a escala para conferir as regras.</div>}
            {sched && errors.length === 0 && (
              <div className="issue ok">
                <span className="ic">✓</span>
                <div>
                  <b>Tudo certo</b>
                  <div className="muted">
                    Cobertura, {law.daysOff} folga{law.daysOff > 1 ? 's' : ''}, {law.interjornadaH}h de descanso, domingos e máx. de {law.maxWeek}h conferidos para {lawEmps.length} pessoas.
                  </div>
                </div>
              </div>
            )}
            {errors.map((v, i) => (
              <IssueRow key={i} v={v} />
            ))}
            {alerts.map((v, i) => (
              <IssueRow key={`a${i}`} v={v} />
            ))}
            <button className="btn sm ghost" onClick={() => setExtraModal({ day: 5, templateId: data.templates[data.templates.length - 1]?.id ?? '', role: data.roles[0].id, reason: 'Movimento' })} disabled={!sched}>
              + Chamar extra manualmente
            </button>
          </div>
        </aside>
      </div>

      {pop && sched && <CellPopover data={data} pop={pop} grid={grid} onClose={() => setPop(null)} onSet={(c) => (setCell(pop.emp, pop.day, c), setPop(null))} />}
      {!sched && pop && <PopHint onClose={() => setPop(null)} pop={pop} />}

      {covPop && (
        <CovPopover
          x={covPop.x}
          y={covPop.y}
          items={violations.filter((v) => (v.code === 'COBERTURA' || v.code === 'ABAIXO_IDEAL') && v.day === covPop.day && v.role === covPop.role)}
          onFix={() => (setCovPop(null), fix())}
          onClose={() => setCovPop(null)}
        />
      )}

      {extraModal && sched && (
        <ExtraModal
          data={data}
          ws={ws}
          grid={grid}
          init={extraModal}
          onClose={() => setExtraModal(null)}
          onSend={(call) => {
            update(
              (d) => {
                d.extras.unshift(call);
                const t = d.templates.find((x) => x.id === call.templateId);
                for (const id of call.invited)
                  notify(d, id, 'Convite pra extra', `${DAYS_TITLE[call.day]} (${dayMonth(dates[call.day])}), ${t ? longLabel(t) : ''}. ${call.reason}. Pode vir?`);
              },
              { action: 'Chamou extra', detail: `${DAYS_TITLE[call.day]} · ${call.invited.length} convidado(s)` },
            );
            setExtraModal(null);
            toast(`Convite enviado pra ${call.invited.length} pessoa${call.invited.length > 1 ? 's' : ''}`);
          }}
        />
      )}

      {preview && upcoming && <LawPreview data={data} ws={ws} onClose={() => setPreview(false)} />}
    </>
  );
}

function IssueRow({ v }: { v: Violation }) {
  return (
    <div className={`issue ${v.severity}`}>
      <span className="ic">{v.severity === 'erro' ? '!' : '~'}</span>
      <div>{v.message}</div>
    </div>
  );
}

function PopHint({ pop, onClose }: { pop: { x: number; y: number }; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, onClose);
  return (
    <div className="pop" ref={ref} style={{ left: pop.x, top: pop.y }}>
      Monte a escala primeiro e depois ajuste à mão.
    </div>
  );
}

function CellPopover({
  data,
  pop,
  grid,
  onClose,
  onSet,
}: {
  data: CompanyData;
  pop: { emp: string; day: number; x: number; y: number };
  grid: Grid;
  onClose: () => void;
  onSet: (c: Cell) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, onClose);
  const e = data.employees.find((x) => x.id === pop.emp)!;
  const cur = grid[pop.emp][pop.day];
  const [role, setRole] = useState(cur.r && e.roles.includes(cur.r) ? cur.r : e.roles[0]);
  const opts = tplOptions(data, pop.day);
  const top = Math.min(pop.y, window.innerHeight - 300);
  return (
    <div className="pop" ref={ref} style={{ left: pop.x, top }}>
      <div className="row between">
        <b>
          {e.name} · {DAYS_TITLE[pop.day]}
        </b>
        <button className="iconbtn" style={{ width: 28, height: 28 }} onClick={onClose} aria-label="Fechar">
          ✕
        </button>
      </div>
      {e.roles.length > 1 && (
        <select className="input" style={{ height: 34, marginTop: 8 }} value={role} onChange={(ev) => setRole(ev.target.value)}>
          {e.roles.map((r) => (
            <option key={r} value={r}>
              {data.roles.find((x) => x.id === r)?.name}
            </option>
          ))}
        </select>
      )}
      <div className="opts">
        {opts.map((t) => (
          <button key={t.id} className={`cell ${t.color}`} onClick={() => onSet({ t: t.id, r: role, o: 'manual', lock: cur.lock })}>
            {shortLabel(t)}
          </button>
        ))}
        <button className="cell off" onClick={() => onSet({ t: null, lock: cur.lock, o: 'manual' })}>
          FOLGA
        </button>
      </div>
      <button className="btn sm block" onClick={() => onSet({ ...cur, lock: !cur.lock })}>
        {cur.lock ? '🔓 Destravar' : '🔒 Travar (o sistema não mexe)'}
      </button>
    </div>
  );
}

function CovPopover({ x, y, items, onFix, onClose }: { x: number; y: number; items: Violation[]; onFix: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, onClose);
  const hasErr = items.some((v) => v.severity === 'erro');
  return (
    <div className="pop" ref={ref} style={{ left: Math.max(8, x), top: Math.min(y, window.innerHeight - 220), width: 290 }}>
      {items.map((v, i) => {
        const [head, tail] = v.message.split(' · ');
        return (
          <div key={i} style={{ marginBottom: 8 }}>
            <b>{head}</b>
            <div className="muted">{tail}</div>
          </div>
        );
      })}
      {hasErr && (
        <button className="btn sm primary block" onClick={onFix}>
          Corrigir
        </button>
      )}
    </div>
  );
}

function ExtraStatus({ x, data }: { x: ExtraCall; data: CompanyData }) {
  const t = data.templates.find((y) => y.id === x.templateId);
  const who = data.employees.find((e) => e.id === x.acceptedBy)?.name;
  return (
    <div className={`issue ${x.status === 'preenchido' ? 'ok' : 'alerta'}`}>
      <span className="ic">{x.status === 'preenchido' ? '✓' : '…'}</span>
      <div>
        <b>
          Extra · {DAYS_TITLE[x.day]} {t ? shortLabel(t) : ''}
        </b>
        <div className="muted">{x.status === 'preenchido' ? `${who} aceitou. Já está na escala.` : `Aguardando resposta de ${x.invited.length - x.declined.length} pessoa(s).`}</div>
      </div>
    </div>
  );
}

function ExtraModal({
  data,
  ws,
  grid,
  init,
  onClose,
  onSend,
}: {
  data: CompanyData;
  ws: string;
  grid: Grid;
  init: { day: number; templateId: string; role: string; reason: string };
  onClose: () => void;
  onSend: (c: ExtraCall) => void;
}) {
  const [day, setDay] = useState(init.day);
  const opts = tplOptions(data, day);
  const [templateId, setTemplateId] = useState(opts.find((t) => t.id === init.templateId)?.id ?? opts[0]?.id ?? '');
  const [role, setRole] = useState(init.role);
  const [reason, setReason] = useState(init.reason);
  const input = buildInput(data, ws);
  const cands = templateId ? extraCandidates(input, grid, day, templateId, role) : [];
  const [sel, setSel] = useState<string[]>([]);
  useEffect(() => setSel(cands.map((c) => c.id)), [day, templateId, role]); // eslint-disable-line
  return (
    <Modal onClose={onClose}>
      <span className="mono lime">// CHAMAR EXTRA</span>
      <h2>Quem pode vir?</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Só aparece quem pode pegar o turno sem quebrar nenhuma regra. O primeiro que aceitar no celular entra na escala.
      </p>
      <div className="row" style={{ marginBottom: 12 }}>
        <select className="input grow" value={day} onChange={(e) => setDay(Number(e.target.value))} style={{ width: 'auto' }}>
          {DAYS_TITLE.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </select>
        <select className="input grow" value={templateId} onChange={(e) => setTemplateId(e.target.value)} style={{ width: 'auto' }}>
          {tplOptions(data, day).map((t) => (
            <option key={t.id} value={t.id}>
              {longLabel(t)}
            </option>
          ))}
        </select>
        {data.roles.length > 1 && (
          <select className="input grow" value={role} onChange={(e) => setRole(e.target.value)} style={{ width: 'auto' }}>
            {data.roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="field" style={{ marginBottom: 12 }}>
        <span className="mono muted">// MOTIVO</span>
        <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <div className="panel-list">
        {cands.length === 0 && <div className="issue alerta"><span className="ic">~</span><div>Ninguém pode pegar esse turno sem quebrar regra. Cadastre um intermitente na Equipe.</div></div>}
        {cands.map((c) => (
          <label key={c.id} className="issue" style={{ cursor: 'pointer', alignItems: 'center' }}>
            <input type="checkbox" checked={sel.includes(c.id)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, c.id] : s.filter((x) => x !== c.id)))} />
            <b className="grow">{c.name}</b>
            <span className="pill">{c.note}</span>
          </label>
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <button className="btn" onClick={onClose}>
          Cancelar
        </button>
        <button
          className="btn primary"
          disabled={!sel.length}
          onClick={() =>
            onSend({ id: uid('x'), createdAt: new Date().toISOString(), weekStart: ws, day, templateId, role, reason: reason || 'Extra', invited: sel, declined: [], status: 'aberto' })
          }
        >
          Enviar convite
        </button>
      </div>
    </Modal>
  );
}

function LawPreview({ data, ws, onClose }: { data: CompanyData; ws: string; onClose: () => void }) {
  const up = upcomingLaw(data, today())!;
  const cur = resolveLaw(data, ws);
  const [res, setRes] = useState<{ a: Grid; b: Grid; errA: number; errB: number } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const ia = buildInput(data, ws, cur);
      const ib = buildInput(data, ws, up);
      const ga = data.schedules[ws]?.grid ?? generateSchedule(ia, { seed: 1 }).grid;
      const rb = generateSchedule(ib, { seed: 1, current: ga, stabilityWeight: 4 });
      setRes({ a: ga, b: rb.grid, errA: validateSchedule(ia, ga).filter((v) => v.severity === 'erro').length, errB: rb.violations.filter((v) => v.severity === 'erro').length });
    }, 50);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line
  const total = (g: Grid) => data.employees.filter((e) => e.kind !== 'dono').reduce((s, e) => s + hoursOf(data, g, e.id), 0);
  const owner = (g: Grid) => data.employees.filter((e) => e.kind === 'dono').reduce((s, e) => s + (g[e.id]?.filter((c) => c.t).length ?? 0), 0);
  return (
    <Modal onClose={onClose} wide>
      <span className="mono cyan">// SIMULAÇÃO</span>
      <h2>Como fica com {up.name}</h2>
      {!res ? (
        <div className="badge busy">Simulando…</div>
      ) : (
        <>
          <div className="grid-cards" style={{ margin: '16px 0' }}>
            <div className="card tight kpi">
              <span className="mono muted">// HOJE · {cur.name}</span>
              <div className="v">{fmtHours(total(res.a))}</div>
              <div className="muted">de equipe na semana · {res.errA} problema(s)</div>
            </div>
            <div className="card tight kpi aim">
              <span className="mono lime">// REGRA NOVA</span>
              <div className="v">{fmtHours(total(res.b))}</div>
              <div className="muted">
                de equipe na semana · {res.errB} problema(s){owner(res.b) > owner(res.a) ? ` · o dono cobre ${owner(res.b)} turno(s)` : ''}
              </div>
            </div>
          </div>
          <p className="muted">
            {res.errB === 0
              ? 'A escala fecha na regra nova sem furo. Quando a data chegar, o sistema já monta as semanas pela regra nova.'
              : 'Com a equipe atual falta gente pra cobrir tudo na regra nova. Vale contratar ou cadastrar intermitentes antes da data.'}
          </p>
        </>
      )}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}

