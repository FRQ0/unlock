import { DAYS_LONG, DAYS_TITLE, SLOT, SLOTS, eachSlot, fmtHours, hm, span, workHours } from './time';
import type { Cell, Employee, Grid, Marca, ScheduleInput, ShiftTemplate, Violation } from './types';

// Pesos da função de custo. "erro" = regra rígida (lei ou cobertura mínima).
export const W = {
  HARD: 10000,
  LAW: 400000, // folgas, máximo de horas e descanso: vale mais do que tapar um buraco de cobertura
  COVER_MISSING: 4000, // por pessoa faltando a cada 30 min
  BELOW_IDEAL: 40,
  SURPLUS: 2,
  OWNER_SHIFT: 900,
  PREFER_OFF: 40,
  SPLIT_OFF: 30,
  WEEKEND_BOTH: 15,
  OVER_NORMAL_DAY: 200,
  EXTRA_HOUR: 300,
  SOFT_RULE: 200,
  MISSING_DAY: 600, // CLT trabalhando menos dias do que o regime pede (5x2 = 5 dias)
};

export interface Ctx {
  input: ScheduleInput;
  emps: Employee[];
  empIndex: Map<string, number>;
  tpl: Map<string, ShiftTemplate>;
  roleIdx: Map<string, number>;
  roleName: Map<string, string>;
  minNeed: Float32Array[][]; // [dia][função] → slots
  idealNeed: Float32Array[][];
  defined: Uint8Array[][]; // existe regra de cobertura nesse slot
  unavailable: Set<string>; // `${empId}|${dia}`
  closed: Set<number>;
  fixo: Set<string>; // `${empId}|${dia}`: folga fixa combinada
  naoFolga: Set<string>; // `${empId}|${dia}`: dia em que a pessoa não pode folgar
  baseline?: Grid;
  stabilityWeight: number;
}

export function prepare(input: ScheduleInput, baseline?: Grid, stabilityWeight = 0): Ctx {
  const emps = input.employees.filter((e) => e.active);
  const empIndex = new Map(emps.map((e, i) => [e.id, i]));
  const tpl = new Map(input.templates.map((t) => [t.id, t]));
  const roleIdx = new Map(input.roles.map((r, i) => [r.id, i]));
  const roleName = new Map(input.roles.map((r) => [r.id, r.name]));
  const R = input.roles.length;
  const closed = new Set(input.closedDays ?? []);
  const mk = () => Array.from({ length: 7 }, () => Array.from({ length: R }, () => new Float32Array(SLOTS)));
  const minNeed = mk();
  const idealNeed = mk();
  const defined = Array.from({ length: 7 }, () => Array.from({ length: R }, () => new Uint8Array(SLOTS)));
  for (const c of input.coverage) {
    const ri = roleIdx.get(c.role);
    if (ri === undefined) continue;
    for (const d0 of c.days) {
      if (closed.has(d0)) continue;
      eachSlot(d0, c.start, c.end, (d, s) => {
        minNeed[d][ri][s] = Math.max(minNeed[d][ri][s], c.min);
        idealNeed[d][ri][s] = Math.max(idealNeed[d][ri][s], c.ideal ?? c.min);
        defined[d][ri][s] = 1;
      });
    }
  }
  for (const x of input.extraNeeds ?? []) {
    const ri = roleIdx.get(x.role);
    if (ri === undefined) continue;
    for (let s = Math.floor(x.start / SLOT); s < Math.ceil(x.end / SLOT); s++) {
      minNeed[x.day][ri][s] += x.add;
      idealNeed[x.day][ri][s] = Math.max(idealNeed[x.day][ri][s], minNeed[x.day][ri][s]);
      defined[x.day][ri][s] = 1;
    }
  }
  const unavailable = new Set<string>();
  for (const e of emps) for (const d of e.unavailableWeekdays) unavailable.add(`${e.id}|${d}`);
  for (const u of input.unavailability) {
    const d = input.dates.indexOf(u.date);
    if (d >= 0) unavailable.add(`${u.employeeId}|${d}`);
  }
  const fixo = new Set<string>();
  const naoFolga = new Set<string>();
  for (const e of emps) {
    for (let d = 0; d < 7; d++) {
      if (closed.has(d)) continue;
      const m = marca(input, e, d);
      const k = `${e.id}|${d}`;
      if (m === 'F') fixo.add(k);
      else if (m === 'T' || (input.noOffDays ?? []).includes(d)) naoFolga.add(k);
    }
  }
  return { input, emps, empIndex, tpl, roleIdx, roleName, minNeed, idealNeed, defined, unavailable, closed, fixo, naoFolga, baseline, stabilityWeight };
}

