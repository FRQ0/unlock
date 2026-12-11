import { describe, expect, it } from 'vitest';
import { seedPadaria, seedQueiroz, seedSorveteria } from '@/lib/seed';
import { buildInput } from '@/lib/input';
import { checkSwap, generateSchedule, validateSchedule, extraCandidates } from '@/lib/scheduler';
import type { Grid, ScheduleInput } from '@/lib/scheduler';

const WEEK = '2026-12-21';
const errors = (input: ScheduleInput, g: Grid) => validateSchedule(input, g).filter((v) => v.severity === 'erro');

describe('Sorveteria do Beto', () => {
  for (const lawId of ['law-44', 'law-42', 'law-40']) {
    it(`gera escala sem problemas no perfil ${lawId}`, () => {
      const data = seedSorveteria();
      data.activeLawId = lawId;
      const input = buildInput(data, WEEK);
      const res = generateSchedule(input, { seed: 1 });
      expect(errors(input, res.grid).map((v) => v.message)).toEqual([]);
      // dono só entra se precisar: no 6x1 dá pra fechar sem ele
      if (lawId === 'law-44') expect(res.grid.beto.filter((c) => c.t).length).toBe(0);
    });
  }

  it('mudar 42h para 40h refaz a escala sem problemas', () => {
    const data = seedSorveteria();
    const input42 = buildInput(data, WEEK);
    const g42 = generateSchedule(input42, { seed: 1 }).grid;
    data.laws.find((l) => l.id === 'law-42')!.maxWeek = 40;
    const input40 = buildInput(data, WEEK);
    const res = generateSchedule(input40, { current: g42, stabilityWeight: 5, seed: 2 });
    expect(errors(input40, res.grid)).toEqual([]);
  });

  it('é determinístico com a mesma semente', () => {
    const input = buildInput(seedSorveteria(), WEEK);
    const a = generateSchedule(input, { seed: 3, timeBudgetMs: 60000 });
    const b = generateSchedule(input, { seed: 3, timeBudgetMs: 60000 });
    expect(a.grid).toEqual(b.grid);
  });

  it('acusa furo de cobertura com mensagem clara', () => {
    const data = seedSorveteria();
    const input = buildInput(data, WEEK);
    const g = generateSchedule(input, { seed: 1 }).grid;
    // tira todo mundo do turno da noite na quarta
    for (const id of Object.keys(g)) if (g[id][2].t === 't14') g[id][2] = { t: null };
    const v = errors(input, g).filter((x) => x.code === 'COBERTURA');
    expect(v.length).toBeGreaterThan(0);
    expect(v[0].message).toMatch(/Quarta, das 20h às 22h · Ninguém no balcão/);
  });

  it('acusa interjornada menor que 11h', () => {
    const data = seedSorveteria();
    data.templates.push({ id: 'cedo', start: 7 * 60, end: 15 * 60, breakMin: 60, color: 'ciano', days: [0, 1, 2, 3, 4, 5, 6] });
    const input = buildInput(data, WEEK);
    const g = generateSchedule(input, { seed: 1 }).grid;
    g.julia[0] = { t: 't14', r: 'balcao' };
    g.julia[1] = { t: 'cedo', r: 'balcao' };
    expect(errors(input, g).some((v) => v.code === 'INTERJORNADA' && v.employeeId === 'julia')).toBe(true);
  });

  it('bloqueia o 3º domingo seguido', () => {
    const data = seedSorveteria();
    data.employees.find((e) => e.id === 'caio')!.sundayStreak = 2;
    const input = buildInput(data, WEEK);
    const res = generateSchedule(input, { seed: 1 });
    expect(res.grid.caio[6].t).toBeNull();
    const g = res.grid;
    g.caio[6] = { t: 't12', r: 'balcao' };
    expect(errors(input, g).some((v) => v.code === 'DOMINGO')).toBe(true);
  });

  it('troca de folga válida passa e inválida é bloqueada com explicação', () => {
    const data = seedSorveteria();
    const input = buildInput(data, WEEK);
    const g = generateSchedule(input, { seed: 1 }).grid;
    // troca de turno no mesmo dia entre duas pessoas que trabalham: não muda cobertura
    const staff = ['julia', 'caio', 'lara', 'davi', 'nina'];
    let ok = false;
    for (const a of staff) for (const b of staff) for (let d = 0; d < 7; d++) {
      if (ok || a === b || !g[a][d].t || !g[b][d].t || g[a][d].t === g[b][d].t) continue;
      const r = checkSwap(input, g, { kind: 'turno', requesterId: a, colleagueId: b, dayA: d });
      if (r.ok) ok = true;
    }
    expect(ok).toBe(true);
    // passar o turno pra quem está de folga e já trabalha 5 dias quebra a regra de folgas
    let blocked = false;
    for (const a of staff) for (const b of staff) for (let d = 0; d < 7; d++) {
      if (blocked || a === b || !g[a][d].t || g[b][d].t) continue;
      const r = checkSwap(input, g, { kind: 'turno', requesterId: a, colleagueId: b, dayA: d });
      if (!r.ok) {
        blocked = true;
        expect(r.checks.some((c) => !c.ok)).toBe(true);
      }
    }
    expect(blocked).toBe(true);
  });

  it('intermitente aparece como opção de extra', () => {
    const data = seedSorveteria();
    const input = buildInput(data, WEEK);
    const g = generateSchedule(input, { seed: 1 }).grid;
    const c = extraCandidates(input, g, 5, 't14', 'balcao');
    expect(c.some((x) => x.id === 'bia')).toBe(true);
  });
});

