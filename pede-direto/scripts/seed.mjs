// Cria a loja de demonstração "Pizzaria do Beto" e o usuário administrador da Queiroz.
// Uso: node --env-file=.env.local scripts/seed.mjs
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import * as arte from './arte.mjs';

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
const SLUG = 'pizzaria-do-beto';

async function subir(caminho, svg) {
  must(await sb.storage.from('pede-direto').upload(caminho, Buffer.from(svg), { contentType: 'image/svg+xml', upsert: true }));
  return sb.storage.from('pede-direto').getPublicUrl(caminho).data.publicUrl;
}

// admin da Queiroz
const ADMIN = process.env.ADMIN_EMAIL || 'admin@pededireto.app';
const { data: adm } = await sb.from('pd_usuarios').select('id').eq('email', ADMIN).maybeSingle();
let senhaAdmin = null;
if (!adm) {
  senhaAdmin = process.env.ADMIN_SENHA || randomBytes(9).toString('base64url');
  must(await sb.from('pd_usuarios').insert({ nome: 'Queiroz Gestão', email: ADMIN, senha_hash: bcrypt.hashSync(senhaAdmin, 10), papel: 'admin' }));
}

// loja demo (recria do zero)
await sb.from('pd_lojas').delete().eq('slug', SLUG);
const pasta = `demo/${SLUG}`;
const horarios = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), { ativo: d !== 1, abre: '18:00', fecha: d === 5 || d === 6 ? '00:30' : '23:30' }]));
const loja = must(await sb.from('pd_lojas').insert({
  slug: SLUG, nome: 'Pizzaria do Beto', cor: '#E4572E', whatsapp: '34997772264', instagram: '@pizzariadobeto',
  endereco: 'Rua Exemplo, 100 · Centro', cidade: 'Frutal', chave_pix: 'pix@pizzariadobeto.com.br', nome_pix: 'Pizzaria do Beto', cidade_pix: 'Frutal',
  taxa_ifood: 27, meta_direto: 50, google_review_url: 'https://search.google.com/local/writereview?placeid=EXEMPLO',
  horarios, modo_abertura: 'aberta', pedido_minimo: 30, tempo_entrega: '40 a 55 min',
  fidelidade: { tipo: 'selos', meta: 8, premio: '1 pizza grande', premio_valor: 69, cashback_pct: 5 },
  cupom_sacola: 'DIRETO10', oferta_sacola: 'Na próxima, peça direto e ganhe R$ 10 de desconto',
  plano: 'pro', assinatura_status: 'ativa', assinatura_vence: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
}).select('*').single());
const [logoUrl, capaUrl] = await Promise.all([subir(`${pasta}/logo.svg`, arte.logo()), subir(`${pasta}/capa.svg`, arte.capa())]);
must(await sb.from('pd_lojas').update({ logo_url: logoUrl, capa_url: capaUrl }).eq('id', loja.id));

const dono = 'beto@demo.com';
await sb.from('pd_usuarios').delete().eq('email', dono);
must(await sb.from('pd_usuarios').insert({ loja_id: loja.id, nome: 'Beto', email: dono, senha_hash: bcrypt.hashSync('demo1234', 10), papel: 'dono' }));

const cats = must(await sb.from('pd_categorias').insert([
  { loja_id: loja.id, nome: 'Pizzas salgadas', ordem: 1 },
  { loja_id: loja.id, nome: 'Pizzas doces', ordem: 2 },
  { loja_id: loja.id, nome: 'Lanches', ordem: 3 },
  { loja_id: loja.id, nome: 'Bebidas', ordem: 4 },
]).select('*'));
const C = Object.fromEntries(cats.map((c) => [c.nome, c.id]));