/** Folga combinada da pessoa nesse dia, na semana A ou B. */
export function marca(input: ScheduleInput, e: Employee, d: number): Marca {
  const p = e.padrao;
  if (!p) return '';
  const row = input.semana === 'b' && p.b ? p.b : p.a;
  return row?.[d] ?? '';
}

export function isLawEmployee(e: Employee) {
  return e.kind === 'clt' || e.kind === 'meio' || e.kind === 'aprendiz';
}

export function weekLimit(e: Employee, ctx: Ctx | ScheduleInput): number {
  const law = 'input' in ctx ? ctx.input.law : ctx.law;
  return e.contractHours > 0 ? Math.min(law.maxWeek, e.contractHours) : law.maxWeek;
}

/** Regras que dependem só da célula (usadas também para gerar candidatos). */
export function cellProblems(ctx: Ctx, e: Employee, d: number, t: ShiftTemplate, role: string | undefined): Violation[] {
  const law = ctx.input.law;
  const out: Violation[] = [];
  const who = e.name;
  const day = DAYS_LONG[d];
  if (ctx.closed.has(d)) out.push({ code: 'LOJA_FECHADA', severity: 'erro', day: d, employeeId: e.id, message: `A loja fica fechada na ${day}.` });
  if (!t.days.includes(d)) out.push({ code: 'TURNO_DIA', severity: 'erro', day: d, employeeId: e.id, message: `O turno ${hm(t.start)}–${hm(t.end)} não existe na ${day}.` });
  if (!role || !e.roles.includes(role))
    out.push({ code: 'FUNCAO', severity: 'erro', day: d, employeeId: e.id, message: `${who} não está cadastrado(a) para ${ctx.roleName.get(role ?? '') ?? 'essa função'}.` });
  if (ctx.unavailable.has(`${e.id}|${d}`)) out.push({ code: 'INDISPONIVEL', severity: 'erro', day: d, employeeId: e.id, message: `${who} não pode trabalhar na ${day}.` });
  if (ctx.fixo.has(`${e.id}|${d}`)) out.push({ code: 'FOLGA_FIXA', severity: 'erro', day: d, employeeId: e.id, message: `${who} tem folga fixa na ${day}.` });
  if (e.kind === 'dono') return out;
  const h = workHours(t);
  if (h > law.maxDay + law.maxExtraDay)
    out.push({ code: 'MAX_DIA', severity: 'erro', day: d, employeeId: e.id, message: `${who} faria ${fmtHours(h)} na ${day}. O máximo é ${law.maxDay}h + ${law.maxExtraDay}h extras.` });
  if (e.minor) {
    if (h > law.minorMaxDay)
      out.push({ code: 'MENOR', severity: 'erro', day: d, employeeId: e.id, message: `${who} é menor de idade: no máximo ${law.minorMaxDay}h por dia.` });
    if (t.start + span(t) > law.minorNightFrom || t.start < law.minorNightTo)
      out.push({ code: 'MENOR', severity: 'erro', day: d, employeeId: e.id, message: `${who} é menor de idade: não pode trabalhar à noite (depois das ${hm(law.minorNightFrom)}).` });
  }
  return out;
}

