// Movimento de DEMONSTRAÇÃO para o Sushi Höuze: clientes, pedidos de delivery dos últimos 90 dias,
// avaliações, pedidos do iFood lançados no Desmame e contas fechadas do salão (últimos 60 dias).
// Serve para ver como ficam Resultados, Clientes (fiéis, sumindo, aceitam promoção), Desmame e Salão.
// Tudo que ele cria é marcado e sai inteiro com --apagar.
//
// Uso (de dentro da pasta pede-direto, que tem as chaves):
//   node --env-file=.env.local ../houze/scripts/movimento-demo.mjs           (cria)
//   node --env-file=.env.local ../houze/scripts/movimento-demo.mjs --apagar  (apaga só o que é demo)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(aqui, '../../pede-direto/package.json'));
const { createClient } = require('@supabase/supabase-js');

const SLUG = 'sushi-houze', LOJA_SALAO = 'sushihouse';
const TEL = '349990';               // telefones fictícios de demonstração começam assim
const CONTA = 'contas/demo';        // contas do salão de demonstração começam assim
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
const loja = must(await sb.from('pd_lojas').select('*').eq('slug', SLUG).single());

// ---------- apagar ----------
async function apagar() {
  const clis = must(await sb.from('pd_clientes').select('id').eq('loja_id', loja.id).like('telefone', `${TEL}%`));
  const ids = clis.map((c) => c.id);
  for (let i = 0; i < ids.length; i += 100) {
    const lote = ids.slice(i, i + 100);
    must(await sb.from('pd_fidelidade_mov').delete().in('cliente_id', lote));
    must(await sb.from('pd_pedidos').delete().in('cliente_id', lote));
  }
  for (let i = 0; i < ids.length; i += 100) must(await sb.from('pd_clientes').delete().in('id', ids.slice(i, i + 100)));
  must(await sb.from('pd_ifood_manuais').delete().eq('loja_id', loja.id));
  const { data: ult } = await sb.from('pd_pedidos').select('numero').eq('loja_id', loja.id).order('numero', { ascending: false }).limit(1).maybeSingle();
  must(await sb.from('pd_lojas').update({ seq_pedido: ult?.numero || 0 }).eq('id', loja.id));
  let contas = 0;
  for (;;) {
    const l = must(await sb.from('hz_no').select('caminho').eq('loja', LOJA_SALAO).like('caminho', `${CONTA}%`).limit(400));
    if (!l.length) break;
    must(await sb.rpc('hz_gravar', { p_loja: LOJA_SALAO, p_ops: l.map((r) => ({ c: r.caminho, v: null })) }));
    contas += l.length;
  }
  console.log(`Apagado: ${ids.length} clientes de demonstração (com os pedidos), lançamentos do iFood e ${contas} contas do salão.`);
}

if (process.argv.includes('--apagar')) { await apagar(); process.exit(0); }
await apagar(); // recomeça do zero para não duplicar

// ---------- sorteio repetível ----------
let semente = 20261210;
const rnd = () => { semente = (semente * 1664525 + 1013904223) % 4294967296; return semente / 4294967296; };
const entre = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const um = (l) => l[Math.floor(rnd() * l.length)];
const peso = (pares) => { let t = pares.reduce((s, [, p]) => s + p, 0) * rnd(); for (const [v, p] of pares) if ((t -= p) <= 0) return v; return pares[0][0]; };
const r2 = (n) => Math.round(n * 100) / 100;

// ---------- datas: só dias abertos (ter a dom), à noite, horário de Brasília ----------
const AGORA = Date.now(), DIA = 864e5;
function noite(diasAtras) {
  let d = new Date(AGORA - diasAtras * DIA);
  const semana = (x) => new Date(x.getTime() - 3 * 36e5).getUTCDay();
  if (semana(d) === 1) d = new Date(d.getTime() - DIA); // segunda é fechado
  const brt = new Date(d.getTime() - 3 * 36e5);
  const h = peso([[18, 1], [19, 3], [20, 5], [21, 4], [22, 2], [23, 1]]);
  return new Date(Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate(), h + 3, entre(0, 59), entre(0, 59)));
}
const diaPesado = () => { // sexta e sábado vendem mais
  for (;;) { const n = entre(1, 89); const s = new Date(AGORA - n * DIA - 3 * 36e5).getUTCDay(); if (s === 1) continue; if ((s === 5 || s === 6) || rnd() < 0.55) return n; }
};

// ---------- cardápio e bairros ----------
const prods = must(await sb.from('pd_produtos').select('id,nome,preco,categoria:pd_categorias(nome)').eq('loja_id', loja.id).eq('ativo', true));
const combos = prods.filter((p) => /combo|barca/i.test(p.categoria?.nome || '') || /combo|barca/i.test(p.nome));
const pratos = prods.filter((p) => !combos.includes(p) && !/bebida|refri|suco/i.test(p.categoria?.nome || ''));
const bebidas = prods.filter((p) => /bebida|refri|suco/i.test(p.categoria?.nome || ''));
const bairros = must(await sb.from('pd_bairros').select('nome,taxa').eq('loja_id', loja.id).eq('ativo', true));