const tamanhoBorda = [
  { nome: 'Tamanho', min: 1, max: 1, opcoes: [{ nome: 'Média (6 fatias · 30 cm)', preco: 0 }, { nome: 'Grande (8 fatias · 35 cm)', preco: 12 }, { nome: 'Gigante (12 fatias · 45 cm)', preco: 24 }] },
  { nome: 'Borda recheada', min: 0, max: 1, opcoes: [{ nome: 'Catupiry', preco: 9 }, { nome: 'Cheddar', preco: 9 }, { nome: 'Chocolate', preco: 11 }] },
];
const pizzas = [
  ['Calabresa', 'Calabresa fatiada, cebola roxa, mussarela e orégano.', 49.9, { coberturas: [{ n: 16, cor: '#8E2B1E', tam: 13, brilho: true }, { n: 10, cor: '#9b5ba5', tam: 9, forma: 'anel' }] }, true],
  ['Margherita', 'Molho de tomate, mussarela, tomate e manjericão fresco.', 46.9, { coberturas: [{ n: 9, cor: '#E5484D', tam: 15 }, { n: 12, cor: '#2f8f3a', tam: 10, forma: 'folha' }] }, true],
  ['Portuguesa', 'Presunto, ovo, cebola, ervilha, azeitona e mussarela.', 54.9, { coberturas: [{ n: 8, cor: '#f7f1e3', tam: 13 }, { n: 22, cor: '#7cb342', tam: 4 }, { n: 10, cor: '#2b1d14', tam: 6 }, { n: 10, cor: '#f2a7a0', tam: 10 }] }, false],
  ['Frango com Catupiry', 'Frango desfiado temperado com Catupiry original.', 54.9, { coberturas: [{ n: 26, cor: '#e8c48a', tam: 8 }, { n: 10, cor: '#fffaf0', tam: 14 }] }, true],
  ['Quatro Queijos', 'Mussarela, provolone, parmesão e gorgonzola.', 56.9, { queijo: '#F9D77E', coberturas: [{ n: 14, cor: '#fff6dc', tam: 12 }, { n: 10, cor: '#cfd8c4', tam: 8 }] }, false],
  ['Bacon com Milho', 'Bacon crocante, milho verde e mussarela.', 52.9, { coberturas: [{ n: 14, cor: '#a8432f', tam: 9 }, { n: 30, cor: '#FFD23F', tam: 4 }] }, false],
];
const doces = [
  ['Chocolate com Morango', 'Chocolate ao leite com morangos frescos.', 52.9, true],
  ['Romeu e Julieta', 'Goiabada cremosa com mussarela.', 48.9, false],
];
const prods = [];
let ordem = 0;
for (const [nome, descricao, preco, cfg, destaque] of pizzas) {
  const url = await subir(`${pasta}/${nome.toLowerCase().replace(/[^a-z]+/g, '-')}.svg`, arte.pizza({ ...cfg, seed: ordem + 3 }));
  prods.push({ loja_id: loja.id, categoria_id: C['Pizzas salgadas'], nome, descricao, preco, foto_url: url, destaque, ordem: ordem++, grupos: tamanhoBorda });
}
for (const [nome, descricao, preco, destaque] of doces) {
  const url = await subir(`${pasta}/${nome.toLowerCase().replace(/[^a-z]+/g, '-')}.svg`, arte.doce());
  prods.push({ loja_id: loja.id, categoria_id: C['Pizzas doces'], nome, descricao, preco, foto_url: url, destaque, ordem: ordem++, grupos: tamanhoBorda.slice(0, 1) });
}
const burgerUrl = await subir(`${pasta}/x-burger.svg`, arte.burger());
prods.push({ loja_id: loja.id, categoria_id: C['Lanches'], nome: 'X-Bacon da Casa', descricao: 'Pão brioche, blend 160g, bacon, cheddar, alface e tomate.', preco: 32.9, foto_url: burgerUrl, ordem: ordem++, grupos: [{ nome: 'Adicionais', min: 0, max: 3, opcoes: [{ nome: 'Bacon extra', preco: 5 }, { nome: 'Ovo', preco: 3 }, { nome: 'Cheddar extra', preco: 4 }] }] });
for (const [nome, cor, preco] of [['Coca-Cola 2L', '#C8102E', 14], ['Guaraná 2L', '#2E7D32', 12], ['Lata 350ml', '#E4572E', 6.5]]) {
  const url = await subir(`${pasta}/${nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`, arte.lata(cor, nome.split(' ')[0].toUpperCase()));
  prods.push({ loja_id: loja.id, categoria_id: C['Bebidas'], nome, descricao: null, preco, foto_url: url, ordem: ordem++, grupos: [] });
}
must(await sb.from("pd_produtos").insert(prods.map((p) => ({ ...p, destaque: !!p.destaque }))));

must(await sb.from('pd_bairros').insert([
  ['Centro', 5], ['Jardim Alvorada', 7], ['Vila Esperança', 7], ['Ipê Amarelo', 8], ['Waldemar Marchi', 9], ['Retiro', 10],
].map(([nome, taxa]) => ({ loja_id: loja.id, nome, taxa }))));

must(await sb.from('pd_cupons').insert([
  { loja_id: loja.id, codigo: 'DIRETO10', tipo: 'valor', valor: 10, minimo: 40, primeiro_pedido: true, uso_unico: true },
  { loja_id: loja.id, codigo: 'FRETEGRATIS', tipo: 'frete', valor: 0, minimo: 50, primeiro_pedido: false, uso_unico: false },
]));