function covers(ctx: Ctx, cell: Cell): ShiftTemplate | undefined {
  return cell.t ? ctx.tpl.get(cell.t) : undefined;
}

/**
 * Avalia a escala inteira. Devolve o custo; se `out` vier, preenche as violações em português.
 */
export function evaluate(ctx: Ctx, grid: Grid, out?: Violation[]): number {
  const { input, emps } = ctx;
  const law = input.law;
  const R = input.roles.length;
  let cost = 0;
  const cov = Array.from({ length: 7 }, () => Array.from({ length: R }, () => new Float32Array(SLOTS)));
  const offByDay: Set<string>[] = Array.from({ length: 7 }, () => new Set());

  for (const e of emps) {
    const cells = grid[e.id];
    if (!cells) continue;
    const lawEmp = isLawEmployee(e);
    let worked = 0;
    let hours = 0;
    let extraHours = 0;
    let lastEnd: number | null = input.prev?.lastEnd[e.id] ?? null;
    const offDays: number[] = [];
    for (let d = 0; d < 7; d++) {
      const cell = cells[d];
      const t = covers(ctx, cell);
      if (!t) {
        offDays.push(d);
        offByDay[d].add(e.id);
        continue;
      }
      worked++;
      const h = workHours(t);
      if (cell.o === 'extra') extraHours += h;
      else hours += h;
      // regras da célula
      const probs = cellProblems(ctx, e, d, t, cell.r);
      if (probs.length) {
        cost += W.HARD * probs.length;
        if (out) out.push(...probs);
      }
      if (e.kind !== 'dono' && h > law.maxDay) cost += W.OVER_NORMAL_DAY;
      // interjornada
      if (e.kind !== 'dono' && lastEnd !== null) {
        const gap = d * 1440 + t.start - lastEnd;
        if (gap < law.interjornadaH * 60) {
          cost += W.LAW + (law.interjornadaH * 60 - gap) * 5;
          if (out)
            out.push({
              code: 'INTERJORNADA',
              severity: 'erro',
              day: d,
              employeeId: e.id,
              message: `${e.name} sairia às ${hm(((lastEnd % 1440) + 1440) % 1440)} e voltaria às ${hm(t.start)} na ${DAYS_LONG[d]}: menos de ${law.interjornadaH}h de descanso.`,
            });
        }
      }
      lastEnd = d * 1440 + t.start + span(t);
      if (e.preferOffWeekdays.includes(d)) cost += W.PREFER_OFF;
      if (e.kind === 'dono') cost += W.OWNER_SHIFT;
      // cobertura
      const ri = cell.r ? ctx.roleIdx.get(cell.r) : undefined;
      if (ri !== undefined) {
        eachSlot(d, t.start, t.end, (dd, s) => cov[dd][ri][s]++);
      }
    }

    if (lawEmp) {
      const off = 7 - worked;
      if (off < law.daysOff) {
        cost += W.LAW * (law.daysOff - off);
        if (out)
          out.push({
            code: 'FOLGAS',
            severity: 'erro',
            employeeId: e.id,
            message: `${e.name} teria ${off} folga${off === 1 ? '' : 's'} na semana. A escala ${law.regime} pede ${law.daysOff}.`,
          });
      }
      // dias em que não pode folgar (sábado para todos, ou combinado da pessoa)
      for (let d = 0; d < 7; d++) {
        if (!ctx.naoFolga.has(`${e.id}|${d}`) || cells[d]?.t || ctx.unavailable.has(`${e.id}|${d}`)) continue;
        cost += W.LAW;
        if (out) {
          const geral = (input.noOffDays ?? []).includes(d) && marca(input, e, d) !== 'T';
          out.push({
            code: 'FOLGA_PROIBIDA',
            severity: 'erro',
            day: d,
            employeeId: e.id,
            message: geral ? `${e.name} está de folga na ${DAYS_LONG[d]}, e na ${DAYS_LONG[d]} ninguém folga.` : `${e.name} está de folga na ${DAYS_LONG[d]}, mas o combinado é trabalhar nesse dia.`,
          });
        }
      }
      if (e.kind === 'clt' && e.contractHours > 0) {
        const open = 7 - (ctx.input.closedDays?.length ?? 0);
        const fechado = ctx.input.closedDays ?? [];
        const ausente = new Set(e.unavailableWeekdays.filter((d) => !fechado.includes(d)));
        for (const u of ctx.input.unavailability) {
          const d = ctx.input.dates.indexOf(u.date);
          if (u.employeeId === e.id && d >= 0 && !fechado.includes(d)) ausente.add(d);
        }
        const blocked = ausente.size;
        const target = Math.max(0, Math.min(7 - law.daysOff, open) - blocked); // férias e atestado contam como dia cumprido
        const menorTurno = Math.min(...input.templates.map((x) => workHours(x)).filter((x) => x > 0), 99);
        if (worked < target && hours + menorTurno <= weekLimit(e, ctx) + 1e-6) {
          cost += W.MISSING_DAY * (target - worked);
          if (out)
            out.push({
              code: 'FOLGAS',
              severity: 'alerta',
              employeeId: e.id,
              message: `${e.name} trabalharia só ${worked} dia${worked === 1 ? '' : 's'}. A escala ${law.regime} pede ${target}.`,
            });
        }
      }
      const limit = weekLimit(e, ctx);
      if (hours > limit + 1e-6) {
        cost += W.LAW + (hours - limit) * 1000;
        if (out)
          out.push({
            code: 'MAX_SEMANA',
            severity: 'erro',
            employeeId: e.id,
            message: `${e.name} ficaria com ${fmtHours(hours)} na semana. O máximo é ${fmtHours(limit)}.`,
          });
      } else if (hours + extraHours > limit + 1e-6) {
        cost += W.EXTRA_HOUR * (hours + extraHours - limit);
        if (out)
          out.push({
            code: 'HORA_EXTRA',
            severity: 'alerta',
            employeeId: e.id,
            message: `${e.name} terá ${fmtHours(hours + extraHours - limit)} de hora extra nesta semana.`,
          });
      }
      const streak = input.prev?.sundayStreak[e.id] ?? e.sundayStreak;
      if (cells[6]?.t && streak >= law.sundayEveryN - 1) {
        cost += W.HARD;
        if (out)
          out.push({
            code: 'DOMINGO',
            severity: 'erro',
            day: 6,
            employeeId: e.id,
            message: `${e.name} trabalharia o ${streak + 1}º domingo seguido. A regra pede folga em 1 domingo a cada ${law.sundayEveryN} semanas.`,
          });
      }
      if (law.consecutiveOffPreferred && law.daysOff >= 2 && offDays.length >= 2) {
        let adjacent = false;
        for (let k = 1; k < offDays.length; k++) if (offDays[k] - offDays[k - 1] === 1) adjacent = true;
        if (!adjacent) cost += W.SPLIT_OFF;
      }
      if (cells[5]?.t && cells[6]?.t) cost += W.WEEKEND_BOTH;
    }
  }

  // regras personalizadas
  for (const r of input.custom) {
    if (!r.active || r.kind !== 'naoFolgarJuntos') continue;
    for (let d = 0; d < 7; d++) {
      if (ctx.closed.has(d)) continue;
      if (offByDay[d].has(r.a) && offByDay[d].has(r.b)) {
        cost += r.hard ? W.HARD : W.SOFT_RULE;
        if (out) {
          const a = emps[ctx.empIndex.get(r.a) ?? -1]?.name ?? '?';
          const b = emps[ctx.empIndex.get(r.b) ?? -1]?.name ?? '?';
          out.push({ code: 'FOLGA_JUNTOS', severity: r.hard ? 'erro' : 'alerta', day: d, message: `${a} e ${b} folgariam juntos na ${DAYS_LONG[d]}.` });
        }
      }
    }
  }

  // cobertura
  for (let d = 0; d < 7; d++) {
    for (let ri = 0; ri < R; ri++) {
      const c = cov[d][ri];
      const mn = ctx.minNeed[d][ri];
      const id = ctx.idealNeed[d][ri];
      const def = ctx.defined[d][ri];
      let runStart = -1;
      let runMin = 99;
      let runNeed = 0;
      let idealStart = -1;
      let idealMin = 99;
      let idealNeedV = 0;
      for (let s = 0; s <= SLOTS; s++) {
        const inRange = s < SLOTS;
        const have = inRange ? c[s] : 0;
        const need = inRange ? mn[s] : 0;
        const ideal = inRange ? id[s] : 0;
        const missing = inRange && have < need;
        if (inRange) {
          if (missing) cost += W.COVER_MISSING * (need - have);
          else if (have < ideal) cost += W.BELOW_IDEAL * (ideal - have);
          const cap = def[s] ? Math.max(ideal, need) : 0;
          if (have > cap) cost += W.SURPLUS * (have - cap);
        }
        if (!out) continue;
        // agrupa trechos com falta
        if (missing && runStart < 0) {
          runStart = s;
          runMin = have;
          runNeed = need;
        } else if (missing) {
          runMin = Math.min(runMin, have);
          runNeed = Math.max(runNeed, need);
        }
        if (!missing && runStart >= 0) {
          const role = ctx.input.roles[ri];
          const name = role.name.trim().toLowerCase();
          out.push({
            code: 'COBERTURA',
            severity: 'erro',
            day: d,
            role: role.id,
            start: runStart * SLOT,
            end: s * SLOT,
            message: `${DAYS_TITLE[d]}, das ${hm(runStart * SLOT)} às ${hm(s * SLOT)} · ${runMin === 0 ? 'Ninguém' : `Só ${runMin} pessoa${runMin === 1 ? '' : 's'}`} no ${name} (mín. ${runNeed}).`,
          });
          runStart = -1;
        }
        const below = inRange && !missing && have < ideal;
        if (below && idealStart < 0) {
          idealStart = s;
          idealMin = have;
          idealNeedV = ideal;
        } else if (below) idealMin = Math.min(idealMin, have);
        if (!below && idealStart >= 0) {
          const role = ctx.input.roles[ri];
          out.push({
            code: 'ABAIXO_IDEAL',
            severity: 'alerta',
            day: d,
            role: role.id,
            start: idealStart * SLOT,
            end: s * SLOT,
            message: `${DAYS_TITLE[d]}, das ${hm(idealStart * SLOT)} às ${hm(s * SLOT)} · ${idealMin} no ${role.name.trim().toLowerCase()}, o ideal é ${idealNeedV}.`,
          });
          idealStart = -1;
        }
      }
    }
  }

  // estabilidade (para "corrigir" mexendo o mínimo)
  if (ctx.baseline && ctx.stabilityWeight) {
    for (const e of emps) {
      const a = grid[e.id];
      const b = ctx.baseline[e.id];
      if (!a || !b) continue;
      for (let d = 0; d < 7; d++) if (a[d].t !== b[d]?.t || (a[d].t && a[d].r !== b[d]?.r)) cost += ctx.stabilityWeight;
    }
  }
  return cost;
}

export function coverageCounts(ctx: Ctx, grid: Grid) {
  const R = ctx.input.roles.length;
  const cov = Array.from({ length: 7 }, () => Array.from({ length: R }, () => new Float32Array(SLOTS)));
  for (const e of ctx.emps) {
    const cells = grid[e.id];
    if (!cells) continue;
    for (let d = 0; d < 7; d++) {
      const t = cells[d]?.t ? ctx.tpl.get(cells[d].t!) : undefined;
      const ri = cells[d]?.r ? ctx.roleIdx.get(cells[d].r!) : undefined;
      if (!t || ri === undefined) continue;
      eachSlot(d, t.start, t.end, (dd, s) => cov[dd][ri][s]++);
    }
  }
  return cov;
}
