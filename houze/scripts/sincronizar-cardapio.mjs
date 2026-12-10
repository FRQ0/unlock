// Leva o cardápio do salão (mesa/cardapio-dados.js) para a loja de delivery "sushi-houze".
// O cardápio do salão é a fonte da verdade: nome, descrição, preço, categoria e foto.
// Pode rodar quantas vezes quiser: atualiza o que mudou, cria o que é novo,
// desativa (sem apagar) o que saiu do salão, e liga o "esgotado" do salão ao delivery.
//
// Uso (de dentro da pasta pede-direto, que tem as chaves):
//   node --env-file=.env.local ../houze/scripts/sincronizar-cardapio.mjs
// Na primeira vez também cria a loja, o dono (dono@sushihouze.demo / demo1234), bairros e cupom.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(aqui, '../../pede-direto/package.json'));
const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');
const MENU = (await import(path.join(aqui, '../mesa/cardapio-dados.js'))).default;
const { PAR_DELIVERY } = await import(path.join(aqui, 'sugestoes-delivery.mjs'));

const SITE = process.env.SITE_HOUZE || 'https://sushi-houze.vercel.app';
const SLUG = 'sushi-houze', LOJA_SALAO = 'sushihouse';
// drink e dose não viajam bem: ficam só no salão
const SO_SALAO = new Set(['Drinks', 'Doses']);

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

// ---------- loja ----------
let loja = must(await sb.from('pd_lojas').select('*').eq('slug', SLUG).maybeSingle());
if (!loja) {
  const horarios = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), { ativo: d !== 1, abre: '18:00', fecha: d === 5 || d === 6 ? '00:00' : '23:30' }]));
  loja = must(await sb.from('pd_lojas').insert({
    slug: SLUG, nome: 'Sushi Höuze', cor: '#00BF00',
    logo_url: `${SITE}/mesa/logo.png`, capa_url: `${SITE}/mesa/fotos/c08.jpg`,
    whatsapp: '34999990000', instagram: '@sushihouze', endereco: 'Endereço do restaurante · Centro', cidade: 'Frutal',
    chave_pix: 'pix@sushihouze.demo', nome_pix: 'Sushi Houze', cidade_pix: 'Frutal',
    taxa_ifood: 27, meta_direto: 50, horarios, modo_abertura: 'auto', pedido_minimo: 40, tempo_entrega: '40 a 60 min',
    fidelidade: { tipo: 'selos', meta: 10, premio: 'Hot roll banana com creme de avelã (8un.)', premio_valor: 32, minimo: 60, cashback_pct: 0 },
    cupom_sacola: 'HOUZE10', oferta_sacola: 'Na próxima, peça direto pelo nosso link e ganhe R$ 10',
    plano: 'pro', assinatura_status: 'ativa', assinatura_vence: new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10),
  }).select('*').single());
  must(await sb.from('pd_usuarios').insert({ loja_id: loja.id, nome: 'Dono do Sushi Höuze', email: 'dono@sushihouze.demo', senha_hash: bcrypt.hashSync('demo1234', 10), papel: 'dono' }));
  must(await sb.from('pd_bairros').insert([
    ['Centro', 5], ['Estação', 6], ['Cidade Jardim', 7], ['Ipê Amarelo', 7], ['Vila Esperança', 8], ['Jardim do Bosque', 9],
  ].map(([nome, taxa]) => ({ loja_id: loja.id, nome, taxa }))));
  must(await sb.from('pd_cupons').insert({ loja_id: loja.id, codigo: 'HOUZE10', tipo: 'valor', valor: 10, minimo: 80, ativo: true }));
  console.log('Loja criada:', loja.id);
}
// salão e delivery ligados
must(await sb.from('hz_loja').upsert({ loja: LOJA_SALAO, loja_delivery: loja.id, mesas: 12, site: SITE }));

// ---------- categorias (na ordem do cardápio do salão) ----------
const nomesCat = [...new Set(MENU.map((p) => p.cat))];
const catsAtuais = must(await sb.from('pd_categorias').select('id,nome').eq('loja_id', loja.id));
const catId = Object.fromEntries(catsAtuais.map((c) => [c.nome, c.id]));
for (const [i, nome] of nomesCat.entries()) {
  if (catId[nome]) must(await sb.from('pd_categorias').update({ ordem: i + 1 }).eq('id', catId[nome]));
  else catId[nome] = must(await sb.from('pd_categorias').insert({ loja_id: loja.id, nome, ordem: i + 1 }).select('id').single()).id;
}

// ---------- produtos ----------
const vinculos = must(await sb.from('hz_vinculo').select('item,produto_id'));
const prodDe = Object.fromEntries(vinculos.map((v) => [v.item, v.produto_id]));
const esgotados = new Set(must(await sb.from('hz_no').select('caminho').eq('loja', LOJA_SALAO).eq('colecao', 'esgotados')).map((r) => r.caminho.split('/')[1]));
let criados = 0, atualizados = 0;
for (const [i, p] of MENU.entries()) {
  const dados = {
    loja_id: loja.id, categoria_id: catId[p.cat], nome: p.nome, descricao: p.desc || null, preco: p.preco,
    foto_url: p.foto ? `${SITE}/mesa/${p.foto}` : null, ordem: i + 1,
    ativo: !SO_SALAO.has(p.cat), esgotado: esgotados.has(p.id), destaque: p.cat === 'Combos' && !!p.foto && i < 40,
  };
  if (prodDe[p.id]) { must(await sb.from('pd_produtos').update(dados).eq('id', prodDe[p.id])); atualizados++; }
  else {
    const novo = must(await sb.from('pd_produtos').insert(dados).select('id').single());
    must(await sb.from('hz_vinculo').insert({ item: p.id, produto_id: novo.id }));
    prodDe[p.id] = novo.id; criados++;
  }
}
// o que saiu do cardápio do salão fica inativo no delivery (pedidos antigos continuam apontando para ele)
const noSalao = new Set(MENU.map((p) => p.id));
const sairam = vinculos.filter((v) => !noSalao.has(v.item)).map((v) => v.produto_id);
if (sairam.length) must(await sb.from('pd_produtos').update({ ativo: false }).in('id', sairam));

// ---------- "Combina com": as mesmas regras de sugestão do salão ----------
for (const p of MENU) {
  const ids = PAR_DELIVERY(p).map((x) => prodDe[x]).filter(Boolean).filter((x) => x !== prodDe[p.id]).slice(0, 3);
  must(await sb.from('pd_produtos').update({ sugestoes: ids }).eq('id', prodDe[p.id]));
}

console.log(`Cardápio sincronizado: ${criados} criados, ${atualizados} atualizados, ${sairam.length} desativados.`);
console.log(`Loja: ${SITE}/${SLUG}`);
