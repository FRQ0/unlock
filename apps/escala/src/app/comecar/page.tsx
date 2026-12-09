'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Brand, Toggle } from '@/components/ui';
import { today, weekStartOf } from '@/lib/dates';
import { COLORS } from '@/lib/derive';
import { nationalHolidays } from '@/lib/holidays';
import { makeSchedule } from '@/lib/input';
import { defaultLaws } from '@/lib/law';
import type { CompanyData, OpeningDay } from '@/lib/model';
import { uid } from '@/lib/model';
import { DAYS_TITLE, hhmm, parseHHMM, shortLabel } from '@/lib/scheduler/time';
import type { EmployeeKind, ShiftTemplate } from '@/lib/scheduler/types';
import { useApp } from '@/lib/store';

const STEPS = ['HORÁRIO', 'EQUIPE', 'BALCÃO', 'ESCALA', 'EXTRAS'];

function templatesFor(opening: OpeningDay[]): ShiftTemplate[] {
  const out: ShiftTemplate[] = [];
  const add = (start: number, end: number, day: number) => {
    const span = end - start;
    const breakMin = span > 360 ? 60 : span > 240 ? 15 : 0;
    const hit = out.find((t) => t.start === start && t.end === end);
    if (hit) hit.days = [...new Set([...hit.days, day])].sort();
    else out.push({ id: uid('t'), start, end, breakMin, color: COLORS[out.length % COLORS.length], days: [day] });
  };
  for (const o of opening) {
    if (o.closed) continue;
    const L = o.close - o.open;
    const H8 = 8 * 60;
    if (L <= H8) add(o.open, o.close, o.day);
    else if (L <= 2 * H8) {
      add(o.open, o.open + H8, o.day);
      add(o.close - H8, o.close, o.day);
    } else {
      const mid = o.open + Math.round((L - H8) / 2 / 30) * 30;
      add(o.open, o.open + H8, o.day);
      add(mid, mid + H8, o.day);
      add(o.close - H8, o.close, o.day);
    }
  }
  return out;
}

