import { addDays, weekDates } from './dates';
import type { CompanyData, Schedule } from './model';
import { generateSchedule, normalize, validateSchedule } from './scheduler';
import { span } from './scheduler/time';
import type { Grid, LawProfile, ScheduleInput } from './scheduler/types';

/** Perfil legal que vale para a semana: o programado mais recente já em vigor, senão o ativo. */
export function resolveLaw(data: CompanyData, weekStart: string): LawProfile {
  const scheduled = data.laws
    .filter((l) => l.validFrom && l.validFrom <= addDays(weekStart, 6))
    .sort((a, b) => (b.validFrom ?? '').localeCompare(a.validFrom ?? ''));
  return scheduled[0] ?? data.laws.find((l) => l.id === data.activeLawId) ?? data.laws[0];
}

export function upcomingLaw(data: CompanyData, fromDate: string): LawProfile | undefined {
  return data.laws
    .filter((l) => l.validFrom && l.validFrom > fromDate && l.id !== data.activeLawId)
    .sort((a, b) => (a.validFrom ?? '').localeCompare(b.validFrom ?? ''))[0];
}

export function buildInput(data: CompanyData, weekStart: string, law?: LawProfile): ScheduleInput {
  const dates = weekDates(weekStart);
  const closedDays = data.opening.filter((o) => o.closed).map((o) => o.day);
  const prevWeek = data.schedules[addDays(weekStart, -7)];
  let prev: ScheduleInput['prev'];
  if (prevWeek) {
    const lastEnd: Record<string, number | null> = {};
    const sundayStreak: Record<string, number> = {};
    for (const e of data.employees) {
      const row = prevWeek.grid[e.id];
      lastEnd[e.id] = null;
      if (row) {
        for (let d = 6; d >= 0; d--) {
          const t = row[d]?.t ? data.templates.find((x) => x.id === row[d].t) : undefined;
          if (t) {
            lastEnd[e.id] = (d - 7) * 1440 + t.start + span(t);
            break;
          }
        }
      }
      const worked = !!row?.[6]?.t;
      sundayStreak[e.id] = worked ? e.sundayStreak + 1 : 0;
    }
    prev = { lastEnd, sundayStreak };
  }
  return {
    dates,
    employees: data.employees,
    roles: data.roles,
    templates: data.templates,
    coverage: data.coverage,
    law: law ?? resolveLaw(data, weekStart),
    unavailability: data.unavailability,
    custom: data.custom,
    closedDays,
    noOffDays: (data.noOffDays ?? []).filter((d) => !closedDays.includes(d)),
    semana: semanaAB(weekStart),
    semanaN: Math.round((Date.parse(weekStart + 'T12:00:00Z') - Date.parse('2026-12-07T12:00:00Z')) / 604800000),
    opening: data.opening,
    prev,
  };
}

export function scheduleFor(data: CompanyData, weekStart: string): Schedule | undefined {
  return data.schedules[weekStart];
}

export function makeSchedule(data: CompanyData, weekStart: string, seed = 1, current?: Grid, stability = 0): Schedule {
  const input = buildInput(data, weekStart);
  const res = generateSchedule(input, { seed, current, stabilityWeight: stability });
  return {
    weekStart,
    status: 'rascunho',
    grid: res.grid,
    seed,
    lawId: input.law.id,
    generatedAt: new Date().toISOString(),
    version: 1,
  };
}

export function violationsFor(data: CompanyData, s: Schedule) {
  const input = buildInput(data, s.weekStart);
  return validateSchedule(input, normalize(input, s.grid));
}

/** Semana A ou B, alternando toda semana (a semana de 7/12/2026 é A). Serve para folgas que revezam. */
export function semanaAB(weekStart: string): 'a' | 'b' {
  const dias = Math.round((Date.parse(weekStart + 'T12:00:00Z') - Date.parse('2026-12-07T12:00:00Z')) / 86400000);
  const n = Math.floor(dias / 7);
  return ((n % 2) + 2) % 2 === 0 ? 'a' : 'b';
}
