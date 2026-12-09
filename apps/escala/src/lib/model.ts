import type { CoverageRule, CustomRule, Employee, Grid, LawProfile, Role, ShiftTemplate, Unavailability } from './scheduler/types';
import type { Check } from './scheduler/swap';

export interface Company {
  id: string;
  name: string;
  segment: string;
  city: string;
  uf: string;
  lat: number;
  lon: number;
  ownerName: string;
  createdAt: string;
  plan: string;
}

export interface OpeningDay {
  day: number;
  open: number;
  close: number;
  closed: boolean;
}

export interface WeatherRule {
  id: string;
  minTemp: number;
  role: string;
  templateId: string;
  add: number;
  active: boolean;
}

export interface Schedule {
  weekStart: string;
  status: 'rascunho' | 'publicada';
  grid: Grid;
  seed: number;
  lawId: string;
  generatedAt: string;
  publishedAt?: string;
  version: number;
}

export type RequestKind = 'folga' | 'turno' | 'indisponivel';

export interface SwapRequest {
  id: string;
  createdAt: string;
  weekStart: string;
  kind: RequestKind;
  requesterId: string;
  colleagueId?: string;
  dayA: number;
  dayB?: number;
  message?: string;
  status: 'aguardando' | 'aprovada' | 'recusada' | 'cancelada';
  checks: Check[];
  ok: boolean;
  summary: string;
  decidedAt?: string;
  reason?: string;
}

export interface ExtraCall {
  id: string;
  createdAt: string;
  weekStart: string;
  day: number;
  templateId: string;
  role: string;
  reason: string;
  invited: string[];
  declined: string[];
  status: 'aberto' | 'preenchido' | 'cancelado';
  acceptedBy?: string;
}

export interface Notice {
  id: string;
  to: string; // 'owner' | 'all' | employeeId
  title: string;
  body: string;
  at: string;
  read: string[];
}

export interface AuditEntry {
  id: string;
  at: string;
  who: string;
  action: string;
  detail: string;
}

export interface Holiday {
  date: string;
  name: string;
}

export interface CompanyData {
  company: Company;
  roles: Role[];
  employees: Employee[];
  templates: ShiftTemplate[];
  opening: OpeningDay[];
  coverage: CoverageRule[];
  laws: LawProfile[];
  activeLawId: string;
  custom: CustomRule[];
  unavailability: Unavailability[];
  weatherRules: WeatherRule[];
  holidays: Holiday[];
  schedules: Record<string, Schedule>;
  requests: SwapRequest[];
  extras: ExtraCall[];
  notices: Notice[];
  audit: AuditEntry[];
  dismissedSuggestions: string[];
  /** dias em que ninguém folga (ex.: sábado) */
  noOffDays?: number[];
}

export interface AppState {
  v: number;
  currentId: string;
  order: string[];
  companies: Record<string, CompanyData>;
}

export const uid = (p = '') => p + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