const NOMES = ['Ana', 'Bruno', 'Camila', 'Diego', 'Eduarda', 'Felipe', 'Gabriela', 'Henrique', 'Isabela', 'João', 'Karina', 'Lucas', 'Mariana', 'Nicolas', 'Olivia', 'Pedro', 'Rafaela', 'Samuel', 'Tatiane', 'Vinícius', 'Yasmin', 'Leonardo', 'Beatriz', 'Gustavo', 'Larissa', 'Matheus', 'Natália', 'Rodrigo', 'Sofia', 'Thiago', 'Vitória', 'André', 'Carla', 'Daniel', 'Elisa', 'Fábio', 'Giovana', 'Igor', 'Júlia', 'Marcelo'];
const SOBRE = ['Silva', 'Souza', 'Oliveira', 'Costa', 'Pereira', 'Almeida', 'Ferreira', 'Rodrigues', 'Gomes', 'Martins', 'Ribeiro', 'Carvalho', 'Rocha', 'Lima', 'Araújo', 'Mendes'];
const RUAS = ['Rua Goiás', 'Av. Brasil', 'Rua Minas Gerais', 'Rua Rio de Janeiro', 'Av. Juscelino', 'Rua Bahia', 'Rua Paraná', 'Rua São Paulo'];
const ELOGIOS = ['Chegou rapidinho e quentinho!', 'Melhor hot roll de Frutal', 'Tudo perfeito, como sempre', 'Combo muito bem servido', 'Amei o atendimento', null, null, null];
const RECLAMA = ['Demorou mais de uma hora', 'Veio faltando o shoyu', 'O hot chegou frio', 'Arroz do uramaki desmanchando'];

// ---------- perfis de cliente ----------
// fiel: pede sempre e pediu há pouco · sumindo: pedia e parou há 3+ semanas · ocasional: 2-3 pedidos · novo: 1 pedido
const PERFIS = [...Array(12).fill('fiel'), ...Array(10).fill('sumindo'), ...Array(24).fill('ocasional'), ...Array(22).fill('novo')];
const ORIGENS = [['sacola-ifood', 5], ['instagram', 3], ['google', 2], ['direto', 2]];

let seq = loja.seq_pedido || 0;
const pedidos = [], clientes = [];
PERFIS.forEach((perfil, k) => {
  const nome = `${NOMES[k % NOMES.length]} ${um(SOBRE)}`;
  const telefone = `${TEL}${String(10000 + k * 137).slice(-5)}`;
  const b = um(bairros);
  const endereco = { rua: um(RUAS), numero: String(entre(10, 1999)), bairro: b.nome };
  const origem = peso(ORIGENS);
  // dias (atrás) de cada pedido, do mais antigo para o mais novo
  let dias;
  if (perfil === 'fiel') { const n = entre(6, 13); dias = Array.from({ length: n }, () => diaPesado()).sort((a, b) => b - a); dias[dias.length - 1] = entre(1, 9); }
  else if (perfil === 'sumindo') { const n = entre(3, 6); const ult = entre(24, 55); dias = Array.from({ length: n }, (_, i) => Math.min(89, ult + i * entre(6, 12))).sort((a, b) => b - a); }
  else if (perfil === 'ocasional') { const n = entre(2, 3); dias = Array.from({ length: n }, () => diaPesado()).sort((a, b) => b - a); }
  else dias = [peso([[entre(1, 9), 3], [entre(10, 28), 2], [entre(29, 80), 1]])];
  dias = [...new Set(dias)].sort((a, b) => b - a);
  const optIn = perfil === 'fiel' ? rnd() < 0.9 : rnd() < 0.55;
  const fav = um(combos.length ? combos : pratos);
  const cli = { telefone, nome, endereco, origem, perfil, optIn, pedidos: [] };
  dias.forEach((d, i) => {
    const quando = noite(d);
    const itens = [];
    const add = (p, qtd, sug) => itens.push({ produto_id: p.id, nome: p.nome, qtd, preco_unit: Number(p.preco), total: r2(Number(p.preco) * qtd), escolhas: [], ...(sug ? { sug: true } : {}) });
    add(rnd() < 0.6 ? fav : um(combos.length && rnd() < 0.5 ? combos : pratos), 1);
    if (rnd() < 0.55) add(um(pratos), entre(1, 2));
    if (rnd() < 0.3) add(um(pratos), 1, true);
    if (bebidas.length && rnd() < 0.45) add(um(bebidas), entre(1, 3));
    const subtotal = r2(itens.reduce((s, x) => s + x.total, 0));
    const retirada = rnd() < 0.15;
    const taxa = retirada ? 0 : Number(b.taxa);
    const cupom = i === 0 && origem === 'sacola-ifood' && subtotal >= 80 ? loja.cupom_sacola : null;
    const desconto = cupom ? 10 : 0;
    const cancelado = rnd() < 0.03;
    const avaliou = !cancelado && rnd() < 0.45;
    const nota = avaliou ? peso([[5, 17], [4, 3], [3, 1], [2, 0.6]]) : null;
    seq += 1;
    cli.pedidos.push({
      numero: seq, status: cancelado ? 'cancelado' : 'entregue', tipo: retirada ? 'retirada' : 'entrega',
      endereco: retirada ? null : endereco, bairro: retirada ? null : b.nome, itens, subtotal, taxa_entrega: taxa, desconto,
      total: r2(subtotal + taxa - desconto), pagamento: peso([['pix', 6], ['cartao', 3], ['dinheiro', 1]]), pago: true,
      origem: i === 0 ? origem : rnd() < 0.6 ? 'recompra' : 'direto', cupom_codigo: cupom, fidelidade_creditada: !cancelado,
      nota, comentario: nota ? (nota <= 3 ? um(RECLAMA) : um(ELOGIOS)) : null,
      avaliado_em: nota ? new Date(quando.getTime() + 2 * 36e5).toISOString() : null,
      clicou_google: nota === 5 && rnd() < 0.45, criado_em: quando.toISOString(), atualizado_em: new Date(quando.getTime() + 50 * 6e4).toISOString(),
    });
  });
  clientes.push(cli);
});

