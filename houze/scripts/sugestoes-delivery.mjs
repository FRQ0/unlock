// Reaproveita as regras de sugestão do salão (mesa/sugestao.js) no "Combina com" do delivery.
// O arquivo do salão é usado como está; só trocamos a importação do cardápio.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const MENU = (await import(path.join(aqui, '../mesa/cardapio-dados.js'))).default;
globalThis.__ITEM_HOUZE = Object.fromEntries(MENU.map((p) => [p.id, p]));
const fonte = readFileSync(path.join(aqui, '../mesa/sugestao.js'), 'utf8')
  .replace(/import\s*\{\s*ITEM\s*\}\s*from\s*["']\.\/sistema\.js["'];?/, 'const ITEM = globalThis.__ITEM_HOUZE;');
const { sugerir } = await import('data:text/javascript;base64,' + Buffer.from(fonte).toString('base64'));

const SO_SALAO = new Set(['Drinks', 'Doses']);
export const PAR_DELIVERY = (p) => sugerir([{ id: p.id, qtd: 1 }], { n: 6, modo: 'pedido' })
  .map((x) => x.p).filter((x) => !SO_SALAO.has(x.cat)).map((x) => x.id);
