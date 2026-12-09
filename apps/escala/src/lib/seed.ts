import { nationalHolidays } from './holidays';
import { today, weekStartOf } from './dates';
import { buildInput, makeSchedule } from './input';
import { defaultLaws } from './law';
import type { AppState, CompanyData, OpeningDay } from './model';
import { checkSwap } from './scheduler';
import type { Employee } from './scheduler/types';

const H = (h: number, m = 0) => h * 60 + m;
const ALL = [0, 1, 2, 3, 4, 5, 6];
const MON_SAT = [0, 1, 2, 3, 4, 5];

function emp(id: string, name: string, roles: string[], extra: Partial<Employee> = {}): Employee {
  return {
    id,
    name,
    roles,
    kind: 'clt',
    contractHours: 44,
    minor: false,
    unavailableWeekdays: [],
    preferOffWeekdays: [],
    sundayStreak: 0,
    active: true,
    ...extra,
  };
}

function opening(open: number, close: number, sunday?: [number, number] | 'fechado'): OpeningDay[] {
  return ALL.map((day) => {
    if (day === 6 && sunday === 'fechado') return { day, open, close, closed: true };
    if (day === 6 && Array.isArray(sunday)) return { day, open: sunday[0], close: sunday[1], closed: false };
    return { day, open, close, closed: false };
  });
}

function baseCompany(id: string, name: string, segment: string, ownerName: string): CompanyData['company'] {
  return { id, name, segment, city: 'Frutal', uf: 'MG', lat: -20.0247, lon: -48.9406, ownerName, createdAt: new Date().toISOString(), plan: 'Demonstração' };
}

export function seedSorveteria(): CompanyData {
  return {
    company: baseCompany('sorveteria-beto', 'Sorveteria do Beto', 'Sorveteria', 'Beto'),
    roles: [{ id: 'balcao', name: 'Balcão' }],
    employees: [
      emp('beto', 'Beto', ['balcao'], { kind: 'dono', contractHours: 0 }),
      emp('julia', 'Júlia', ['balcao'], { preferOffWeekdays: [2] }),
      emp('caio', 'Caio', ['balcao'], { sundayStreak: 1 }),
      emp('lara', 'Lara', ['balcao'], { preferOffWeekdays: [5] }),
      emp('davi', 'Davi', ['balcao'], { unavailableWeekdays: [0] }),
      emp('nina', 'Nina', ['balcao'], { sundayStreak: 1 }),
      emp('bia', 'Bia', ['balcao'], { kind: 'intermitente', contractHours: 0 }),
    ],
    templates: [
      { id: 't12', start: H(12), end: H(20), breakMin: 60, color: 'rosa', days: ALL },
      { id: 't14', start: H(14), end: H(22), breakMin: 60, color: 'agua', days: ALL },
    ],
    opening: opening(H(12), H(22)),
    coverage: [{ id: 'c1', role: 'balcao', days: ALL, start: H(12), end: H(22), min: 2 }],
    laws: defaultLaws(),
    activeLawId: 'law-42',
    custom: [{ id: 'r1', kind: 'naoFolgarJuntos', a: 'julia', b: 'caio', hard: false, active: true }],
    unavailability: [],
    weatherRules: [{ id: 'w1', minTemp: 32, role: 'balcao', templateId: 't14', add: 1, active: true }],
    holidays: nationalHolidays(),
    schedules: {},
    requests: [],
    extras: [],
    notices: [],
    audit: [],
    dismissedSuggestions: [],
  };
}

export function seedPadaria(): CompanyData {
  return {
    company: baseCompany('padaria-demo', 'Padaria Demo', 'Padaria', 'Antônio'),
    roles: [
      { id: 'balcao', name: 'Balcão' },
      { id: 'caixa', name: 'Caixa' },
      { id: 'producao', name: 'Produção' },
    ],
    employees: [
      emp('antonio', 'Antônio', ['balcao', 'caixa', 'producao'], { kind: 'dono', contractHours: 0 }),
      emp('marcos', 'Marcos', ['producao']),
      emp('sandra', 'Sandra', ['producao', 'balcao'], { sundayStreak: 1 }),
      emp('ana', 'Ana', ['balcao']),
      emp('bruno', 'Bruno', ['balcao'], { sundayStreak: 2 }),
      emp('carla', 'Carla', ['balcao', 'caixa']),
      emp('diego', 'Diego', ['balcao'], { preferOffWeekdays: [5] }),
      emp('eliane', 'Eliane', ['caixa'], { sundayStreak: 1 }),
      emp('fabio', 'Fábio', ['caixa', 'balcao']),
      emp('gabi', 'Gabi', ['balcao'], { unavailableWeekdays: [2] }),
      emp('heitor', 'Heitor', ['balcao']),
      emp('joao', 'João (aprendiz)', ['balcao'], { kind: 'aprendiz', contractHours: 30, minor: true }),
      emp('rita', 'Rita', ['balcao', 'caixa'], { kind: 'intermitente', contractHours: 0 }),
    ],
    templates: [
      { id: 'p04', start: H(4), end: H(12), breakMin: 60, color: 'ciano', days: MON_SAT },
      { id: 'p06', start: H(6), end: H(14), breakMin: 60, color: 'rosa', days: MON_SAT },
      { id: 'p12', start: H(12), end: H(20), breakMin: 60, color: 'agua', days: MON_SAT },
      { id: 'p08', start: H(8), end: H(14), breakMin: 15, color: 'lilas', days: MON_SAT },
      { id: 'p04d', start: H(4), end: H(10), breakMin: 15, color: 'ciano', days: [6] },
      { id: 'p06d', start: H(6), end: H(12), breakMin: 15, color: 'rosa', days: [6] },
    ],
    opening: opening(H(6), H(20), [H(6), H(12)]),
    coverage: [
      { id: 'pc1', role: 'balcao', days: MON_SAT, start: H(6), end: H(20), min: 2 },
      { id: 'pc2', role: 'balcao', days: [0, 1, 2, 3, 4], start: H(6), end: H(9), min: 2, ideal: 3 },
      { id: 'pc3', role: 'balcao', days: [5], start: H(6), end: H(12), min: 2, ideal: 3 },
      { id: 'pc4', role: 'balcao', days: [6], start: H(6), end: H(12), min: 2 },
      { id: 'pc5', role: 'caixa', days: MON_SAT, start: H(6), end: H(20), min: 1 },
      { id: 'pc6', role: 'caixa', days: [6], start: H(6), end: H(12), min: 1 },
      { id: 'pc7', role: 'producao', days: MON_SAT, start: H(4), end: H(12), min: 1 },
      { id: 'pc8', role: 'producao', days: [6], start: H(4), end: H(10), min: 1 },
    ],
    laws: defaultLaws(),
    activeLawId: 'law-42',
    custom: [],
    unavailability: [],
    weatherRules: [],
    holidays: nationalHolidays(),
    schedules: {},
    requests: [],
    extras: [],
    notices: [],
    audit: [],
    dismissedSuggestions: [],
  };
}

