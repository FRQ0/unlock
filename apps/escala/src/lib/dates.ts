// Datas como 'AAAA-MM-DD', calculadas em UTC para não sofrer com fuso.
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function parse(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

export function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(isoDate: string, n: number): string {
  const d = parse(isoDate);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/** Hoje no fuso de Brasília. */
export function today(): string {
  const now = new Date(Date.now() - 3 * 3600 * 1000);
  return now.toISOString().slice(0, 10);
}

export function weekStartOf(isoDate: string): string {
  const d = parse(isoDate);
  const wd = (d.getUTCDay() + 6) % 7; // 0 = segunda
  return addDays(isoDate, -wd);
}

export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function dayMonth(isoDate: string): string {
  const d = parse(isoDate);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** "21 a 27 de dez" / "29 de dez a 4 de jan" */
export function weekLabel(weekStart: string): string {
  const a = parse(weekStart);
  const b = parse(addDays(weekStart, 6));
  if (a.getUTCMonth() === b.getUTCMonth()) return `${a.getUTCDate()} a ${b.getUTCDate()} de ${MONTHS[b.getUTCMonth()]}`;
  return `${a.getUTCDate()} de ${MONTHS[a.getUTCMonth()]} a ${b.getUTCDate()} de ${MONTHS[b.getUTCMonth()]}`;
}

export function longDate(isoDate: string): string {
  const d = parse(isoDate);
  return `${d.getUTCDate()} de ${MONTHS_LONG[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

export function dateTime(isoTs: string): string {
  const d = new Date(isoTs);
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
}
