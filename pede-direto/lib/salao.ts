import 'server-only';
import { db } from './db';
import { inicioMes } from './numeros';

/* Salão (mesas com QR code) ligado a esta loja de delivery.
   O salão grava em hz_no (uma linha por "coleção/chave", valor em json). Só existe para lojas
   que têm uma linha em hz_loja apontando para elas; nas outras, tudo aqui devolve null. */

export type ItemSalao = { id: string; nome: string; preco: number; qtd: number; obs?: string; sug?: boolean };
export type PedidoSalao = {
  id: string; mesa: string; itens: ItemSalao[]; status: 'novo' | 'preparando' | 'pronto' | 'entregue';
  criado: number; pago?: boolean; pagoEm?: number; tPronto?: number; origem?: 'delivery'; numero?: number; total?: number;
};
export type Chamado = { id: string; mesa: string; tipo: 'garcom' | 'conta'; status: 'aberto' | 'indo' | 'ok'; criado: number; motivo?: string; pagamento?: string; pessoas?: number };
export type Solicitacao = { id: string; mesa: string; status: 'aberto' | 'ok' | 'recusado'; criado: number; itens: { id: string; nome?: string; preco?: number; qtd: number; sug?: boolean }[]; obs?: string };
export type Conta = { id: string; mesa: string; total: number; pagoEm: number; partes?: { forma: string; valor: number }[] };
export type Pessoa = { uid: string; nome: string; papel: 'dono' | 'garcom' | 'cozinha' };
export type Salao = { loja: string; mesas: number; site: string | null };

export async function salaoDaLoja(lojaId: string): Promise<Salao | null> {
  const { data } = await db().from('hz_loja').select('loja,mesas,site').eq('loja_delivery', lojaId).maybeSingle();
  return data ? { loja: data.loja, mesas: data.mesas || 12, site: data.site } : null;
}

type Linha = { caminho: string; valor: Record<string, unknown> };
const comId = <T,>(l: Linha[] | null) => (l || []).map((r) => ({ ...(r.valor as object), id: r.caminho.split('/')[1] }) as T);

/** Tudo que está acontecendo agora no salão (para a tela inicial do painel, consultada a cada poucos segundos). */
export async function salaoAgora(hz: string) {
  const agora = Date.now(), desde = String(agora - 36 * 3600e3);
  const hoje = String(inicioDia().getTime());
  const q = (colecao: string) => db().from('hz_no').select('caminho,valor').eq('loja', hz).eq('colecao', colecao);
  const [ped, cha, sol, con, esg] = await Promise.all([
    q('pedidos').gte('valor->>criado', desde).limit(1000),
    q('chamados').gte('valor->>criado', String(agora - 12 * 3600e3)).neq('valor->>status', 'ok').limit(300),
    q('solicitacoes').eq('valor->>status', 'aberto').limit(300),
    q('contas').gte('valor->>pagoEm', hoje).limit(1000),
    db().from('hz_no').select('caminho', { count: 'exact', head: true }).eq('loja', hz).eq('colecao', 'esgotados'),
  ]);
  const pedidos = comId<PedidoSalao>(ped.data as Linha[]);
  const doSalao = pedidos.filter((p) => p.origem !== 'delivery');
  // mesa aberta = tem pedido ainda não pago
  const mesas = new Map<string, { mesa: string; total: number; desde: number; itens: number; pedidos: number }>();
  for (const p of doSalao) {
    if (p.pago) continue;
    const m = mesas.get(p.mesa) || { mesa: p.mesa, total: 0, desde: p.criado, itens: 0, pedidos: 0 };
    m.total += p.itens.reduce((s, i) => s + i.preco * i.qtd, 0);
    m.itens += p.itens.reduce((s, i) => s + i.qtd, 0); m.pedidos++; m.desde = Math.min(m.desde, p.criado);
    mesas.set(p.mesa, m);
  }
  const contas = comId<Conta>(con.data as Linha[]);
  // o pedido da mesa mostra nome e preço do cardápio (é esse preço que vai para a conta)
  const solicitacoes = comId<Solicitacao>(sol.data as Linha[]).sort((a, b) => a.criado - b.criado);
  const ids = [...new Set(solicitacoes.flatMap((x) => x.itens.map((i) => i.id)))];
  if (ids.length) {
    const { data: vinc } = await db().from('hz_vinculo').select('item,produto:pd_produtos(nome,preco)').in('item', ids);
    const cat = new Map((vinc || []).map((v) => [v.item as string, v.produto as unknown as { nome: string; preco: number }]));
    for (const x of solicitacoes) x.itens = x.itens.map((i) => (cat.has(i.id) ? { ...i, nome: cat.get(i.id)!.nome, preco: Number(cat.get(i.id)!.preco) } : i));
  }
  return {
    cozinha: pedidos.filter((p) => p.status !== 'entregue').sort((a, b) => a.criado - b.criado),
    chamados: comId<Chamado>(cha.data as Linha[]).sort((a, b) => a.criado - b.criado),
    solicitacoes,
    mesasAbertas: [...mesas.values()].sort((a, b) => Number(a.mesa) - Number(b.mesa)),
    hoje: { total: r2(contas.reduce((s, c) => s + Number(c.total || 0), 0)), contas: contas.length },
    esgotados: esg.count || 0,
  };
}

