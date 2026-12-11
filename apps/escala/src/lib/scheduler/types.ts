// Tipos do motor de escala. Dia da semana: 0 = segunda … 6 = domingo.
// Horários em minutos desde 00:00.

export type EmployeeKind = 'clt' | 'meio' | 'aprendiz' | 'intermitente' | 'dono';
export type Origin = 'auto' | 'manual' | 'troca' | 'extra';
export type Regime = '6x1' | '5x2' | '4x3' | 'personalizado';

export interface Role {
  id: string;
  name: string; // "Balcão"
}

export interface ShiftTemplate {
  id: string;
  start: number;
  end: number;
  breakMin: number;
  color: string;
  days: number[]; // dias da semana em que o turno existe
}

export interface Employee {
  id: string;
  name: string;
  roles: string[];
  kind: EmployeeKind;
  contractHours: number; // horas contratadas por semana
  minor: boolean;
  unavailableWeekdays: number[];
  preferOffWeekdays: number[];
  sundayStreak: number; // domingos seguidos trabalhados antes desta semana
  active: boolean;
  phone?: string;
  /** folgas combinadas: 'F' = folga fixa, 'T' = trabalha (não folga), '' = o sistema decide. b = semana B (se diferente da A) */
  padrao?: { a: Marca[]; b?: Marca[] };
  /** turno fixo da pessoa (id do modelo de turno). Sem turno = qualquer um */
  turno?: string;
}

/** '' = o sistema decide, 'F' = folga fixa, 'T' = trabalha, id de turno = trabalha nesse turno */
export type Marca = string;

export interface CoverageRule {
  id: string;
  role: string;
  days: number[];
  start: number;
  end: number;
  min: number;
  ideal?: number;
  max?: number; // no máximo (ex.: balconistas sempre 5, nunca 6)
}

export interface LawProfile {
  id: string;
  name: string;
  regime: Regime;
  daysOff: number; // folgas por semana
  maxWeek: number; // horas por semana
  maxDay: number; // horas normais por dia
  maxExtraDay: number; // horas extras permitidas por dia
  interjornadaH: number; // descanso mínimo entre turnos
  sundayEveryN: number; // folga em 1 domingo a cada N semanas
  minorMaxDay: number;
  minorNightFrom: number; // 22:00
  minorNightTo: number; // 05:00
  breakOver6: number; // intervalo para turno acima de 6h
  break4to6: number; // intervalo para turno de 4h a 6h
  consecutiveOffPreferred: boolean;
  validFrom?: string; // AAAA-MM-DD
}

export interface Unavailability {
  id: string;
  employeeId: string;
  date: string; // AAAA-MM-DD
  kind: 'indisponivel' | 'ferias' | 'atestado' | 'folga';
  note?: string;
}

export interface CustomRule {
  id: string;
  kind: 'naoFolgarJuntos';
  a: string;
  b: string;
  hard: boolean;
  active: boolean;
}

export interface Cell {
  t: string | null; // id do modelo de turno; null = folga
  r?: string; // função
  lock?: boolean;
  o?: Origin;
}

export type Grid = Record<string, Cell[]>; // employeeId → 7 células

export interface ExtraNeed {
  day: number;
  role: string;
  start: number;
  end: number;
  add: number;
}

export interface ScheduleInput {
  dates: string[]; // 7 datas, de segunda a domingo
  employees: Employee[];
  roles: Role[];
  templates: ShiftTemplate[];
  coverage: CoverageRule[];
  law: LawProfile;
  unavailability: Unavailability[];
  custom: CustomRule[];
  closedDays?: number[]; // dias em que a loja fica fechada
  noOffDays?: number[]; // dias em que ninguém da CLT pode folgar
  semana?: 'a' | 'b'; // semana A ou B (para folgas que alternam)
  semanaN?: number; // número da semana (para revezar quem troca de turno)
  opening?: { day: number; open: number; close: number; closed?: boolean }[]; // horário de funcionamento
  extraNeeds?: ExtraNeed[];
  prev?: {
    lastEnd: Record<string, number | null>; // fim do último turno, em minutos relativos à segunda 00:00 (negativo)
    sundayStreak: Record<string, number>;
  };
}

export type Severity = 'erro' | 'alerta';

export interface Violation {
  code:
    | 'COBERTURA'
    | 'ABAIXO_IDEAL'
    | 'FOLGAS'
    | 'MAX_SEMANA'
    | 'HORA_EXTRA'
    | 'MAX_DIA'
    | 'INTERJORNADA'
    | 'DOMINGO'
    | 'MENOR'
    | 'INDISPONIVEL'
    | 'FUNCAO'
    | 'TURNO_DIA'
    | 'INTERVALO'
    | 'FOLGA_JUNTOS'
    | 'LOJA_FECHADA'
    | 'FOLGA_PROIBIDA'
    | 'FOLGA_FIXA'
    | 'FOLGA_SEGUIDA';
  severity: Severity;
  message: string;
  day?: number;
  employeeId?: string;
  role?: string;
  start?: number;
  end?: number;
}

export interface ScheduleResult {
  grid: Grid;
  cost: number;
  violations: Violation[];
  ms: number;
}