// histórico de exemplo para o painel ter números
const nomes = ['Rafael Melo', 'Ana Luíza', 'João Pedro', 'Bianca Costa', 'Lucas Andrade', 'Fernanda Lima', 'Carlos Souza', 'Mariana Rocha', 'Pedro Henrique', 'Juliana Alves', 'Diego Martins', 'Camila Nunes'];
const origens = ['sacola-ifood', 'sacola-ifood', 'sacola-ifood', 'instagram', 'instagram', 'indicacao', 'google', 'direto'];
const bairros = must(await sb.from('pd_bairros').select('*').eq('loja_id', loja.id));
const produtos = must(await sb.from('pd_produtos').select('*').eq('loja_id', loja.id));
const pz = produtos.filter((p) => p.categoria_id === C['Pizzas salgadas']);
const beb = produtos.filter((p) => p.categoria_id === C['Bebidas']);
let numero = 0;
const agora = Date.now();
for (let i = 0; i < nomes.length; i++) {
  const b = bairros[i % bairros.length];
  const tel = `3499${String(1000000 + i * 7919).slice(-7)}`;
  const cli = must(await sb.from('pd_clientes').insert({
    loja_id: loja.id, telefone: tel, nome: nomes[i], origem: origens[i % origens.length], opt_in: i % 3 !== 0, opt_in_em: new Date().toISOString(),
    endereco: { rua: 'Rua das Flores', numero: String(100 + i * 7), bairro: b.nome },
  }).select('*').single());
  // clientes "fiéis" pedem toda semana no mesmo dia; os últimos 3 sumiram há mais de 3 semanas
  const sumiu = i >= nomes.length - 3;
  const qtdPedidos = sumiu ? 3 : 2 + (i % 5);
  let total = 0, selos = 0, ultimo = null;
  for (let k = 0; k < qtdPedidos; k++) {
    const dias = (sumiu ? 25 : 0) + k * 7 + (i % 6);
    const quando = new Date(agora - dias * 864e5 - (i * 37 % 120) * 6e4);
    const p = pz[(i + k) % pz.length];
    const grande = (i + k) % 2 === 0;
    const unit = Number(p.preco) + (grande ? 12 : 0) + (i % 4 === 0 ? 9 : 0);
    const itens = [{ produto_id: p.id, nome: p.nome, qtd: 1, preco_unit: unit, total: unit, escolhas: [{ g: 'Tamanho', o: [grande ? 'Grande (8 fatias · 35 cm)' : 'Média (6 fatias · 30 cm)'] }, ...(i % 4 === 0 ? [{ g: 'Borda recheada', o: ['Catupiry'] }] : [])] }];
    if (k % 2 === 0) { const bb = beb[k % beb.length]; itens.push({ produto_id: bb.id, nome: bb.nome, qtd: 1, preco_unit: Number(bb.preco), total: Number(bb.preco), escolhas: [] }); }
    const subtotal = itens.reduce((s, x) => s + x.total, 0);
    const tot = Math.round((subtotal + Number(b.taxa)) * 100) / 100;
    numero++;
    must(await sb.from('pd_pedidos').insert({
      loja_id: loja.id, numero, cliente_id: cli.id, status: 'entregue', tipo: 'entrega', endereco: cli.endereco, bairro: b.nome, itens,
      subtotal, taxa_entrega: b.taxa, total: tot, pagamento: k % 3 === 0 ? 'dinheiro' : 'pix', pago: true,
      origem: k === 0 ? cli.origem : 'recompra', fidelidade_creditada: true, nota: k === 0 ? (i % 7 === 3 ? 3 : 5) : null,
      avaliado_em: k === 0 ? quando.toISOString() : null, clicou_google: k === 0 && i % 2 === 0, criado_em: quando.toISOString(), atualizado_em: quando.toISOString(),
    }));
    total += tot; selos++;
    if (!ultimo || quando > ultimo) ultimo = quando;
  }
  must(await sb.from('pd_clientes').update({ total_gasto: Math.round(total * 100) / 100, pedidos_count: qtdPedidos, selos: selos % 8, ultimo_pedido_em: ultimo.toISOString() }).eq('id', cli.id));
}
must(await sb.from('pd_lojas').update({ seq_pedido: numero }).eq('id', loja.id));
const mes = new Date(); mes.setDate(1);
must(await sb.from('pd_ifood_manuais').insert({ loja_id: loja.id, mes: mes.toISOString().slice(0, 10), pedidos: 60, valor: 3900 }));

console.log('Loja demo pronta: /' + SLUG);
console.log('Dono: ' + dono + ' / demo1234');
if (senhaAdmin) console.log('ADMIN criado: ' + ADMIN + ' / ' + senhaAdmin);
