// Gera modelos 3D leves (.glb) para a loja de exemplo e liga nos produtos.
// Uso: node --env-file=.env.local scripts/modelos3d.mjs
// Os modelos são feitos só com formas simples (cilindros e esferas), ficam com poucos KB e abrem rápido no celular.
import { Document, NodeIO } from '@gltf-transform/core';
import { createClient } from '@supabase/supabase-js';

// ---------- formas ----------
function cilindro({ r = 1, h = 0.1, y = 0, seg = 48, x = 0, z = 0, sx = 1, sz = 1, tampa = true }) {
  const pos = [], nor = [], idx = [];
  const add = (p, n) => { pos.push(...p); nor.push(...n); return pos.length / 3 - 1; };
  const y0 = y, y1 = y + h;
  // lado
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    add([x + c * r * sx, y0, z + s * r * sz], [c, 0, s]);
    add([x + c * r * sx, y1, z + s * r * sz], [c, 0, s]);
  }
  for (let i = 0; i < seg; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  if (tampa) for (const [yy, ny] of [[y1, 1], [y0, -1]]) {
    const centro = add([x, yy, z], [0, ny, 0]);
    const ini = pos.length / 3;
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; add([x + Math.cos(a) * r * sx, yy, z + Math.sin(a) * r * sz], [0, ny, 0]); }
    for (let i = 0; i < seg; i++) ny > 0 ? idx.push(centro, ini + i + 1, ini + i) : idx.push(centro, ini + i, ini + i + 1);
  }
  return { pos, nor, idx };
}

function esfera({ r = 1, x = 0, y = 0, z = 0, sy = 1, seg = 32, anel = 16, meia = false }) {
  const pos = [], nor = [], idx = [];
  const aneis = meia ? anel / 2 : anel;
  for (let j = 0; j <= aneis; j++) {
    const v = (j / anel) * Math.PI, sv = Math.sin(v), cv = Math.cos(v);
    for (let i = 0; i <= seg; i++) {
      const u = (i / seg) * Math.PI * 2;
      const n = [Math.cos(u) * sv, cv, Math.sin(u) * sv];
      pos.push(x + n[0] * r, y + n[1] * r * sy, z + n[2] * r);
      const l = Math.hypot(n[0], n[1] / sy, n[2]) || 1;
      nor.push(n[0] / l, n[1] / sy / l, n[2] / l);
    }
  }
  for (let j = 0; j < aneis; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + seg + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return { pos, nor, idx };
}

function caixa({ w = 1, h = 0.05, d = 1, x = 0, y = 0, z = 0, rot = 0 }) {
  const pos = [], nor = [], idx = [];
  const c = Math.cos(rot), s = Math.sin(rot);
  const R = ([px, py, pz]) => [x + px * c - pz * s, y + py, z + px * s + pz * c];
  const RN = ([nx, ny, nz]) => [nx * c - nz * s, ny, nx * s + nz * c];
  const faces = [
    [[0, 1, 0], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]], [[0, -1, 0], [[-1, -1, 1], [1, -1, 1], [1, -1, -1], [-1, -1, -1]]],
    [[1, 0, 0], [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, -1, -1], [-1, 1, -1], [-1, 1, 1]]],
    [[0, 0, 1], [[-1, -1, 1], [-1, 1, 1], [1, 1, 1], [1, -1, 1]]], [[0, 0, -1], [[1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, -1]]],
  ];
  for (const [n, vs] of faces) {
    const k = pos.length / 3;
    for (const [vx, vy, vz] of vs) { pos.push(...R([vx * w / 2, vy * h / 2, vz * d / 2])); nor.push(...RN(n)); }
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  return { pos, nor, idx };
}

const juntar = (lista) => {
  const out = { pos: [], nor: [], idx: [] };
  for (const g of lista) { const base = out.pos.length / 3; out.pos.push(...g.pos); out.nor.push(...g.nor); out.idx.push(...g.idx.map((i) => i + base)); }
  return out;
};

// gerador pseudoaleatório fixo (o modelo sai sempre igual)
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
function espalhar(n, raio, seed, minDist = 0.22) {
  const r = rng(seed), pts = [];
  let tent = 0;
  while (pts.length < n && tent++ < 2000) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * raio;
    const p = [Math.cos(a) * d, Math.sin(a) * d];
    if (pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > minDist)) pts.push(p);
  }
  return pts;
}

