import type { ShiftTemplate } from './types';

export const DAYS_SHORT = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
export const DAYS_LONG = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
export const DAYS_TITLE = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

export const SLOT = 30;
export const SLOTS = (24 * 60) / SLOT;

export function hm(min: number): string {
  if (min >= 1440) min = min % 1440; // turno que passa da meia-noite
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
  return (span(t) - t.breakMin) / 60;
}

/** Duração em minutos; se termina antes de começar, passa da meia-noite (ex.: 20h às 5h). */
export function span(t: Pick<ShiftTemplate, 'start' | 'end'>): number {
  return t.end > t.start ? t.end - t.start : t.end + 1440 - t.start;
}

/** Percorre as meias horas de um horário; o que passa da meia-noite cai no dia seguinte. */
export function eachSlot(d: number, start: number, end: number, fn: (day: number, s: number) => void) {
  const e = end > start ? end : end + 1440;
  for (let s = Math.floor(start / SLOT); s < Math.ceil(e / SLOT); s++) fn(s >= SLOTS ? (d + 1) % 7 : d, s % SLOTS);
}

export function fmtHours(h: number): string {
  const r = Math.round(h * 100) / 100;
  if (Number.isInteger(r)) return `${r}h`;
  const whole = Math.floor(r);
  const min = Math.round((r - whole) * 60);
  return `${whole}h${String(min).padStart(2, '0')}`;
}
