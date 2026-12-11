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
  MISSING_DAY: 400000, // CLT com mais folgas do que o regime (5x2 = exatamente 2 folgas)
  FOLGA_SEGUIDA: 10000, // as 2 folgas não podem ser em dias seguidos
  ACIMA: 6000, // por pessoa acima do máximo a cada 30 min
  TROCA_EXTRA: 400000, // mais de uma pessoa da mesma função trocando de turno na semana: uma por vez
  TROCA_FORA_DA_VEZ: 3000, // quem troca de turno não é a da vez (revezamento semanal)
  SPREAD: 300, // por par de colegas da mesma turma folgando no mesmo dia
  OUTRO_TURNO: 20000, // fora do turno da pessoa: só quando ajuda muito (lei ou cobrir um buraco grande, ex.: sábado de manhã antes do domingo)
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
  maxCap: Float32Array[][]; // [dia][função] → no máximo (99 = sem limite)
  defined: Uint8Array[][]; // existe regra de cobertura nesse slot
  unavailable: Set<string>; // `${empId}|${dia}`
  closed: Set<number>;
  fixo: Set<string>; // `${empId}|${dia}`: folga fixa combinada
  naoFolga: Set<string>; // `${empId}|${dia}`: dia em que a pessoa não pode folgar
  opcoes: Map<string, { t: string; r: string; fora?: boolean }[]>; // `${empId}|${dia}` → turnos possíveis (fora = fora do turno da pessoa)
  turma: Map<string, string>; // empId → função + turno (quem reveza folga entre si)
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
  const maxCap = mk();
  for (const a of maxCap) for (const b of a) b.fill(99);
  const defined = Array.from({ length: 7 }, () => Array.from({ length: R }, () => new Uint8Array(SLOTS)));
  for (const c of input.coverage) {
    const ri = roleIdx.get(c.role);
    if (ri === undefined) continue;
    for (const d0 of c.days) {
      if (closed.has(d0)) continue;
      eachSlot(d0, c.start, c.end, (d, s) => {
        minNeed[d][ri][s] = Math.max(minNeed[d][ri][s], c.min);
        idealNeed[d][ri][s] = Math.max(idealNeed[d][ri][s], c.ideal ?? c.min);
        if (c.max !== undefined) maxCap[d][ri][s] = Math.min(maxCap[d][ri][s], c.max);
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
      else if (m || (input.noOffDays ?? []).includes(d)) naoFolga.add(k);
    }
  }
  const ctx: Ctx = {
    input,
    emps,
    empIndex,
    tpl,
    roleIdx,
    roleName,
    maxCap,
    minNeed,
    idealNeed,
    defined,
    unavailable,
    closed,
    fixo,
    naoFolga,
    opcoes: new Map(),
    turma: new Map(),
    baseline,
    stabilityWeight,
  };
  for (const e of emps) {
    ctx.turma.set(e.id, `${e.roles[0] ?? ''}|${e.turno ?? ''}`);
    const domingoBloq = isLawEmployee(e) && (input.prev?.sundayStreak[e.id] ?? e.sundayStreak) >= input.law.sundayEveryN - 1;
    for (let d = 0; d < 7; d++) {
      const list: { t: string; r: string; fora?: boolean }[] = [];
      const t0 = e.turno ? input.templates.find((x) => x.id === e.turno) : undefined;
      if (!closed.has(d) && !(d === 6 && domingoBloq)) {
        // o turno dela não existe nesse dia (ex.: domingo à tarde fechado): trabalha no turno da função que cabe, sem custo
        const livre = !t0 || !e.roles.some((r) => cabe(ctx, e, d, t0, r));
        const combinado = input.templates.find((x) => x.id === marca(input, e, d)); // turno combinado só nesse dia
        if (combinado) {
          for (const r of e.roles) if (cellProblems(ctx, e, d, combinado, r).length === 0) list.push({ t: combinado.id, r });
        } else
          for (const t of input.templates)
            for (const r of e.roles)
              if (cabe(ctx, e, d, t, r) && cellProblems(ctx, e, d, t, r).length === 0) list.push(livre || t.id === t0!.id ? { t: t.id, r } : { t: t.id, r, fora: true });
      }
      ctx.opcoes.set(`${e.id}|${d}`, list);
    }
  }
  // Dia trocado: se uma turma tem trabalho combinado no dia seguinte e, pela lei (descanso entre turnos),
  // não pode fazer o turno dela na véspera (ex.: a tarde trabalha domingo cedo, não pode fechar no sábado),
  // nessa véspera as turmas da mesma função trocam de turno sem custo.
  const descanso = input.law.interjornadaH * 60;
  const trocado = new Set<string>(); // `${função}|${dia}`
  for (const e of emps) {
    const t0 = e.turno ? tpl.get(e.turno) : undefined;
    if (!t0) continue;
    for (let d = 0; d < 6; d++) {
      if (!ctx.naoFolga.has(`${e.id}|${d + 1}`)) continue;
      const amanha = ctx.opcoes.get(`${e.id}|${d + 1}`) ?? [];
      if (!amanha.length) continue;
      const fim = t0.end > t0.start ? t0.end : t0.end + 1440;
      if (amanha.every((o) => 1440 + (tpl.get(o.t)?.start ?? 0) - fim < descanso)) trocado.add(`${e.roles[0]}|${d}`);
    }
  }
  if (trocado.size)
    for (const e of emps)
      for (let d = 0; d < 6; d++)
        if (trocado.has(`${e.roles[0]}|${d}`))
          ctx.opcoes.set(
            `${e.id}|${d}`,
            (ctx.opcoes.get(`${e.id}|${d}`) ?? []).map((o) => ({ t: o.t, r: o.r })),
          );
  return ctx;
}

/** Fração do turno (em meias horas) que cai onde `ok` diz. */
function fracao(d: number, t: ShiftTemplate, ok: (dd: number, s: number) => boolean): number {
  let dentro = 0;
  let total = 0;
  eachSlot(d, t.start, t.end, (dd, s) => {
    total++;
    if (ok(dd, s)) dentro++;
  });
  return total ? dentro / total : 0;
}

/**
 * O turno faz sentido para a pessoa nesse dia?
 * - cai no horário que a função precisa (balconista não vai para a madrugada), ou
 * - é o turno fixo da pessoa e cai no horário em que a loja está aberta (domingo à tarde fechado = folga).
 */
export function cabe(ctx: Ctx, e: Employee, d: number, t: ShiftTemplate, r: string): boolean {
  const ri = ctx.roleIdx.get(r);
  const temMinimo = ri !== undefined && ctx.defined.some((day) => day[ri].some((x) => x));
  if (temMinimo && fracao(d, t, (dd, s) => !!ctx.defined[dd][ri!][s]) >= 0.5) return true;
  const ab = ctx.input.opening;
  const aberto = () => {
    if (!ab?.length) return true;
    const o = ab.find((x) => x.day === d);
    if (!o || o.closed) return false;
    const fim = o.close > o.open ? o.close : o.close + 1440;
    // turno que passa da meia-noite: o pedaço da madrugada conta pelo dia em que começou
    return (
      fracao(d, t, (dd, s) => {
        const m = dd === d ? s * SLOT : s * SLOT + 1440;
        return m >= o.open && m < fim;
      }) >= 0.5
    );
  };
  if (e.turno === t.id) return aberto();
  if (!temMinimo) return aberto();
  return false;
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
  if (ctx.closed.has(d))
    out.push({
      code: 'LOJA_FECHADA',
      severity: 'erro',
      day: d,
      employeeId: e.id,
      message: `A loja fica fechada na ${day}.`,
    });
  if (!t.days.includes(d))
    out.push({
      code: 'TURNO_DIA',
      severity: 'erro',
      day: d,
      employeeId: e.id,
      message: `O turno ${hm(t.start)}–${hm(t.end)} não existe na ${day}.`,
    });
  if (!role || !e.roles.includes(role))
    out.push({
      code: 'FUNCAO',
      severity: 'erro',
      day: d,
      employeeId: e.id,
      message: `${who} não está cadastrado(a) para ${ctx.roleName.get(role ?? '') ?? 'essa função'}.`,
    });
  if (ctx.unavailable.has(`${e.id}|${d}`))
    out.push({
      code: 'INDISPONIVEL',
      severity: 'erro',
      day: d,
      employeeId: e.id,
      message: `${who} não pode trabalhar na ${day}.`,
    });
  if (ctx.fixo.has(`${e.id}|${d}`))
    out.push({
      code: 'FOLGA_FIXA',
      severity: 'erro',
      day: d,
      employeeId: e.id,
      message: `${who} tem folga fixa na ${day}.`,
    });
  if (e.kind === 'dono') return out;
  const h = workHours(t);
  if (h > law.maxDay + law.maxExtraDay)
    out.push({
      code: 'MAX_DIA',
      severity: 'erro',
      day: d,
      employeeId: e.id,
      message: `${who} faria ${fmtHours(h)} na ${day}. O máximo é ${law.maxDay}h + ${law.maxExtraDay}h extras.`,
    });
  if (e.minor) {
    if (h > law.minorMaxDay)
      out.push({
        code: 'MENOR',
        severity: 'erro',
        day: d,
        employeeId: e.id,
        message: `${who} é menor de idade: no máximo ${law.minorMaxDay}h por dia.`,
      });
    if (t.start + span(t) > law.minorNightFrom || t.start < law.minorNightTo)
      out.push({
        code: 'MENOR',
        severity: 'erro',
        day: d,
        employeeId: e.id,
        message: `${who} é menor de idade: não pode trabalhar à noite (depois das ${hm(law.minorNightFrom)}).`,
      });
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
  const trocas = new Map<string, Set<string>>(); // função → quem trabalhou fora do turno nesta semana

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
      if (e.turno && cell.t !== e.turno && ctx.opcoes.get(`${e.id}|${d}`)?.some((o) => o.t === cell.t && o.fora)) {
        cost += W.OUTRO_TURNO;
        const quem = trocas.get(cell.r ?? '') ?? new Set<string>();
        quem.add(e.id);
        trocas.set(cell.r ?? '', quem);
      }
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
          const geral = (input.noOffDays ?? []).includes(d) && !marca(input, e, d);
          out.push({
            code: 'FOLGA_PROIBIDA',
            severity: 'erro',
            day: d,
            employeeId: e.id,
            message: geral
              ? `${e.name} está de folga na ${DAYS_LONG[d]}, e na ${DAYS_LONG[d]} ninguém folga.`
              : `${e.name} está de folga na ${DAYS_LONG[d]}, mas o combinado é trabalhar nesse dia.`,
          });
        }
      }
      if (e.kind === 'clt' && e.contractHours > 0) {
        // 5x2: trabalha exatamente 5 dias (férias e atestado contam como dia cumprido)
        let ausente = 0;
        let possiveis = 0;
        let menorTurno = 99;
        for (let d = 0; d < 7; d++) {
          if (ctx.closed.has(d)) continue;
          if (ctx.unavailable.has(`${e.id}|${d}`) && !e.unavailableWeekdays.includes(d)) ausente++;
          const op = ctx.opcoes.get(`${e.id}|${d}`) ?? [];
          if (op.length) possiveis++;
          for (const o of op) menorTurno = Math.min(menorTurno, workHours(ctx.tpl.get(o.t)!));
        }
        const target = Math.max(0, Math.min(7 - law.daysOff - ausente, possiveis));
        if (worked < target && hours + menorTurno <= weekLimit(e, ctx) + 1e-6) {
          cost += W.MISSING_DAY * (target - worked);
          if (out)
            out.push({
              code: 'FOLGAS',
              severity: 'erro',
              employeeId: e.id,
              message: `${e.name} ficaria com ${7 - worked} folgas. A escala ${law.regime} pede ${law.daysOff}.`,
            });
        }
        // as folgas não podem ser em dias seguidos (a não ser que as duas sejam combinadas ou forçadas)
        const forcada = (d: number) => ctx.fixo.has(`${e.id}|${d}`) || !ctx.opcoes.get(`${e.id}|${d}`)?.length;
        for (let d = 0; d < 6; d++) {
          if (cells[d]?.t || cells[d + 1]?.t || ctx.closed.has(d) || ctx.closed.has(d + 1)) continue;
          if (input.unavailability.some((u) => u.employeeId === e.id && (u.date === input.dates[d] || u.date === input.dates[d + 1]))) continue;
          if (forcada(d) && forcada(d + 1)) continue;
          // sábado e domingo juntos pode, quando o domingo (ou o sábado) é folga combinada (ex.: domingo da turma)
          if (d === 5 && (ctx.fixo.has(`${e.id}|5`) || ctx.fixo.has(`${e.id}|6`))) continue;
          cost += W.FOLGA_SEGUIDA;
          if (out)
            out.push({
              code: 'FOLGA_SEGUIDA',
              severity: 'erro',
              day: d,
              employeeId: e.id,
              message: `${e.name} folgaria seguido (${DAYS_LONG[d]} e ${DAYS_LONG[d + 1]}). As folgas não podem ser em dias seguidos.`,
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
        cost += W.LAW;
        if (out)
          out.push({
            code: 'DOMINGO',
            severity: 'erro',
            day: 6,
            employeeId: e.id,
            message: `${e.name} trabalharia o ${streak + 1}º domingo seguido. A regra pede folga em 1 domingo a cada ${law.sundayEveryN} semanas.`,
          });
      }
      if (cells[5]?.t && cells[6]?.t) cost += W.WEEKEND_BOTH;
    }
  }

  // troca de turno: uma pessoa por vez, revezando a cada semana
  for (const [role, quem] of trocas) {
    if (quem.size > 1) cost += W.TROCA_EXTRA * (quem.size - 1);
    const fila = emps
      .filter((e) => e.roles[0] === role && e.turno)
      .map((e) => e.id)
      .sort();
    if (fila.length) {
      const vez = fila[(((input.semanaN ?? 0) % fila.length) + fila.length) % fila.length];
      for (const id of quem) if (id !== vez) cost += W.TROCA_FORA_DA_VEZ;
    }
  }

  // colegas da mesma turma (função + turno) não folgam no mesmo dia: as folgas revezam entre eles
  const porTurma = new Map<string, number[]>();
  for (const e of emps) {
    if (!isLawEmployee(e) || !grid[e.id]) continue;
    const k = ctx.turma.get(e.id)!;
    const arr = porTurma.get(k) ?? [0, 0, 0, 0, 0, 0, 0];
    for (let d = 0; d < 7; d++) if (!grid[e.id][d]?.t && !ctx.closed.has(d) && (ctx.opcoes.get(`${e.id}|${d}`)?.length ?? 0) > 0) arr[d]++;
    porTurma.set(k, arr);
  }
  for (const arr of porTurma.values()) for (const c of arr) if (c > 1) cost += (W.SPREAD * c * (c - 1)) / 2;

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
          out.push({
            code: 'FOLGA_JUNTOS',
            severity: r.hard ? 'erro' : 'alerta',
            day: d,
            message: `${a} e ${b} folgariam juntos na ${DAYS_LONG[d]}.`,
          });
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
          // a falta cresce mais que linear: melhor faltar 1 em dois dias do que 2 num dia só
          if (missing)
            cost += ((W.COVER_MISSING * (need - have) * (need - have + 1)) / 2) * (d === 6 ? 1.5 : 1); // domingo pesa mais: só uma turma cobre
          else if (have < ideal) cost += W.BELOW_IDEAL * (ideal - have);
          const teto = ctx.maxCap[d][ri][s];
          if (have > teto) cost += W.ACIMA * (have - teto);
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