describe('Padaria', () => {
  for (const lawId of ['law-44', 'law-42', 'law-40']) {
    it(`gera escala sem problemas no perfil ${lawId}`, () => {
      const data = seedPadaria();
      data.activeLawId = lawId;
      const input = buildInput(data, WEEK);
      const res = generateSchedule(input, { seed: 1, timeBudgetMs: 6000 });
      expect(errors(input, res.grid).map((v) => v.message)).toEqual([]);
    });
  }

  it('aprendiz menor nunca pega turno de 8h nem noturno', () => {
    const data = seedPadaria();
    const input = buildInput(data, WEEK);
    const res = generateSchedule(input, { seed: 1, timeBudgetMs: 6000 });
    for (const c of res.grid.joao) if (c.t) expect(['p08', 'p06d']).toContain(c.t);
  });
});

describe('Queiroz Gestão (5x2)', () => {
  it('monta a semana sem erro: 2 folgas, até 44h e cobertura completa', () => {
    const data = seedQueiroz();
    const input = buildInput(data, WEEK);
    const res = generateSchedule(input, { seed: 1 });
    const erros = validateSchedule(input, res.grid).filter((v) => v.severity === 'erro');
    expect(erros).toEqual([]);
    for (const e of data.employees) expect(res.grid[e.id].filter((c) => !c.t).length).toBe(2);
  });
});

