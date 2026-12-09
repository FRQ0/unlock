import type { Holiday } from './model';

/** Feriados nacionais de 2026 e 2027. Os municipais (ex.: aniversário de Frutal) o dono adiciona. */
export function nationalHolidays(): Holiday[] {
  const fixed = [
    ['01-01', 'Confraternização Universal'],
    ['04-21', 'Tiradentes'],
    ['05-01', 'Dia do Trabalho'],
    ['09-07', 'Independência'],
    ['10-12', 'Nossa Senhora Aparecida'],
    ['11-02', 'Finados'],
    ['11-15', 'Proclamação da República'],
    ['11-20', 'Consciência Negra'],
    ['12-25', 'Natal'],
  ];
  const out: Holiday[] = [];
  for (const y of [2026, 2027]) for (const [md, name] of fixed) out.push({ date: `${y}-${md}`, name });
  out.push(
    { date: '2026-04-03', name: 'Sexta-feira Santa' },
    { date: '2027-03-26', name: 'Sexta-feira Santa' },
  );
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
