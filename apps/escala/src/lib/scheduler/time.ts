import type { ShiftTemplate } from './types';

export const DAYS_SHORT = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
export const DAYS_LONG = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
export const DAYS_TITLE = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

export const SLOT = 30;
export const SLOTS = (24 * 60) / SLOT;

export function hm(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

export function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

export function parseHHMM(s: string): number {
  const [h, m] = s.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** "12–20" (curto, para a grade) */
export function shortLabel(t: Pick<ShiftTemplate, 'start' | 'end'>): string {
  const f = (x: number) => (x % 60 ? hhmm(x) : String(Math.floor(x / 60)).padStart(2, '0'));
  return `${f(t.start)}–${f(t.end)}`;
}

/** "12h às 20h" */
export function longLabel(t: Pick<ShiftTemplate, 'start' | 'end'>): string {
  return `${hm(t.start)} às ${hm(t.end)}`;
}

export function workHours(t: Pick<ShiftTemplate, 'start' | 'end' | 'breakMin'>): number {
  return (t.end - t.start - t.breakMin) / 60;
}

export function fmtHours(h: number): string {
  const r = Math.round(h * 100) / 100;
  if (Number.isInteger(r)) return `${r}h`;
  const whole = Math.floor(r);
  const min = Math.round((r - whole) * 60);
  return `${whole}h${String(min).padStart(2, '0')}`;
}