/** Vendas do salão (contas fechadas) do mês, para a aba Salão. */
export async function salaoVendas(hz: string) {
  const mes = inicioMes(), mesAnt = inicioMes(new Date(), -1), dia = inicioDia().getTime();
  const { data } = await db().from('hz_no').select('caminho,valor').eq('loja', hz).eq('colecao', 'contas')
    .gte('valor->>pagoEm', String(mesAnt.getTime())).limit(5000);
  const contas = comId<Conta>(data as Linha[]).sort((a, b) => b.pagoEm - a.pagoEm);
  const doMes = contas.filter((c) => c.pagoEm >= mes.getTime()), ant = contas.filter((c) => c.pagoEm < mes.getTime());
  const soma = (l: Conta[]) => r2(l.reduce((s, c) => s + Number(c.total || 0), 0));
  const formas: Record<string, number> = {};
  for (const c of doMes) for (const p of c.partes || []) formas[p.forma] = r2((formas[p.forma] || 0) + Number(p.valor || 0));
  const hoje = doMes.filter((c) => c.pagoEm >= dia);
  return {
    hoje: { total: soma(hoje), contas: hoje.length, lista: hoje },
    mes: { total: soma(doMes), contas: doMes.length, ticket: doMes.length ? r2(soma(doMes) / doMes.length) : 0 },
    mesAnterior: soma(ant), formas,
  };
}

export async function equipeSalao(hz: string): Promise<Pessoa[]> {
  const { data } = await db().from('hz_no').select('caminho,valor').eq('loja', hz).eq('colecao', 'equipe');
  return (data as Linha[] || []).map((r) => ({ uid: r.caminho.split('/')[1], ...(r.valor as { nome: string; papel: Pessoa['papel'] }) }))
    .sort((a, b) => ['dono', 'garcom', 'cozinha'].indexOf(a.papel) - ['dono', 'garcom', 'cozinha'].indexOf(b.papel));
}

/** Grava no salão pela mesma função que as telas da equipe usam (mantém os gatilhos e as regras). */
export async function gravarSalao(hz: string, ops: { c: string; v: unknown }[]) {
  const { error } = await db().rpc('hz_gravar', { p_loja: hz, p_ops: ops });
  if (error) throw new Error(error.message);
}

export async function lerNo<T>(hz: string, caminho: string): Promise<T | null> {
  const { data } = await db().from('hz_no').select('valor').eq('loja', hz).eq('caminho', caminho).maybeSingle();
  return (data?.valor as T) ?? null;
}

function inicioDia() {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const [a, m, dd] = d.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, dd, 3));
}
const r2 = (n: number) => Math.round(n * 100) / 100;