/** Monta a semana atual publicada e um pedido de troca pendente (para a demonstração). */
export function withDemoWeek(data: CompanyData, withRequest: boolean): CompanyData {
  const ws = weekStartOf(today());
  const s = makeSchedule(data, ws, 1);
  s.status = 'publicada';
  s.publishedAt = new Date().toISOString();
  data.schedules[ws] = s;
  data.audit.push({ id: 'a0', at: s.publishedAt, who: data.company.ownerName, action: 'Publicou a escala', detail: `Semana de ${ws}` });
  data.notices.push({ id: 'n0', to: 'all', title: 'Escala publicada', body: 'A escala desta semana já está no app.', at: s.publishedAt, read: [] });
  if (withRequest) {
    const input = buildInput(data, ws);
    const staff = data.employees.filter((e) => e.kind === 'clt');
    outer: for (const a of staff)
      for (const b of staff) {
        if (a.id === b.id) continue;
        for (let x = 5; x >= 0; x--)
          for (let y = 0; y < 7; y++) {
            if (x === y) continue;
            const ga = s.grid[a.id];
            const gb = s.grid[b.id];
            if (!(ga[x].t && !ga[y].t && !gb[x].t && gb[y].t)) continue;
            const r = checkSwap(input, s.grid, { kind: 'folga', requesterId: a.id, colleagueId: b.id, dayA: x, dayB: y });
            if (!r.ok) continue;
            data.requests.push({
              id: 'req-demo',
              createdAt: new Date(Date.now() - 3600_000).toISOString(),
              weekStart: ws,
              kind: 'folga',
              requesterId: a.id,
              colleagueId: b.id,
              dayA: x,
              dayB: y,
              message: 'Tenho um compromisso de família.',
              status: 'aguardando',
              checks: r.checks,
              ok: r.ok,
              summary: r.summary,
            });
            break outer;
          }
      }
  }
  return data;
}

/** Queiroz Gestão: estabelecimento de exemplo, 5x2, aberto de segunda a sábado. */
export function seedQueiroz(): CompanyData {
  const SEG_SEX = [0, 1, 2, 3, 4];
  return {
    company: baseCompany('queiroz', 'Queiroz Gestão', 'Escritório e atendimento', 'Flávio Queiroz'),
    roles: [
      { id: 'atendimento', name: 'Atendimento' },
      { id: 'escritorio', name: 'Escritório' },
    ],
    employees: [
      emp('ana', 'Ana Paula', ['atendimento']),
      emp('bruno', 'Bruno', ['atendimento']),
      emp('carla', 'Carla', ['atendimento'], { preferOffWeekdays: [2] }),
      emp('diego', 'Diego', ['atendimento']),
      emp('elaine', 'Elaine', ['atendimento'], { preferOffWeekdays: [5] }),
      emp('fernanda', 'Fernanda', ['atendimento']),
      emp('gustavo', 'Gustavo', ['escritorio']),
      emp('helena', 'Helena', ['escritorio']),
    ],
    templates: [
      { id: 'q08', start: H(8), end: H(17), breakMin: 60, color: 'rosa', days: SEG_SEX },
      { id: 'q09', start: H(9), end: H(18), breakMin: 60, color: 'agua', days: SEG_SEX },
      { id: 'q08s', start: H(8), end: H(13), breakMin: 15, color: 'areia', days: [5] },
    ],
    opening: ALL.map((day) => ({ day, open: H(8), close: day === 5 ? H(13) : H(18), closed: day === 6 })),
    coverage: [
      { id: 'qc1', role: 'atendimento', days: SEG_SEX, start: H(8), end: H(18), min: 2 },
      { id: 'qc2', role: 'atendimento', days: [5], start: H(8), end: H(13), min: 2 },
      { id: 'qc3', role: 'escritorio', days: SEG_SEX, start: H(8), end: H(18), min: 1 },
    ],
    laws: defaultLaws(),
    activeLawId: 'law-5x2-44',
    custom: [],
    unavailability: [],
    weatherRules: [],
    holidays: nationalHolidays(),
    schedules: {},
    requests: [],
    extras: [],
    notices: [],
    audit: [],
    dismissedSuggestions: [],
  };
}

export const STATE_V = 2;

export function initialState(): AppState {
  const q = seedQueiroz();
  const ws = weekStartOf(today());
  q.schedules[ws] = makeSchedule(q, ws, 1);
  return { v: STATE_V, currentId: q.company.id, order: [q.company.id], companies: { [q.company.id]: q } };
}
