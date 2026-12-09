import 'server-only';
import { db } from './db';
import { agoraBR } from './horario';
import type { Cliente, Loja, Pedido } from './tipos';

const r2 = (n: number) => Math.round(n * 100) / 100;
const fuso = 'America/Sao_Paulo';
const FMT_DIA = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' });
const diaBR = (d: Date | string) => FMT_DIA.format(new Date(d));

/** Primeiro dia do mês (horário de Brasília) em ISO UTC. */
export function inicioMes(ref = new Date(), deslocar = 0) {
  const [a, m] = diaBR(ref).split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + deslocar, 1, 3)); // 00:00 BRT = 03:00 UTC
  return d;
}

/** leve: para a tela inicial (sem itens dos pedidos, que pesam). */
export async function numerosLoja(loja: Loja, opcoes: { leve?: boolean } = {}) {
  const agora = new Date();
  const mes = inicioMes(agora), mesAnt = inicioMes(agora, -1);
  const desde = new Date(Math.min(mesAnt.getTime(), agora.getTime() - 90 * 864e5));
  const [{ data: peds }, { data: clis }, { data: ifood }] = await Promise.all([
    db().from('pd_pedidos').select(opcoes.leve ? 'id,cliente_id,total,origem,nota,clicou_google,criado_em' : 'id,numero,cliente_id,status,total,itens,origem,nota,clicou_google,criado_em,comentario,avaliado_em').eq('loja_id', loja.id).gte('criado_em', desde.toISOString()).neq('status', 'cancelado').order('criado_em', { ascending: false }).limit(5000),
    db().from('pd_clientes').select('id,nome,telefone,origem,pedidos_count,total_gasto,ultimo_pedido_em,criado_em,opt_in,selos').eq('loja_id', loja.id).limit(5000),
    db().from('pd_ifood_manuais').select('*').eq('loja_id', loja.id).eq('mes', mes.toISOString().slice(0, 10)).maybeSingle(),
  ]);
  const pedidos = (peds || []) as unknown as Pick<Pedido, 'id' | 'numero' | 'cliente_id' | 'status' | 'total' | 'itens' | 'origem' | 'nota' | 'clicou_google' | 'criado_em' | 'comentario' | 'avaliado_em'>[];
  const clientes = (clis || []) as Pick<Cliente, 'id' | 'nome' | 'telefone' | 'origem' | 'pedidos_count' | 'total_gasto' | 'ultimo_pedido_em' | 'criado_em' | 'opt_in' | 'selos'>[];
  // calcula dia (Brasília) e dia da semana de cada pedido uma vez só
  const diaDe = new Map<string, string>(), semanaDe = new Map<string, number>();
  for (const p of pedidos) { const d = new Date(p.criado_em); diaDe.set(p.id, diaBR(d)); semanaDe.set(p.id, agoraBR(d).dia); }
  const doMes = pedidos.filter((p) => new Date(p.criado_em) >= mes);
  const doMesAnt = pedidos.filter((p) => new Date(p.criado_em) >= mesAnt && new Date(p.criado_em) < mes);
  const hoje = diaBR(agora);
  const deHoje = pedidos.filter((p) => diaDe.get(p.id) === hoje);
  const soma = (l: { total: number }[]) => r2(l.reduce((s, p) => s + Number(p.total), 0));

  const fatMes = soma(doMes), fatMesAnt = soma(doMesAnt);
  const taxa = Number(loja.taxa_ifood) || 0;
  const economiaMes = r2((fatMes * taxa) / 100);
  const economiaTotal = r2((soma(pedidos) * taxa) / 100);
  const ifoodPedidos = Number(ifood?.pedidos || 0);
  const pctDireto = doMes.length + ifoodPedidos > 0 ? Math.round((doMes.length / (doMes.length + ifoodPedidos)) * 100) : doMes.length ? 100 : 0;

  const clientesMes = new Set(doMes.map((p) => p.cliente_id).filter(Boolean));
  const novos = clientes.filter((c) => new Date(c.criado_em) >= mes).length;
  const voltaram = clientes.filter((c) => clientesMes.has(c.id) && c.pedidos_count > 1).length;

  const avaliados = pedidos.filter((p) => p.nota);
  const notaMedia = avaliados.length ? Math.round((avaliados.reduce((s, p) => s + Number(p.nota), 0) / avaliados.length) * 10) / 10 : null;

  const origens: Record<string, number> = {};
  for (const c of clientes) if (new Date(c.criado_em) >= mesAnt) origens[c.origem || 'direto'] = (origens[c.origem || 'direto'] || 0) + 1;
  const recompras = doMes.filter((p) => p.origem === 'recompra').length;

  const top: Record<string, { nome: string; qtd: number; valor: number }> = {};
  for (const p of doMes) for (const i of p.itens || []) { top[i.nome] ??= { nome: i.nome, qtd: 0, valor: 0 }; top[i.nome].qtd += i.qtd; top[i.nome].valor = r2(top[i.nome].valor + i.total); }

  // quanto a sugestão de acompanhamento vendeu a mais no mês
  let sugValor = 0, sugQtd = 0;
  for (const p of doMes) for (const i of p.itens || []) if (i.sug) { sugValor += Number(i.total); sugQtd += i.qtd; }

  const porDia: { dia: string; valor: number; pedidos: number }[] = [];
  for (let k = 13; k >= 0; k--) {
    const d = diaBR(new Date(agora.getTime() - k * 864e5));
    const l = pedidos.filter((p) => diaDe.get(p.id) === d);
    porDia.push({ dia: d, valor: soma(l), pedidos: l.length });
  }

  const limiteSumido = agora.getTime() - 21 * 864e5;
  const sumindo = clientes.filter((c) => c.pedidos_count >= 2 && c.ultimo_pedido_em && new Date(c.ultimo_pedido_em).getTime() < limiteSumido)
    .sort((a, b) => Number(b.total_gasto) - Number(a.total_gasto)).slice(0, 30);

  // "lembrete de hoje": quem costuma pedir neste dia da semana e ainda não pediu nos últimos 5 dias
  const diaSemana = agoraBR(agora).dia;
  const porCliente = new Map<string, { dias: number[]; itens: string[] }>();
  for (const p of pedidos) {
    if (!p.cliente_id) continue;
    const reg = porCliente.get(p.cliente_id) || { dias: [], itens: [] };
    reg.dias.push(semanaDe.get(p.id)!);
    if (p.itens?.[0]) reg.itens.push(p.itens[0].nome + (p.itens[0].escolhas?.length ? ` (${p.itens[0].escolhas.map((e) => e.o.join(', ')).join(', ')})` : ''));
    porCliente.set(p.cliente_id, reg);
  }
  const lembretes = clientes.filter((c) => {
    const r = porCliente.get(c.id);
    if (!r || r.dias.length < 2) return false;
    const n = r.dias.filter((d) => d === diaSemana).length;
    const recente = c.ultimo_pedido_em && agora.getTime() - new Date(c.ultimo_pedido_em).getTime() < 5 * 864e5;
    return n >= 2 && n / r.dias.length >= 0.5 && !recente;
  }).map((c) => {
    const itens = porCliente.get(c.id)!.itens;
    const fav = Object.entries(itens.reduce<Record<string, number>>((m, i) => ((m[i] = (m[i] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    return { ...c, favorito: fav };
  }).slice(0, 30);

  const reclamacoes = pedidos.filter((p) => p.nota && p.nota <= 3).slice(0, 10);

  return {
    fatHoje: soma(deHoje), pedidosHoje: deHoje.length, fatMes, fatMesAnt, pedidosMes: doMes.length,
    ticket: doMes.length ? r2(fatMes / doMes.length) : 0, economiaMes, economiaTotal, taxa, pctDireto, ifood: ifood || null,
    novos, voltaram, notaMedia, avaliacoes: avaliados.length, cliquesGoogle: pedidos.filter((p) => p.clicou_google).length,
    origens, recompras, top: Object.values(top).sort((a, b) => b.qtd - a.qtd).slice(0, 5), porDia, sumindo, lembretes, reclamacoes,
    sugestoes: { valor: r2(sugValor), qtd: sugQtd },
    totalClientes: clientes.length, optIn: clientes.filter((c) => c.opt_in).length,
  };
}