describe('turno da noite e dias sem folga', () => {
  const base = () => {
    const d = seedQueiroz();
    d.roles = [{ id: 'noite', name: 'Padeiros noturnos' }];
    d.employees = ['A', 'B', 'C'].map((n) => ({ ...d.employees[0], id: n, name: n, roles: ['noite'] }));
    d.templates = [{ id: 'n', start: 20 * 60, end: 5 * 60, breakMin: 60, color: 'lilas', days: [0, 1, 2, 3, 4, 5, 6] }];
    d.opening = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: 0, close: 1440, closed: false }));
    d.coverage = [{ id: 'c', role: 'noite', days: [0, 1, 2, 3, 4, 5, 6], start: 20 * 60, end: 5 * 60, min: 1 }];
    return d;
  };
  it('cobre a noite inteira (20h às 5h) com 8h de trabalho por turno', () => {
    const d = base();
    const input = buildInput(d, WEEK);
    const res = generateSchedule(input, { seed: 1 });
    expect(validateSchedule(input, res.grid).filter((v) => v.severity === 'erro')).toEqual([]);
  });
  it('sábado: ninguém folga', () => {
    const d = base();
    d.noOffDays = [5];
    const input = buildInput(d, WEEK);
    const res = generateSchedule(input, { seed: 1 });
    expect(validateSchedule(input, res.grid).filter((v) => v.severity === 'erro')).toEqual([]);
    for (const e of d.employees) expect(res.grid[e.id][5].t).toBe('n');
  });
  it('folga fixa vale mais que "ninguém folga" e reveza na semana B', async () => {
    const { semanaAB } = await import('@/lib/input');
    expect(semanaAB('2026-12-07')).toBe('a');
    expect(semanaAB('2026-12-14')).toBe('b');
    expect(semanaAB('2026-11-30')).toBe('b');
    const d = base();
    d.noOffDays = [5];
    d.coverage[0].min = 0;
    d.employees[0].padrao = { a: ['', '', '', '', '', 'F', 'F'], b: ['F', '', '', '', '', 'F', 'T'] };
    d.employees[1].padrao = { a: ['', '', 'F', '', '', '', ''] };
    for (const [ws, sem] of [
      ['2026-12-21', 'a'],
      ['2026-12-28', 'b'],
    ] as const) {
      const input = buildInput(d, ws);
      expect(input.semana).toBe(sem);
      const res = generateSchedule(input, { seed: 1 });
      expect(validateSchedule(input, res.grid).filter((v) => v.severity === 'erro')).toEqual([]);
      const a = res.grid.A.map((c) => (c.t ? 'T' : 'F')).join('');
      expect(a).toBe(sem === 'a' ? 'TTTTTFF' : 'FTTTTFT');
      expect(res.grid.B[2].t).toBeNull();
      expect(res.grid.B[5].t).toBe('n');
    }
  });
  it('sem gente suficiente: não quebra a lei, deixa o buraco e diz quanto falta', async () => {
    const d = base();
    d.employees = d.employees.slice(0, 1);
    const input = buildInput(d, WEEK);
    const res = generateSchedule(input, { seed: 1 });
    const v = validateSchedule(input, res.grid);
    expect(v.some((x) => x.code === 'FOLGAS' && x.severity === 'erro')).toBe(false);
    expect(v.some((x) => x.code === 'COBERTURA')).toBe(true);
    const { faltaGente } = await import('@/lib/diagnostico');
    const f = faltaGente(input);
    expect(f[0].turnosPrecisa).toBe(7);
    expect(f[0].falta).toBe(1);
  });
});

describe('turmas por turno e folgas', () => {
  it('manhã e tarde separadas, 2 folgas não seguidas, revezando dentro da turma', () => {
    const d = seedQueiroz();
    d.roles = [{ id: 'balc', name: 'Balconistas' }];
    d.templates = [
      { id: 'm', start: 240, end: 720, breakMin: 15, color: 'rosa', days: [0, 1, 2, 3, 4, 5, 6] },
      { id: 't', start: 720, end: 1230, breakMin: 15, color: 'agua', days: [0, 1, 2, 3, 4, 5, 6] },
    ];
    d.opening = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: 240, close: day === 6 ? 720 : 1230, closed: false }));
    d.coverage = [{ id: 'c', role: 'balc', days: [0, 1, 2, 3, 4, 5, 6], start: 240, end: 720, min: 2 }];
    d.noOffDays = [5];
    d.activeLawId = 'law-44';
    d.laws = d.laws.map((l) => ({ ...l, daysOff: 2, regime: '5x2' as const, maxWeek: 44 }));
    const mk = (id: string, turno: string) => ({ ...d.employees[0], id, name: id, roles: ['balc'], turno, padrao: undefined, preferOffWeekdays: [] });
    d.employees = [...['M1', 'M2', 'M3', 'M4'].map((n) => mk(n, 'm')), ...['T1', 'T2', 'T3', 'T4', 'T5'].map((n) => mk(n, 't'))];
    const input = buildInput(d, WEEK);
    const res = generateSchedule(input, { seed: 1 });
    expect(validateSchedule(input, res.grid).filter((v) => v.severity === 'erro').map((v) => v.message)).toEqual([]);
    for (const e of d.employees) {
      const row = res.grid[e.id];
      expect(row.filter((c) => !c.t).length).toBe(2);
      // domingo à tarde fechado: se trabalhar, é de manhã (e o sábado antes também, pelas 11h de descanso)
      // quem é da manhã fica sempre de manhã; quem é da tarde só vai para a manhã na semana em que trabalha o domingo
      row.forEach((c, k) => c.t && (e.turno === 'm' || !row[6].t ? expect(c.t).toBe(e.turno) : expect(k === 6 ? c.t : 'ok').toBe(k === 6 ? 'm' : 'ok')));
      for (let k = 0; k < 6; k++) expect(!row[k].t && !row[k + 1].t).toBe(false);
      expect(row[5].t).not.toBeNull();
    }
    // folgas da tarde de segunda a sexta revezam: no máximo 2 no mesmo dia
    const tarde = d.employees.filter((e) => e.turno === 't');
    for (let k = 0; k < 5; k++) expect(tarde.filter((e) => !res.grid[e.id][k].t).length).toBeLessThanOrEqual(2);
  });
});

