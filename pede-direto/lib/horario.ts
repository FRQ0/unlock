import type { Loja } from './tipos';

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const NOMES_DIAS = DIAS;

/** Agora no fuso de Brasília: dia da semana (0=dom) e minutos desde 00:00. */
// Criar o formatador é caro: fica um só, reaproveitado.
const FMT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
export function agoraBR(data = new Date()) {
  const partes = FMT.formatToParts(data);
  const wd = partes.find((p) => p.type === 'weekday')!.value;
  const h = Number(partes.find((p) => p.type === 'hour')!.value) % 24;
  const m = Number(partes.find((p) => p.type === 'minute')!.value);
  return { dia: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd), min: h * 60 + m };
}

const paraMin = (s: string) => { const [h, m] = (s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };

/** Aberta agora? Considera horário que passa da meia-noite (ex.: 18:00 às 01:00). */
export function estaAberta(loja: Pick<Loja, 'horarios' | 'modo_abertura'>, data = new Date()): boolean {
  if (loja.modo_abertura === 'aberta') return true;
  if (loja.modo_abertura === 'fechada') return false;
  const { dia, min } = agoraBR(data);
  const hoje = loja.horarios?.[String(dia)];
  if (hoje?.ativo) {
    const a = paraMin(hoje.abre), f = paraMin(hoje.fecha);
    if (f > a ? min >= a && min < f : min >= a) return true;
  }
  const ontem = loja.horarios?.[String((dia + 6) % 7)];
  if (ontem?.ativo) {
    const a = paraMin(ontem.abre), f = paraMin(ontem.fecha);
    if (f <= a && min < f) return true;
  }
  return false;
}

/** Texto curto: "Abre hoje às 18:00" / "Abre sexta às 18:00". */
export function proximaAbertura(loja: Pick<Loja, 'horarios'>, data = new Date()): string {
  const { dia, min } = agoraBR(data);
  for (let i = 0; i < 7; i++) {
    const d = (dia + i) % 7;
    const h = loja.horarios?.[String(d)];
    if (!h?.ativo) continue;
    if (i === 0 && paraMin(h.abre) <= min) continue;
    return `Abre ${i === 0 ? 'hoje' : i === 1 ? 'amanhã' : DIAS[d].toLowerCase()} às ${h.abre}`;
  }
  return 'Fechado no momento';
}
