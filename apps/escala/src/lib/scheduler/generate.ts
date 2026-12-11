import { cellProblems, evaluate, isLawEmployee, prepare, weekLimit, type Ctx } from './evaluate';
import { SLOT, eachSlot, hm, span, workHours } from './time';
import type { Cell, Grid, ScheduleInput, ScheduleResult, Violation } from './types';

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function emptyGrid(input: ScheduleInput): Grid {
  const g: Grid = {};
  for (const e of input.employees) g[e.id] = Array.from({ length: 7 }, () => ({ t: null }));
  return g;
}

export function cloneGrid(g: Grid): Grid {
  const out: Grid = {};
  for (const k of Object.keys(g)) out[k] = g[k].map((c) => ({ ...c }));
  return out;
}

export function validateSchedule(input: ScheduleInput, grid: Grid): Violation[] {
  const ctx = prepare(input);
  const out: Violation[] = [];
  evaluate(ctx, normalize(input, grid), out);
  return dedupe(out);
}

function dedupe(v: Violation[]): Violation[] {
  const seen = new Set<string>();
  return v.filter((x) => {
    const k = `${x.code}|${x.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Garante uma linha de 7 células para cada funcionário. */
export function normalize(input: ScheduleInput, grid: Grid | undefined): Grid {
  const g: Grid = {};
  for (const e of input.employees) {
    const row = grid?.[e.id];
    g[e.id] = Array.from({ length: 7 }, (_, d) => (row?.[d] ? { ...row[d] } : { t: null }));
  }
  return g;
}

type Cand = { t: string | null; r?: string; fora?: boolean };

export interface GenerateOptions {
  seed?: number;
  iterations?: number;
  timeBudgetMs?: number;
  /** Escala atual: células travadas são mantidas; com stabilityWeight, mexe o mínimo. */
  current?: Grid;
  stabilityWeight?: number;
  /** quantas vezes tentar de novo (outra semente) se sobrar problema que não é falta de gente */
  retries?: number;
}

/**
 * Gera a escala: montagem gulosa pelas faixas mais difíceis + melhoria por simulated annealing.
 * Determinístico para a mesma entrada e semente.
 */
export function generateSchedule(input: ScheduleInput, opts: GenerateOptions = {}): ScheduleResult {
  const temErro = (r: ScheduleResult) => r.violations.some((v) => v.severity === 'erro' && v.code !== 'COBERTURA');
  let best = generateOnce(input, opts);
  const tentativas = opts.retries ?? 3;
  for (let k = 1; k <= tentativas && temErro(best); k++) {
    const r = generateOnce(input, { ...opts, seed: (opts.seed ?? 1) * 101 + k, timeBudgetMs: Math.min(opts.timeBudgetMs ?? 2500, 1500) });
    if (r.cost < best.cost) best = r;
  }
  return best;
}

function generateOnce(input: ScheduleInput, opts: GenerateOptions = {}): ScheduleResult {
  const t0 = Date.now();
  const seed = opts.seed ?? 1;
  const current = opts.current ? normalize(input, opts.current) : undefined;
  const ctx = prepare(input, current, opts.stabilityWeight ?? 0);
  const rand = mulberry32(seed * 2654435761);
  const emps = ctx.emps;

  // células que o motor pode mexer
  const mutable: boolean[][] = emps.map((e) =>
    Array.from({ length: 7 }, (_, d) => {
      if (e.kind === 'intermitente') return false; // só entra por "chamar extra" ou manual
      const c = current?.[e.id]?.[d];
      return !(c?.lock || c?.o === 'extra');
    }),
  );

  // candidatos válidos por célula (regras que dependem só da célula)
  const cands: Cand[][][] = emps.map((e) =>
    Array.from({ length: 7 }, (_, d) => {
      const list: Cand[] = [{ t: null }, ...(ctx.opcoes.get(`${e.id}|${d}`) ?? [])];
      return list;
    }),
  );

  const grid: Grid = current ? cloneGrid(current) : emptyGrid(input);
  for (const e of input.employees) if (!grid[e.id]) grid[e.id] = Array.from({ length: 7 }, () => ({ t: null }));

  if (!current || !opts.stabilityWeight) {
    // começa do zero (mantendo travados e extras)
    emps.forEach((e, i) => {
      for (let d = 0; d < 7; d++) if (mutable[i][d]) grid[e.id][d] = { t: null };
    });
    greedy(ctx, grid, mutable, cands, rand);
    fillNoOff(ctx, grid, mutable, cands);
  }

  const set = (i: number, d: number, c: Cand) => {
    grid[emps[i].id][d] = c.t ? { t: c.t, r: c.r, o: 'auto' } : { t: null };
  };

  let cur = evaluate(ctx, grid);
  let best = cur;
  let bestGrid = cloneGrid(grid);
  const iterations = opts.iterations ?? 40000;
  const budget = opts.timeBudgetMs ?? 2500;
  const T0 = 3000;
  const T1 = 0.5;
  const cells: [number, number][] = [];
  emps.forEach((_, i) => {
    for (let d = 0; d < 7; d++) if (mutable[i][d] && cands[i][d].length > 1) cells.push([i, d]);
  });
  if (cells.length === 0) return finish();

  for (let it = 0; it < iterations; it++) {
    if ((it & 1023) === 0 && Date.now() - t0 > budget) break;
    if (best === 0) break;
    const T = T0 * Math.pow(T1 / T0, it / iterations);
    const mv = rand();
    const undo: [number, number, Cell][] = [];
    if (mv < 0.12) {
      // muda a folga de dia e acerta o turno dos dias de trabalho em volta (11h de descanso entre um e outro)
      const [i, d] = cells[Math.floor(rand() * cells.length)];
      const row = grid[emps[i].id];
      const opts = cands[i][d].filter((c) => c.t);
      if (!opts.length) continue;
      const c = opts[Math.floor(rand() * opts.length)];
      undo.push([i, d, row[d]]);
      if (!row[d].t) {
        const trab = [0, 1, 2, 3, 4, 5, 6].filter((x) => x !== d && row[x].t && mutable[i][x]);
        if (!trab.length) continue;
        const d2 = trab[Math.floor(rand() * trab.length)];
        undo.push([i, d2, row[d2]]);
        set(i, d2, { t: null });
      }
      set(i, d, c);
      for (const dir of [-1, 1]) {
        for (let k = d + dir; k >= 0 && k < 7 && row[k].t && mutable[i][k]; k += dir) {
          const same = cands[i][k].find((x) => x.t === c.t && x.r === c.r);
          if (!same || row[k].t === c.t) break;
          undo.push([i, k, row[k]]);
          set(i, k, same);
        }
      }
    } else if (mv < 0.5) {
      const [i, d] = cells[Math.floor(rand() * cells.length)];
      const list = cands[i][d];
      const c = list[Math.floor(rand() * list.length)];
      undo.push([i, d, grid[emps[i].id][d]]);
      set(i, d, c);
    } else if (mv < 0.8) {
      // troca dois funcionários no mesmo dia
      const [i, d] = cells[Math.floor(rand() * cells.length)];
      const j = Math.floor(rand() * emps.length);
      if (j === i || !mutable[j][d]) continue;
      const a = grid[emps[i].id][d];
      const b = grid[emps[j].id][d];
      if (a.t === b.t && a.r === b.r) continue;
      const ca = fit(cands[i][d], b);
      const cb = fit(cands[j][d], a);
      if (!ca || !cb) continue;
      undo.push([i, d, a], [j, d, b]);
      set(i, d, ca);
      set(j, d, cb);
    } else {
      // move a folga: troca dois dias do mesmo funcionário
      const [i, d] = cells[Math.floor(rand() * cells.length)];
      const d2 = Math.floor(rand() * 7);
      if (d2 === d || !mutable[i][d2]) continue;
      const a = grid[emps[i].id][d];
      const b = grid[emps[i].id][d2];
      if (a.t === b.t) continue;
      const ca = fit(cands[i][d], b);
      const cb = fit(cands[i][d2], a);
      if (!ca || !cb) continue;
      undo.push([i, d, a], [i, d2, b]);
      set(i, d, ca);
      set(i, d2, cb);
    }
    const next = evaluate(ctx, grid);
    const delta = next - cur;
    if (delta <= 0 || rand() < Math.exp(-delta / T)) {
      cur = next;
      if (cur < best) {
        best = cur;
        bestGrid = cloneGrid(grid);
      }
    } else {
      for (let k = undo.length - 1; k >= 0; k--) grid[emps[undo[k][0]].id][undo[k][1]] = undo[k][2];
    }
  }
  return finish();

  function finish(): ScheduleResult {
    const out: Violation[] = [];
    const final = bestGrid ?? grid;
    polish(ctx, final, mutable, cands);
    // mantém a origem das células iguais à escala atual
    if (current) {
      for (const e of input.employees) {
        for (let d = 0; d < 7; d++) {
          const n = final[e.id]?.[d];
          const o = current[e.id]?.[d];
          if (n && o && n.t === o.t && n.r === o.r) final[e.id][d] = { ...o };
        }
      }
    }
    const plainCtx = prepare(input);
    const cost = evaluate(plainCtx, final, out);
    return { grid: final, cost, violations: dedupe(out), ms: Date.now() - t0 };
  }
}

/** Acabamento: troca dias (e turnos) de cada pessoa enquanto melhorar. Resolve o que o sorteio deixou para trás. */
function polish(ctx: Ctx, grid: Grid, mutable: boolean[][], cands: Cand[][][]) {
  let cur = evaluate(ctx, grid);
  for (let pass = 0; pass < 4; pass++) {
    let melhorou = false;
    ctx.emps.forEach((e, i) => {
      const row = grid[e.id];
      // troca dois dias
      for (let a = 0; a < 7; a++)
        for (let b = a + 1; b < 7; b++) {
          if (!mutable[i][a] || !mutable[i][b]) continue;
          const A = row[a];
          const B = row[b];
          if ((A.t ?? '') === (B.t ?? '')) continue;
          const ca = fit(cands[i][a], B);
          const cb = fit(cands[i][b], A);
          if (!ca || !cb) continue;
          row[a] = ca.t ? { t: ca.t, r: ca.r, o: 'auto' } : { t: null };
          row[b] = cb.t ? { t: cb.t, r: cb.r, o: 'auto' } : { t: null };
          const n = evaluate(ctx, grid);
          if (n < cur) {
            cur = n;
            melhorou = true;
          } else {
            row[a] = A;
            row[b] = B;
          }
        }
      // muda o turno de um dia
      for (let d = 0; d < 7; d++) {
        if (!mutable[i][d]) continue;
        const old = row[d];
        for (const c of cands[i][d]) {
          if (c.t === old.t && c.r === old.r) continue;
          row[d] = c.t ? { t: c.t, r: c.r, o: 'auto' } : { t: null };
          const n = evaluate(ctx, grid);
          if (n < cur) {
            cur = n;
            melhorou = true;
            break;
          }
          row[d] = old;
        }
      }
    });
    // duas colegas trocam folga entre si (a folga de uma vai para o dia da outra): o total de cada dia não muda
    const n = ctx.emps.length;
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const ei = ctx.emps[i];
        const ej = ctx.emps[j];
        if (ctx.turma.get(ei.id) !== ctx.turma.get(ej.id)) continue;
        const ri = grid[ei.id];
        const rj = grid[ej.id];
        for (let a = 0; a < 7; a++)
          for (let b = 0; b < 7; b++) {
            if (a === b || ri[a].t || !ri[b].t || !rj[a].t || rj[b].t) continue;
            if (!mutable[i][a] || !mutable[i][b] || !mutable[j][a] || !mutable[j][b]) continue;
            const ia = fit(cands[i][a], rj[a]);
            const jb = fit(cands[j][b], ri[b]);
            if (!ia || !jb) continue;
            const old = [ri[a], ri[b], rj[a], rj[b]];
            ri[a] = { t: ia.t, r: ia.r, o: 'auto' };
            rj[b] = { t: jb.t, r: jb.r, o: 'auto' };
            ri[b] = { t: null };
            rj[a] = { t: null };
            const v = evaluate(ctx, grid);
            if (v < cur) {
              cur = v;
              melhorou = true;
            } else [ri[a], ri[b], rj[a], rj[b]] = old;
          }
      }
    if (!melhorou) break;
  }
}

function fit(list: Cand[], want: Cell): Cand | undefined {
  if (!want.t) return list[0];
  return list.find((c) => c.t === want.t && c.r === want.r) ?? list.find((c) => c.t === want.t);
}

/** Preenche primeiro as faixas com falta, escolhendo quem tem mais folga de horas e dias. */
function greedy(ctx: Ctx, grid: Grid, mutable: boolean[][], cands: Cand[][][], rand: () => number) {
  const { input, emps } = ctx;
  const law = input.law;
  const R = input.roles.length;
  const worked = emps.map((e) => grid[e.id].filter((c) => c.t).length);
  const hours = emps.map((e) => grid[e.id].reduce((s, c) => s + (c.t ? workHours(ctx.tpl.get(c.t)!) : 0), 0));
  const maxDays = emps.map((e) => (isLawEmployee(e) ? 7 - law.daysOff : 7));
  const sundayBlocked = emps.map((e) => isLawEmployee(e) && (input.prev?.sundayStreak[e.id] ?? e.sundayStreak) >= law.sundayEveryN - 1);

  // ordem dos dias: os com mais demanda primeiro
  const order = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => sum(ctx.minNeed[b]) - sum(ctx.minNeed[a]) || a - b);
  for (const d of order) {
    const semSaida = new Set<number>(); // faixas que ninguém pode cobrir: pula e segue para as outras
    for (let guard = 0; guard < 200; guard++) {
      // cobertura atual do dia (inclui o turno da noite anterior que passa da meia-noite)
      const cov = Array.from({ length: R }, () => new Float32Array(48));
      emps.forEach((e) => {
        for (const dd of [d, (d + 6) % 7]) {
          const c = grid[e.id][dd];
          if (!c.t || !c.r) continue;
          const t = ctx.tpl.get(c.t)!;
          const ri = ctx.roleIdx.get(c.r)!;
          eachSlot(dd, t.start, t.end, (day, s) => {
            if (day === d) cov[ri][s]++;
          });
        }
      });
      // maior falta
      let bestRi = -1;
      let bestS = -1;
      let bestGap = 0;
      for (let ri = 0; ri < R; ri++)
        for (let s = 0; s < 48; s++) {
          if (semSaida.has(ri * 48 + s)) continue;
          const gap = ctx.minNeed[d][ri][s] - cov[ri][s];
          if (gap > bestGap) {
            bestGap = gap;
            bestRi = ri;
            bestS = s;
          }
        }
      if (bestRi < 0) break;
      const roleId = input.roles[bestRi].id;
      // melhor candidato
      let pick: { i: number; c: Cand; score: number } | null = null;
      emps.forEach((e, i) => {
        if (!mutable[i][d] || grid[e.id][d].t) return;
        if (worked[i] >= maxDays[i]) return;
        if (d === 6 && sundayBlocked[i]) return;
        for (const c of cands[i][d]) {
          if (!c.t || c.r !== roleId || c.fora) continue;
          const t = ctx.tpl.get(c.t)!;
          if (t.start > bestS * SLOT || t.start + span(t) <= bestS * SLOT) continue;
          const h = workHours(t);
          if (isLawEmployee(e) && hours[i] + h > weekLimit(e, ctx) + 1e-6) continue;
          // quanto do turno cai em faixas com falta
          let useful = 0;
          for (let s = Math.floor(t.start / SLOT); s < Math.min(48, Math.ceil((t.start + span(t)) / SLOT)); s++)
            if (ctx.minNeed[d][bestRi][s] > cov[bestRi][s]) useful++;
          let score = useful * 10 - worked[i] * 3 + rand();
          if (e.kind === 'dono') score -= 200;
          if (e.preferOffWeekdays.includes(d)) score -= 8;
          if (e.roles.length > 1) score -= 1; // guarda quem é versátil
          if (!pick || score > pick.score) pick = { i, c, score };
        }
      });
      if (!pick) {
        semSaida.add(bestRi * 48 + bestS);
        continue;
      }
      const p = pick as { i: number; c: Cand; score: number };
      const t = ctx.tpl.get(p.c.t!)!;
      grid[emps[p.i].id][d] = { t: p.c.t, r: p.c.r, o: 'auto' };
      worked[p.i]++;
      hours[p.i] += workHours(t);
    }
  }
}

function sum(arrs: Float32Array[]): number {
  let s = 0;
  for (const a of arrs) for (let i = 0; i < a.length; i++) s += a[i];
  return s;
}

/** Dias em que ninguém folga: coloca cada um que ainda está livre no turno que mais ajuda nesse dia. */
function fillNoOff(ctx: Ctx, grid: Grid, mutable: boolean[][], cands: Cand[][][]) {
  ctx.emps.forEach((e, i) => {
    if (!isLawEmployee(e)) return;
    const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => ctx.naoFolga.has(`${e.id}|${d}`));
    for (const d of days) {
      if (!mutable[i][d] || grid[e.id][d].t) continue;
      const todos = cands[i][d].filter((c) => c.t);
      const opts = todos.some((c) => !c.fora) ? todos.filter((c) => !c.fora) : todos;
      if (!opts.length) continue;
      // abre espaço: tira o dia trabalhado com mais gente sobrando (vira a folga da semana)
      const worked = grid[e.id].filter((c) => c.t).length;
      if (worked >= 7 - ctx.input.law.daysOff) {
        let drop = -1;
        for (let x = 0; x < 7; x++) if (x !== d && !days.includes(x) && mutable[i][x] && grid[e.id][x].t) drop = drop < 0 || x === 6 ? x : drop;
        if (drop < 0) continue;
        grid[e.id][drop] = { t: null };
      }
      const c = opts.sort((a, b) => workHours(ctx.tpl.get(b.t!)!) - workHours(ctx.tpl.get(a.t!)!))[0];
      grid[e.id][d] = { t: c.t, r: c.r, o: 'auto' };
    }
  });
}