export default function Comecar() {
  const { addCompany, toast } = useApp();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [segment, setSegment] = useState('Padaria');
  const [owner, setOwner] = useState('');
  const [same, setSame] = useState(true);
  const [open, setOpen] = useState(6 * 60);
  const [close, setClose] = useState(20 * 60);
  const [opening, setOpening] = useState<OpeningDay[]>(DAYS_TITLE.map((_, day) => ({ day, open: 6 * 60, close: 20 * 60, closed: false })));
  const [team, setTeam] = useState<{ name: string; kind: EmployeeKind }[]>([{ name: '', kind: 'clt' }]);
  const [roles, setRoles] = useState<{ name: string; min: number }[]>([{ name: 'Balcão', min: 2 }]);
  const [lawId, setLawId] = useState('law-42');
  const [heat, setHeat] = useState(false);
  const [ownerCovers, setOwnerCovers] = useState(true);
  const [busy, setBusy] = useState(false);

  const days: OpeningDay[] = same ? opening.map((o) => ({ ...o, open, close })) : opening;
  const staff = team.filter((t) => t.name.trim());
  const laws = defaultLaws();
  const law = laws.find((l) => l.id === lawId)!;
  const tpls = templatesFor(days);
  // estimativa: turnos necessários x turnos disponíveis
  const needed = days.filter((o) => !o.closed).reduce((s, o) => s + roles.reduce((a, r) => a + r.min, 0) * tpls.filter((t) => t.days.includes(o.day)).length, 0);
  const fullTime = staff.filter((s) => s.kind === 'clt' || s.kind === 'meio' || s.kind === 'aprendiz').length;
  const capacity = fullTime * (7 - law.daysOff);

  function next() {
    if (step === 0 && !name.trim()) return toast('Coloque o nome da loja', 'erro');
    if (step === 1 && staff.length === 0) return toast('Cadastre pelo menos uma pessoa', 'erro');
    if (step === 2 && roles.some((r) => !r.name.trim())) return toast('Dê nome para todas as funções', 'erro');
    if (step < 4) setStep(step + 1);
    else finish();
  }

  function finish() {
    setBusy(true);
    setTimeout(() => {
      const id = uid('c');
      const roleObjs = roles.map((r) => ({ id: uid('f'), name: r.name.trim() }));
      const data: CompanyData = {
        company: { id, name: name.trim(), segment, city: 'Frutal', uf: 'MG', lat: -20.0247, lon: -48.9406, ownerName: owner.trim() || 'Dono', createdAt: new Date().toISOString(), plan: 'Demonstração' },
        roles: roleObjs,
        employees: [
          ...(ownerCovers ? [{ id: uid('e'), name: owner.trim() || 'Dono', roles: roleObjs.map((r) => r.id), kind: 'dono' as const, contractHours: 0, minor: false, unavailableWeekdays: [], preferOffWeekdays: [], sundayStreak: 0, active: true }] : []),
          ...staff.map((s) => ({
            id: uid('e'),
            name: s.name.trim(),
            roles: roleObjs.map((r) => r.id),
            kind: s.kind,
            contractHours: s.kind === 'clt' ? 44 : s.kind === 'meio' || s.kind === 'aprendiz' ? 30 : 0,
            minor: s.kind === 'aprendiz',
            unavailableWeekdays: [],
            preferOffWeekdays: [],
            sundayStreak: 0,
            active: true,
          })),
        ],
        templates: tpls,
        opening: days,
        coverage: roleObjs.flatMap((r, i) =>
          days.filter((o) => !o.closed).map((o) => ({ id: uid('c'), role: r.id, days: [o.day], start: o.open, end: o.close, min: roles[i].min })),
        ),
        laws,
        activeLawId: lawId,
        custom: [],
        unavailability: [],
        weatherRules: heat && tpls.length ? [{ id: uid('w'), minTemp: 32, role: roleObjs[0].id, templateId: tpls[tpls.length - 1].id, add: 1, active: true }] : [],
        holidays: nationalHolidays(),
        schedules: {},
        requests: [],
        extras: [],
        notices: [],
        audit: [{ id: uid('a'), at: new Date().toISOString(), who: owner.trim() || 'Dono', action: 'Criou a loja', detail: 'Cadastro em 5 passos' }],
        dismissedSuggestions: [],
      };
      const ws = weekStartOf(today());
      data.schedules[ws] = makeSchedule(data, ws, 1);
      addCompany(data);
      toast('Primeira escala montada');
      router.push('/painel/');
    }, 60);
  }

  return (
    <div className="gridbg-soft" style={{ minHeight: '100vh' }}>
      <div className="l-nav">
        <Link href="/" style={{ textDecoration: 'none' }}>
          <Brand />
        </Link>
        <Link href="/painel/" className="btn sm ghost">
          Pular para a demonstração
        </Link>
      </div>
      <div className="ob" style={{ position: 'relative' }}>
        <span className="mono acc">
          // REGRA {step + 1}/5 · {STEPS[step]}
        </span>
        <div className="ob-progress">
          {STEPS.map((s, i) => (
            <i key={s} className={i <= step ? 'on' : ''} />
          ))}
        </div>

        {step === 0 && (
          <>
            <h1 className="wide">Quando sua loja abre?</h1>
            <div className="stack">
              <div className="row">
                <label className="field grow">
                  <span className="mono muted">NOME DA LOJA</span>
                  <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Padaria Pão Quente" autoFocus />
                </label>
                <label className="field" style={{ width: 200 }}>
                  <span className="mono muted">RAMO</span>
                  <select className="input" value={segment} onChange={(e) => setSegment(e.target.value)}>
                    {['Padaria', 'Sorveteria', 'Açaí', 'Pizzaria', 'Lanchonete', 'Restaurante', 'Mercado', 'Farmácia', 'Salão / Barbearia', 'Academia', 'Outro'].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="field">
                <span className="mono muted">SEU NOME</span>
                <input className="input" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Como a equipe te chama" />
              </label>
              <div className="row between card tight">
                <span>Mesmo horário todo dia</span>
                <Toggle on={same} onChange={setSame} />
              </div>
              {same ? (
                <div className="row">
                  <input type="time" className="input num" style={{ width: 130 }} value={hhmm(open)} onChange={(e) => setOpen(parseHHMM(e.target.value))} />
                  <span className="muted">às</span>
                  <input type="time" className="input num" style={{ width: 130 }} value={hhmm(close)} onChange={(e) => setClose(parseHHMM(e.target.value))} />
                  <button className="chip" onClick={() => (setOpen(12 * 60), setClose(22 * 60))}>
                    12h às 22h
                  </button>
                  <button className="chip" onClick={() => (setOpen(6 * 60), setClose(20 * 60))}>
                    6h às 20h
                  </button>
                </div>
              ) : null}
              <div className="stack" style={{ gap: 8 }}>
                {opening.map((o, i) => (
                  <div key={o.day} className="row">
                    <b style={{ width: 90 }}>{DAYS_TITLE[o.day]}</b>
                    <Toggle on={!o.closed} onChange={(v) => setOpening(opening.map((x, j) => (j === i ? { ...x, closed: !v } : x)))} />
                    {o.closed ? (
                      <span className="muted">Fechado</span>
                    ) : same ? (
                      <span className="muted">
                        {hhmm(open)} às {hhmm(close)}
                      </span>
                    ) : (
                      <>
                        <input type="time" className="input num" style={{ width: 120 }} value={hhmm(o.open)} onChange={(e) => setOpening(opening.map((x, j) => (j === i ? { ...x, open: parseHHMM(e.target.value) } : x)))} />
                        <input type="time" className="input num" style={{ width: 120 }} value={hhmm(o.close)} onChange={(e) => setOpening(opening.map((x, j) => (j === i ? { ...x, close: parseHHMM(e.target.value) } : x)))} />
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="wide">Quem trabalha com você?</h1>
            <p className="muted">Pode colar vários nomes de uma vez no primeiro campo, um por linha.</p>
            <div className="stack" style={{ gap: 8 }}>
              {team.map((t, i) => (
                <div key={i} className="row">
                  <input
                    className="input grow"
                    style={{ width: 'auto' }}
                    placeholder={`Pessoa ${i + 1}`}
                    value={t.name}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v.includes('\n')) {
                        const names = v.split('\n').map((s) => s.trim()).filter(Boolean);
                        setTeam([...team.slice(0, i), ...names.map((n) => ({ name: n, kind: 'clt' as EmployeeKind })), ...team.slice(i + 1)]);
                      } else setTeam(team.map((x, j) => (j === i ? { ...x, name: v } : x)));
                    }}
                    onPaste={(e) => {
                      const txt = e.clipboardData.getData('text');
                      if (txt.includes('\n')) {
                        e.preventDefault();
                        const names = txt.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
                        setTeam([...team.slice(0, i), ...names.map((n) => ({ name: n, kind: 'clt' as EmployeeKind })), ...team.slice(i + 1)]);
                      }
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && setTeam([...team, { name: '', kind: 'clt' }])}
                    autoFocus={i === team.length - 1}
                  />
                  <select className="input" style={{ width: 170 }} value={t.kind} onChange={(e) => setTeam(team.map((x, j) => (j === i ? { ...x, kind: e.target.value as EmployeeKind } : x)))}>
                    <option value="clt">CLT</option>
                    <option value="meio">Meio período</option>
                    <option value="aprendiz">Aprendiz (menor)</option>
                    <option value="intermitente">Intermitente</option>
                  </select>
                  <button className="iconbtn" onClick={() => setTeam(team.length > 1 ? team.filter((_, j) => j !== i) : [{ name: '', kind: 'clt' }])} aria-label="Remover">
                    ✕
                  </button>
                </div>
              ))}
              <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setTeam([...team, { name: '', kind: 'clt' }])}>
                + Pessoa
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="wide">Quantas pessoas no mínimo?</h1>
            <p className="muted">Em cada função, durante todo o horário aberto. Depois dá pra ajustar por faixa de horário (ex.: 3 no balcão das 6h às 9h).</p>
            <div className="stack" style={{ gap: 8 }}>
              {roles.map((r, i) => (
                <div key={i} className="row">
                  <input className="input grow" style={{ width: 'auto' }} value={r.name} onChange={(e) => setRoles(roles.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <span className="mono muted">MÍN.</span>
                  <div className="maxweek">
                    <div className="box">
                      <button onClick={() => setRoles(roles.map((x, j) => (j === i ? { ...x, min: Math.max(1, x.min - 1) } : x)))}>−</button>
                      <span>{r.min}</span>
                      <button onClick={() => setRoles(roles.map((x, j) => (j === i ? { ...x, min: Math.min(20, x.min + 1) } : x)))}>+</button>
                    </div>
                  </div>
                  {roles.length > 1 && (
                    <button className="iconbtn" onClick={() => setRoles(roles.filter((_, j) => j !== i))} aria-label="Remover">
                      ✕
                    </button>
                  )}
                </div>
              ))}
              <div className="row">
                {['Caixa', 'Cozinha', 'Produção', 'Entrega'].map((s) =>
                  roles.some((r) => r.name === s) ? null : (
                    <button key={s} className="chip" onClick={() => setRoles([...roles, { name: s, min: 1 }])}>
                      + {s}
                    </button>
                  ),
                )}
              </div>
            </div>
            <div className="card tight" style={{ marginTop: 18 }}>
              <span className="mono muted">// TURNOS QUE O SISTEMA VAI USAR</span>
              <div className="row" style={{ marginTop: 10 }}>
                {tpls.map((t) => (
                  <span key={t.id} className={`cell ${t.color}`} style={{ width: 90, minWidth: 90, height: 36 }}>
                    {shortLabel(t)}
                  </span>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="wide">Qual escala vale pra você?</h1>
            <div className="stack">
              {laws.map((l) => (
                <button key={l.id} className="card tight" style={{ textAlign: 'left', cursor: 'pointer', borderColor: lawId === l.id ? 'var(--laranja)' : undefined }} onClick={() => setLawId(l.id)}>
                  <div className="row between">
                    <b style={{ fontSize: 17 }}>{l.name}</b>
                    {lawId === l.id && <span className="badge ok">Escolhido</span>}
                  </div>
                  <div className="muted">
                    {l.daysOff} folga{l.daysOff > 1 ? 's' : ''} por semana · até {l.maxWeek}h · 11h de descanso entre turnos
                  </div>
                </button>
              ))}
              <div className={`issue ${capacity >= needed ? 'ok' : 'alerta'}`}>
                <span className="ic">{capacity >= needed ? '✓' : '!'}</span>
                <div>
                  Sua regra pede cerca de <b>{needed}</b> turnos na semana. Com {fullTime} pessoa(s) no {law.regime} dá <b>{capacity}</b>.
                  {capacity < needed ? ' Vai faltar gente: o dono ou intermitentes cobrem, ou é hora de contratar.' : ' Fecha.'}
                </div>
              </div>
              <p className="muted" style={{ fontSize: 13 }}>
                Os números ficam editáveis em Regras. Confira com seu contador.
              </p>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 className="wide">Últimos detalhes</h1>
            <div className="stack">
              <div className="card tight row between">
                <div>
                  <b>Eu cubro se faltar gente</b>
                  <div className="muted">O sistema só te escala quando não tiver outro jeito.</div>
                </div>
                <Toggle on={ownerCovers} onChange={setOwnerCovers} />
              </div>
              <div className="card tight row between">
                <div>
                  <b>Calor aumenta o movimento</b>
                  <div className="muted">Com 32 °C ou mais, sugerir +1 pessoa no fim do dia.</div>
                </div>
                <Toggle on={heat} onChange={setHeat} />
              </div>
            </div>
          </>
        )}

        <div className="row between" style={{ marginTop: 30 }}>
          <button className="btn" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0 || busy}>
            Voltar
          </button>
          <button className="btn primary lg" onClick={next} disabled={busy}>
            {busy ? 'Montando…' : step === 4 ? 'Gerar minha primeira escala' : 'Continuar'}
          </button>
        </div>
      </div>
    </div>
  );
}
