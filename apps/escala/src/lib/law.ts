import type { LawProfile } from './scheduler/types';

const base = {
  maxDay: 8,
  maxExtraDay: 2,
  interjornadaH: 11,
  sundayEveryN: 3,
  minorMaxDay: 6,
  minorNightFrom: 22 * 60,
  minorNightTo: 5 * 60,
  breakOver6: 60,
  break4to6: 15,
  consecutiveOffPreferred: true,
};

/** Perfis prontos. Todos os números são editáveis na tela de Regras. */
export function defaultLaws(): LawProfile[] {
  return [
    { id: 'law-5x2-44', name: '5x2 · até 44h', regime: '5x2', daysOff: 2, maxWeek: 44, ...base },
    { id: 'law-44', name: 'CLT atual · 6x1 · 44h', regime: '6x1', daysOff: 1, maxWeek: 44, ...base },
    { id: 'law-42', name: 'Transição · 5x2 · 42h', regime: '5x2', daysOff: 2, maxWeek: 42, ...base },
    { id: 'law-40', name: 'Nova regra · 5x2 · 40h', regime: '5x2', daysOff: 2, maxWeek: 40, ...base },
  ];
}

export const REGIME_DAYS_OFF: Record<string, number> = { '6x1': 1, '5x2': 2, '4x3': 3 };