// ---------- montagem do arquivo ----------
// cm = maior medida real do prato; o arquivo sai em metros, então o AR já abre em tamanho real.
async function gerar(partes, cm) {
  const doc = new Document();
  const buf = doc.createBuffer();
  const mesh = doc.createMesh('prato');
  for (const { geo, cor, rug = 0.75 } of partes) {
    const mat = doc.createMaterial().setBaseColorFactor([...cor, 1]).setRoughnessFactor(rug).setMetallicFactor(0);
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(geo.pos)).setBuffer(buf))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(geo.nor)).setBuffer(buf))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(geo.idx)).setBuffer(buf))
      .setMaterial(mat);
    mesh.addPrimitive(prim);
  }
  let max = 0;
  for (const { geo } of partes) for (let i = 0; i < geo.pos.length; i += 3) max = Math.max(max, Math.abs(geo.pos[i]) * 2, Math.abs(geo.pos[i + 2]) * 2);
  const f = cm / 100 / max;
  const node = doc.createNode('prato').setMesh(mesh).setScale([f, f, f]);
  doc.createScene('cena').addChild(node);
  return new NodeIO().writeBinary(doc);
}

const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2); // sRGB → linear

function pizza(tipo) {
  const partes = [
    { geo: cilindro({ r: 1.0, h: 0.12, y: 0 }), cor: hex('#C98A3E'), rug: 0.9 },                        // massa
    { geo: cilindro({ r: 1.0, h: 0.07, y: 0.12 }), cor: hex('#D9A04F'), rug: 0.85 },                       // borda alta
    { geo: cilindro({ r: 0.88, h: 0.02, y: 0.19 }), cor: hex('#B8361E'), rug: 0.6 },                     // molho
    { geo: cilindro({ r: 0.85, h: 0.03, y: 0.2 }), cor: hex('#F3C96A'), rug: 0.45 },                   // queijo
  ];
  if (tipo === 'calabresa') {
    partes.push({ geo: juntar(espalhar(11, 0.66, 7).map(([x, z]) => cilindro({ r: 0.12, h: 0.03, y: 0.23, x, z, seg: 24 }))), cor: hex('#8E2A1C'), rug: 0.55 });
    partes.push({ geo: juntar(espalhar(9, 0.7, 19, 0.18).map(([x, z]) => cilindro({ r: 0.07, h: 0.025, y: 0.24, x, z, seg: 18 }))), cor: hex('#9C5BA8'), rug: 0.5 }); // cebola roxa
  } else {
    partes.push({ geo: juntar(espalhar(7, 0.6, 3).map(([x, z]) => cilindro({ r: 0.14, h: 0.03, y: 0.23, x, z, seg: 24 }))), cor: hex('#D8331F'), rug: 0.4 }); // tomate
    partes.push({ geo: juntar(espalhar(8, 0.68, 41, 0.15).map(([x, z], i) => caixa({ w: 0.16, h: 0.015, d: 0.07, x, y: 0.245, z, rot: i }))), cor: hex('#2F8A3A'), rug: 0.6 }); // manjericão
    partes.push({ geo: juntar(espalhar(6, 0.62, 77, 0.2).map(([x, z]) => cilindro({ r: 0.1, h: 0.02, y: 0.235, x, z, seg: 20 }))), cor: hex('#FFF4DC'), rug: 0.4 }); // mussarela de búfala
  }
  return gerar(partes, 30); // pizza média, 30 cm
}