describe('domingo revezado: a turma da tarde trabalha de manhã no domingo dela', () => {
  it('domingo fica com gente da manhã e da tarde', () => {
    const d = seedQueiroz();
    d.roles = [{ id: 'balc', name: 'Balconistas' }];
    d.templates = [
      { id: 'm', start: 240, end: 720, breakMin: 15, color: 'rosa', days: [0, 1, 2, 3, 4, 5, 6] },
      { id: 't', start: 720, end: 1230, breakMin: 15, color: 'agua', days: [0, 1, 2, 3, 4, 5, 6] },
    ];
    d.opening = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: 240, close: day === 6 ? 720 : 1230, closed: false }));
    d.coverage = [{ id: 'c', role: 'balc', days: [0, 1, 2, 3, 4, 5, 6], start: 240, end: 720, min: 5 }];
    d.noOffDays = []; // a turma da tarde folga no sábado antes do domingo dela (11h de descanso)
    d.laws = d.laws.map((l) => ({ ...l, daysOff: 2, regime: '5x2' as const, maxWeek: 44 }));
    const dom = (m: '' | 'F' | 'T') => ['', '', '', '', '', '', m] as ('' | 'F' | 'T')[];
    const mk = (id: string, turno: string, folgaA: boolean) => ({
      ...d.employees[0], id, name: id, roles: ['balc'], turno, preferOffWeekdays: [],
      padrao: { a: dom(folgaA ? 'F' : 'T'), b: dom(folgaA ? 'T' : 'F') },
    });
    d.employees = [mk('M1', 'm', true), mk('M2', 'm', true), mk('M3', 'm', true), mk('M4', 'm', false), mk('M5', 'm', false), mk('M6', 'm', false),
      mk('T1', 't', false), mk('T2', 't', false), mk('T3', 't', false), mk('T4', 't', true), mk('T5', 't', true)];
    const input = buildInput(d, WEEK);
    const res = generateSchedule(input, { seed: 1 });
    const domingo = d.employees.filter((e) => res.grid[e.id][6].t);
    expect(domingo.map((e) => e.id).sort()).toEqual(['M4', 'M5', 'M6', 'T1', 'T2', 'T3']);
    for (const e of domingo) expect(res.grid[e.id][6].t).toBe('m');
    for (const e of d.employees) expect(res.grid[e.id].filter((c) => !c.t).length).toBe(2);
    const v = validateSchedule(input, res.grid).filter((x) => x.severity === 'erro' && x.code !== 'COBERTURA');
    expect(v.map((x) => x.message)).toEqual([]);
  });
});

describe('turno combinado num dia', () => {
  it('quem é da manhã trabalha à tarde na segunda, se combinado', () => {
    const d = seedQueiroz();
    d.roles = [{ id: 'pad', name: 'Padeiros diurnos' }];
    d.templates = [
      { id: 'm', start: 240, end: 720, breakMin: 15, color: 'rosa', days: [0, 1, 2, 3, 4, 5, 6] },
      { id: 't', start: 720, end: 1230, breakMin: 15, color: 'agua', days: [0, 1, 2, 3, 4, 5, 6] },
    ];
    d.coverage = [{ id: 'c', role: 'pad', days: [0, 1, 2, 3, 4, 5, 6], start: 360, end: 720, min: 1 }];
    d.laws = d.laws.map((l) => ({ ...l, daysOff: 2, regime: '5x2' as const, maxWeek: 44 }));
    const mk = (id: string) => ({ ...d.employees[0], id, name: id, roles: ['pad'], turno: undefined, padrao: undefined, preferOffWeekdays: [] });
    d.employees = [mk('A'), mk('B'), mk('C')];
    d.employees[0].padrao = { a: ['t', 'F', '', '', '', '', ''] };
    const input = buildInput(d, WEEK);
    const res = generateSchedule(input, { seed: 1 });
    expect(res.grid.A[0].t).toBe('t');
    expect(res.grid.A[1].t).toBeNull();
    expect(validateSchedule(input, res.grid).filter((v) => v.severity === 'erro').map((v) => v.message)).toEqual([]);
  });
});