// ---------- grava clientes e pedidos ----------
for (const c of clientes) {
  const validos = c.pedidos.filter((p) => p.status !== 'cancelado');
  const primeiro = c.pedidos[0].criado_em, ultimo = validos.at(-1)?.criado_em || primeiro;
  const row = must(await sb.from('pd_clientes').insert({
    loja_id: loja.id, telefone: c.telefone, nome: c.nome, endereco: c.endereco, origem: c.origem,
    opt_in: c.optIn, opt_in_em: c.optIn ? primeiro : null, selos: validos.length % 10, cashback: 0,
    total_gasto: r2(validos.reduce((s, p) => s + p.total, 0)), pedidos_count: validos.length, ultimo_pedido_em: ultimo, criado_em: primeiro,
  }).select('id').single());
  for (const p of c.pedidos) pedidos.push({ ...p, loja_id: loja.id, cliente_id: row.id });
}
for (let i = 0; i < pedidos.length; i += 200) must(await sb.from('pd_pedidos').insert(pedidos.slice(i, i + 200)));
must(await sb.from('pd_lojas').update({ seq_pedido: seq }).eq('id', loja.id));

// ---------- iFood lançado no Desmame: cada mês, um pouco menos iFood ----------
const mesBR = (off) => { const d = new Date(AGORA - 3 * 36e5); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + off, 1)).toISOString().slice(0, 10); };
const ifood = [[-2, 190], [-1, 150], [0, 95]].map(([off, n]) => ({ loja_id: loja.id, mes: mesBR(off), pedidos: n, valor: r2(n * 118.5) }));
must(await sb.from('pd_ifood_manuais').insert(ifood));

// ---------- salão: contas fechadas nos últimos 60 dias ----------
const ops = [];
for (let d = 1; d <= 60; d++) {
  const base = noite(d); const s = new Date(base.getTime() - 3 * 36e5).getUTCDay();
  if (s === 1) continue;
  const n = s === 5 || s === 6 ? entre(16, 24) : entre(7, 13);
  for (let k = 0; k < n; k++) {
    const pessoas = peso([[1, 1], [2, 5], [3, 2], [4, 3], [6, 1]]);
    const total = r2(pessoas * (entre(55, 140) + rnd()) );
    const formas = Array.from({ length: rnd() < 0.3 ? Math.min(pessoas, entre(2, 3)) : 1 }, () => peso([['Pix', 5], ['Cartão', 4], ['Dinheiro', 1]]));
    const parte = r2(total / formas.length);
    const pagoEm = noite(d).getTime() + entre(40, 120) * 6e4;
    ops.push({ c: `${CONTA}${pagoEm.toString(36)}${k}`, v: { mesa: String(entre(1, 12)), total, pagoEm, partes: formas.map((f, i) => ({ forma: f, valor: i === formas.length - 1 ? r2(total - parte * (formas.length - 1)) : parte })) } });
  }
}
for (let i = 0; i < ops.length; i += 400) must(await sb.rpc('hz_gravar', { p_loja: LOJA_SALAO, p_ops: ops.slice(i, i + 400) }));

const perfil = (p) => clientes.filter((c) => c.perfil === p).length;
console.log(`Criado: ${clientes.length} clientes (${perfil('fiel')} fiéis, ${perfil('sumindo')} sumindo, ${perfil('ocasional')} ocasionais, ${perfil('novo')} novos), ` +
  `${pedidos.length} pedidos de delivery, ${clientes.filter((c) => c.optIn).length} aceitam promoção, ${ops.length} contas do salão, iFood de 3 meses.`);
