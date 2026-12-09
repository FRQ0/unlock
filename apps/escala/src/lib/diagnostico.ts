import { prepare, weekLimit } from './scheduler/evaluate';
import { SLOT, SLOTS, eachSlot, workHours } from './scheduler/time';
import type { ScheduleInput } from './scheduler/types';

export interface FaltaGente {
  role: string;
  nome: string;
  pessoas: number; // pessoas na função
  turnosPrecisa: number; // turnos por semana para cobrir o mínimo
  turnosCabem: number; // quantos turnos essas pessoas conseguem fazer (5x2 e limite de horas)
  falta: number; // pessoas a mais que precisaria
  semTurno: boolean; // tem horário que nenhum turno cobre
}

/**
 * Conta, para cada função, quantos turnos o mínimo pede na semana e quantos a equipe consegue fazer.
 * Quando não fecha, nenhuma escala resolve: falta gente (ou o mínimo está alto).
 */
export function faltaGente(input: ScheduleInput): FaltaGente[] {
  const ctx = prepare(input);
  const W = 7 * SLOTS;
  const out: FaltaGente[] = [];
  input.roles.forEach((role, ri) => {
    const need = new Float32Array(W);
    for (let d = 0; d < 7; d++) for (let s = 0; s < SLOTS; s++) need[d * SLOTS + s] = ctx.minNeed[d][ri][s];
    if (!need.some((x) => x > 0)) return;
    // possíveis turnos (turno × dia) e as meias horas que cada um cobre na semana
    const places: { slots: number[]; h: number }[] = [];
    for (const t of input.templates)
      for (const d of t.days) {
        if (ctx.closed.has(d)) continue;
        const len = Math.ceil((t.end > t.start ? t.end - t.start : t.end + 1440 - t.start) / SLOT);
        const a = d * SLOTS + Math.floor(t.start / SLOT);
        places.push({ slots: Array.from({ length: len }, (_, k) => (a + k) % W), h: workHours(t) });
      }
    // cobertura gulosa: pega sempre o turno que mais tapa buraco
    let turnos = 0;
    let menorH = 99;
    let semTurno = false;
    for (let guard = 0; guard < 2000; guard++) {
      let best = -1;
      let bestGain = 0;
      places.forEach((p, i) => {
        let g = 0;
        for (const s of p.slots) if (need[s] > 0) g++;
        if (g > bestGain) {
          bestGain = g;
          best = i;
        }
      });
      if (best < 0) {
        semTurno = need.some((x) => x > 0);
        break;
      }
      for (const s of places[best].slots) if (need[s] > 0) need[s]--;
      turnos++;
      menorH = Math.min(menorH, places[best].h);
    }
    // só conta quem tem turno que cai no horário do mínimo (ex.: balconista da tarde não cobre a manhã)
    const precisa = (d: number, t: { start: number; end: number }) => {
      let ok = false;
      eachSlot(d, t.start, t.end, (dd, s2) => {
        if (ctx.minNeed[dd][ri][s2] > 0) ok = true;
      });
      return ok;
    };
    const gente = input.employees.filter(
      (e) =>
        e.active &&
        e.kind !== 'intermitente' &&
        e.roles[0] === role.id &&
        [0, 1, 2, 3, 4, 5, 6].some((d) => (ctx.opcoes.get(`${e.id}|${d}`) ?? []).some((o) => o.r === role.id && precisa(d, ctx.tpl.get(o.t)!))),
    );
    const dias = 7 - input.law.daysOff - (input.closedDays?.length ?? 0) > 0 ? 7 - input.law.daysOff : 7 - (input.closedDays?.length ?? 0);
    const porPessoa = (lim: number) => Math.max(0, Math.min(dias, Math.floor((lim + 1e-6) / Math.max(menorH, 0.5))));
    const cabem = gente.reduce((n, e) => n + porPessoa(weekLimit(e, ctx)), 0);
    const cadaUm = porPessoa(input.law.maxWeek) || 1;
    if (turnos > cabem || semTurno)
      out.push({
        role: role.id,
        nome: role.name.trim(),
        pessoas: gente.length,
        turnosPrecisa: turnos,
        turnosCabem: cabem,
        falta: Math.max(0, Math.ceil((turnos - cabem) / cadaUm)),
        semTurno,
      });
  });
  return out;
}