function burger() {
  const gergelim = espalhar(22, 0.62, 5, 0.14).map(([x, z]) => {
    const d = Math.hypot(x, z) / 0.95;
    const y = 0.92 + Math.sqrt(Math.max(0, 1 - d * d)) * 0.5;
    return esfera({ r: 0.035, x, y, z, sy: 0.6, seg: 8, anel: 6 });
  });
  return gerar([
    { geo: cilindro({ r: 0.92, h: 0.22, y: 0 }), cor: hex('#C7843D'), rug: 0.8 },                     // pão de baixo
    { geo: cilindro({ r: 1.02, h: 0.06, y: 0.22, seg: 14 }), cor: hex('#4FA43A'), rug: 0.7 },          // alface (ondulada)
    { geo: cilindro({ r: 0.98, h: 0.22, y: 0.28 }), cor: hex('#5A3220'), rug: 0.9 },                  // carne
    { geo: caixa({ w: 1.7, h: 0.04, d: 1.7, y: 0.52, rot: 0.4 }), cor: hex('#F5B731'), rug: 0.4 },     // queijo
    { geo: cilindro({ r: 0.86, h: 0.08, y: 0.54 }), cor: hex('#D63A26'), rug: 0.45 },                 // tomate
    { geo: juntar([0, 1, 2].map((i) => caixa({ w: 1.5, h: 0.04, d: 0.2, y: 0.64, z: -0.3 + i * 0.3, rot: 0.15 * (i - 1) }))), cor: hex('#9B3B22'), rug: 0.6 }, // bacon
    { geo: cilindro({ r: 0.95, h: 0.22, y: 0.7 }), cor: hex('#C98B42'), rug: 0.8 },                   // pão de cima (base)
    { geo: esfera({ r: 0.95, y: 0.92, sy: 0.5, meia: true, seg: 40 }), cor: hex('#D2934A'), rug: 0.7 }, // pão de cima (cúpula)
    { geo: juntar(gergelim), cor: hex('#FBF1D8'), rug: 0.5 },
  ], 12); // lanche com 12 cm de largura
}

// ---------- envio ----------
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: loja } = await sb.from('pd_lojas').select('id').eq('slug', 'pizzaria-do-beto').single();
if (!loja) throw new Error('Rode o seed antes (loja pizzaria-do-beto).');

const cm = { Calabresa: 30, Margherita: 30, 'X-Bacon da Casa': 12 };
const modelos = { Calabresa: await pizza('calabresa'), Margherita: await pizza('margherita'), 'X-Bacon da Casa': await burger() };
for (const [nome, bin] of Object.entries(modelos)) {
  const caminho = `${loja.id}/3d/${nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.glb`;
  const up = await sb.storage.from('pede-direto').upload(caminho, Buffer.from(bin), { contentType: 'model/gltf-binary', upsert: true });
  if (up.error) throw up.error;
  const url = sb.storage.from('pede-direto').getPublicUrl(caminho).data.publicUrl + `?v=${Date.now()}`;
  const { error } = await sb.from('pd_produtos').update({ modelo_url: url, video_url: null, destaque: true, tamanho_cm: cm[nome] }).eq('loja_id', loja.id).eq('nome', nome);
  if (error) throw error;
  console.log(`${nome}: ${(bin.byteLength / 1024).toFixed(0)} KB`);
}

// "Combina com" da loja de exemplo
const { data: prods } = await sb.from('pd_produtos').select('id,nome').eq('loja_id', loja.id);
const id = (n) => prods.find((p) => p.nome.startsWith(n))?.id;
const regras = {
  pizza: ['Guaraná', 'Coca', 'Lata'],
  lanche: ['Lata', 'Coca', 'Guaraná'],
};
for (const p of prods) {
  const grupo = /X-|Burger|Lanche/i.test(p.nome) ? 'lanche' : /Guaraná|Coca|Refri|Suco|Água|Chocolate|Romeu|Batata|Sobremesa/i.test(p.nome) ? null : 'pizza';
  if (!grupo) continue;
  const sugs = regras[grupo].map(id).filter(Boolean).filter((x) => x !== p.id).slice(0, 3);
  await sb.from('pd_produtos').update({ sugestoes: sugs }).eq('id', p.id);
}
console.log('sugestões ligadas');

// Tamanhos da pizza com a medida no nome: o 3D na mesa muda de tamanho conforme a opção escolhida.
const novos = { 'Média (6 fatias)': 'Média (6 fatias · 30 cm)', 'Grande (8 fatias)': 'Grande (8 fatias · 35 cm)', 'Gigante (12 fatias)': 'Gigante (12 fatias · 45 cm)' };
const { data: comGrupos } = await sb.from('pd_produtos').select('id,grupos').eq('loja_id', loja.id);
for (const p of comGrupos) {
  let mudou = false;
  const grupos = (p.grupos || []).map((g) => ({ ...g, opcoes: g.opcoes.map((o) => (novos[o.nome] ? ((mudou = true), { ...o, nome: novos[o.nome] }) : o)) }));
  if (mudou) await sb.from('pd_produtos').update({ grupos }).eq('id', p.id);
}
console.log('tamanhos com cm');
