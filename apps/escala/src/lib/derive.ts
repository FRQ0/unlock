import { dayMonth, weekDates, weekLabel } from './dates';
import type { CompanyData, Schedule } from './model';
import { DAYS_SHORT, DAYS_TITLE, longLabel, shortLabel, workHours, fmtHours } from './scheduler/time';
import type { Employee, Grid, ShiftTemplate } from './scheduler/types';

export function tplMap(data: CompanyData) {
  return new Map(data.templates.map((t) => [t.id, t]));
}

export function hoursOf(data: CompanyData, grid: Grid, empId: string, onlyNormal = false): number {
  const m = tplMap(data);
  return (grid[empId] ?? []).reduce((s, c) => {
    if (!c?.t) return s;
    if (onlyNormal && c.o === 'extra') return s;
    const t = m.get(c.t);
    return s + (t ? workHours(t) : 0);
  }, 0);
}

export function orderedEmployees(data: CompanyData): Employee[] {
  const rank = (e: Employee) => (e.kind === 'dono' ? 0 : e.kind === 'intermitente' ? 2 : 1);
  return data.employees.filter((e) => e.active).sort((a, b) => rank(a) - rank(b));
}

export function kindLabel(e: Employee): string {
  return { clt: 'CLT', meio: 'Meio período', aprendiz: 'Aprendiz', intermitente: 'Intermitente', dono: 'Dono' }[e.kind];
}

export function roleNames(data: CompanyData, ids: string[]) {
  return ids.map((id) => data.roles.find((r) => r.id === id)?.name ?? id).join(', ');
}

export function holidayOn(data: CompanyData, date: string) {
  return data.holidays.find((h) => h.date === date);
}

export function scheduleText(data: CompanyData, s: Schedule): string {
  const m = tplMap(data);
  const dates = weekDates(s.weekStart);
  const lines = [`*Escala · ${data.company.name}*`, `Semana de ${weekLabel(s.weekStart)}`, ''];
  for (let d = 0; d < 7; d++) {
    lines.push(`*${DAYS_TITLE[d]} ${dayMonth(dates[d])}*`);
    const working = orderedEmployees(data)
      .map((e) => ({ e, c: s.grid[e.id]?.[d] }))
      .filter((x) => x.c?.t)
      .sort((a, b) => (m.get(a.c!.t!)?.start ?? 0) - (m.get(b.c!.t!)?.start ?? 0));
    if (!working.length) lines.push('  Loja fechada');
    for (const { e, c } of working) lines.push(`  ${longLabel(m.get(c!.t!)!)} · ${e.name}`);
    lines.push('');
  }
  lines.push('_Feito no Queiroz Escala · Queiroz Gestão_');
  return lines.join('\n');
}

export function scheduleCSV(data: CompanyData, s: Schedule): string {
  const m = tplMap(data);
  const dates = weekDates(s.weekStart);
  const head = ['Funcionário', ...DAYS_SHORT.map((d, i) => `${d} ${dayMonth(dates[i])}`), 'Horas'];
  const rows = orderedEmployees(data).map((e) => [
    e.name,
    ...Array.from({ length: 7 }, (_, d) => {
      const c = s.grid[e.id]?.[d];
      const t = c?.t ? m.get(c.t) : undefined;
      return t ? shortLabel(t) : 'FOLGA';
    }),
    fmtHours(hoursOf(data, s.grid, e.id)),
  ]);
  return '﻿' + [head, ...rows].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\r\n');
}

export function download(name: string, content: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function tplOptions(data: CompanyData, day: number): ShiftTemplate[] {
  return data.templates.filter((t) => t.days.includes(day)).sort((a, b) => a.start - b.start);
}

export const COLORS = ['rosa', 'agua', 'ciano', 'lilas', 'areia'];
