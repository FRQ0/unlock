import { generateSchedule, normalize, validateSchedule, cloneGrid } from './generate';
import { DAYS_LONG, fmtHours, workHours } from './time';
import { weekLimit } from './evaluate';
import type { Grid, ScheduleInput, Violation } from './types';

export interface SwapRequestShape {
  kind: 'folga' | 'turno';
  requesterId: string;
  colleagueId: string;
  dayA: number; // dia em que o solicitante quer folgar (ou trocar o turno)
  dayB?: number; // dia em que o solicitante passa a trabalhar (troca de folga)
}

export interface Check {
  label: string;
  ok: boolean;
  detail?: string;
}

export interface SwapResult {
  ok: boolean;
  grid: Grid;
  checks: Check[];
  newViolations: Violation[];
  summary: string;
}

const key = (v: Violation) => `${v.code}|${v.message}`;

/** Aplica a troca e confere as regras. Bloqueia só se aparecer problema novo. */
export function checkSwap(input: ScheduleInput, gridIn: Grid, req: SwapRequestShape): SwapResult {
  const grid = normalize(input, gridIn);
  const before = validateSchedule(input, grid).filter((v) => v.severity === 'erro');
  const next = cloneGrid(grid);
  const A = req.requesterId;
  const B = req.colleagueId;
  const days = req.kind === 'folga' && req.dayB !== undefined ? [req.dayA, req.dayB] : [req.dayA];
  for (const d of days) {
    const a = next[A][d];
    const b = next[B][d];
    next[A][d] = b.t ? { ...b, o: 'troca', lock: false } : { t: null };
    next[B][d] = a.t ? { ...a, o: 'troca', lock: false } : { t: null };
  }
  const after = validateSchedule(input, next);
  const beforeKeys = new Set(before.map(key));
  const newViolations = after.filter((v) => v.severity === 'erro' && !beforeKeys.has(key(v)));
  const emps = input.employees;
  const ea = emps.find((e) => e.id === A)!;
  const eb = emps.find((e) => e.id === B)!;

  const checks: Check[] = [];
  // cobertura nos dias mexidos
  for (const d of days) {
    for (const role of input.roles) {
      const rules = input.coverage.filter((c) => c.role === role.id && c.days.includes(d));
      if (!rules.length) continue;
      const min = Math.max(...rules.map((r) => r.min));
      const bad = newViolations.some((v) => v.code === 'COBERTURA' && v.day === d && v.role === role.id);
      checks.push({ label: `${min} no ${role.name.toLowerCase()} ${d === 5 || d === 6 ? 'no' : 'na'} ${DAYS_LONG[d]}`, ok: !bad });
    }
  }
  const law = input.law;
  const folgasBad = newViolations.some((v) => v.code === 'FOLGAS');
  checks.push({ label: `${law.daysOff} folga${law.daysOff > 1 ? 's' : ''} pra cada um`, ok: !folgasBad });
  const interBad = newViolations.some((v) => v.code === 'INTERJORNADA');
  checks.push({ label: `${law.interjornadaH}h de descanso entre turnos`, ok: !interBad });
  const hoursBad = newViolations.some((v) => v.code === 'MAX_SEMANA');
  checks.push({ label: `Máx. ${law.maxWeek}h na semana`, ok: !hoursBad });
  const otherBad = newViolations.filter((v) => !['COBERTURA', 'FOLGAS', 'INTERJORNADA', 'MAX_SEMANA'].includes(v.code));
  for (const v of otherBad) checks.push({ label: v.message, ok: false });

  let summary: string;
  if (req.kind === 'folga' && req.dayB !== undefined) {
    summary = `${ea.name.split(' ')[0]} folga ${art(req.dayA)} ${DAYS_LONG[req.dayA]} e ${eb.name.split(' ')[0]} folga ${art(req.dayB)} ${DAYS_LONG[req.dayB]}.`;
  } else {
    summary = `${ea.name.split(' ')[0]} e ${eb.name.split(' ')[0]} trocam o turno ${art(req.dayA)} ${DAYS_LONG[req.dayA]}.`;
  }
  return { ok: newViolations.length === 0, grid: next, checks, newViolations, summary };
}

function art(d: number) {
  return d === 5 || d === 6 ? 'no' : 'na';
}

/** Corrige a escala mexendo o mínimo possível (mantém travados). */
export function suggestFixes(input: ScheduleInput, grid: Grid, seed = 7) {
  return generateSchedule(input, { current: grid, stabilityWeight: 60, seed, iterations: 30000 });
}

/** Quem pode pegar um turno extra sem quebrar regra. */
export function extraCandidates(input: ScheduleInput, grid: Grid, day: number, templateId: string, role: string) {
  const g = normalize(input, grid);
  const before = new Set(validateSchedule(input, g).filter((v) => v.severity === 'erro').map(key));
  const t = input.templates.find((x) => x.id === templateId);
  if (!t) return [];
  const out: { id: string; name: string; note: string }[] = [];
  for (const e of input.employees) {
    if (!e.active || e.kind === 'dono' || !e.roles.includes(role) || g[e.id][day].t) continue;
    const next = cloneGrid(g);
    next[e.id][day] = { t: templateId, r: role, o: 'extra' };
    const errs = validateSchedule(input, next).filter((v) => v.severity === 'erro' && !before.has(key(v)));
    if (errs.length) continue;
    const used = next[e.id].reduce((s, c) => s + (c.t ? workHours(input.templates.find((x) => x.id === c.t)!) : 0), 0);
    const note =
      e.kind === 'intermitente'
        ? 'Intermitente'
        : used > weekLimit(e, input)
          ? `Hora extra (${fmtHours(used - weekLimit(e, input))})`
          : 'Dentro das horas';
    out.push({ id: e.id, name: e.name, note });
  }
  return out;
}
