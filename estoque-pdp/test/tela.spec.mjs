// Teste de ponta a ponta com o banco real. Uso: node test/tela.spec.mjs [url] [pasta-das-fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';

const URL = process.argv[2] || 'http://localhost:8765/';
const FOTOS = process.argv[3] || '.';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const browser = await chromium.launch({ proxy, args: ['--ignore-certificate-errors'] });
const erros = [];

for (const [nome, viewport] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1366, height: 768 }]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  // Contagens do teste ganham chave 'teste-…' para a limpeza apagar só elas.
  await page.addInitScript(() => { const o = crypto.randomUUID.bind(crypto); crypto.randomUUID = () => 'teste-' + o(); });
  page.on('pageerror', e => erros.push(`${nome}: ${e.message}`));
  page.on('dialog', d => d.accept());
  await page.clock.install({ time: new Date('2026-12-07T10:00:00-03:00') }); // segunda
  await page.goto(URL + '#contar');
  await page.getByRole('heading', { name: 'Hoje é segunda-feira' }).waitFor({ timeout: 20000 });
  const doDia = await page.locator('.grade').first().locator('.cartao-nome').allTextContents();
  assert.ok(doDia.includes('Coca-Cola') && doDia.includes('CAF'), `fornecedores de segunda: ${doDia}`);
  await page.screenshot({ path: `${FOTOS}/${nome}-contar.png`, fullPage: false });

  if (nome === 'celular') {
    await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
    await page.locator('.cartao', { has: page.locator('.cartao-nome', { hasText: /^Cotuba/ }) }).click();
    await page.getByRole('button', { name: 'Mais Cotuba zero' }).click();
    await page.getByRole('button', { name: 'Mais Cotuba zero' }).click();
    await page.getByLabel('Quantidade de Cotuba 2 L').fill('0');
    assert.equal(await page.locator('#progresso').textContent(), '2 de 9 contados');
    assert.equal(await page.locator('.abas').isVisible(), false, 'barra de baixo deve sumir com o teclado');
    await page.locator('h1').click();
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.abas').isVisible(), true, 'barra de baixo volta sem o teclado');
    await page.screenshot({ path: `${FOTOS}/${nome}-contagem.png` });
    await page.getByRole('button', { name: 'Enviar contagem' }).click();
    await page.getByText('Contagem enviada').waitFor();
  }

  await page.goto(URL + '#pedidos');
  const cotuba = page.locator('section.pedido', { hasText: 'Cotuba' });
  await cotuba.waitFor({ timeout: 20000 });
  // Espera a contagem do teste (Cotuba zero = 2) aparecer; pode haver uma contagem real mais antiga.
  await page.waitForFunction(() => {
    const sec = [...document.querySelectorAll('section.pedido')].find(s => s.textContent.includes('Cotuba'));
    return sec?.querySelector('tbody tr')?.cells[1]?.textContent.trim() === '2';
  }, null, { timeout: 20000 });
  const linhas = await cotuba.locator('tbody tr').evaluateAll(trs => trs.map(tr => [...tr.cells].slice(0, 2).map(td => td.textContent.trim())));
  assert.deepEqual(linhas[0], ['Cotuba zeroun', '2']);
  assert.deepEqual(linhas[1], ['Cotuba 2 Lun', '0']);
  assert.equal(linhas[2][1], '—');
  await page.screenshot({ path: `${FOTOS}/${nome}-pedidos.png` });
  if (nome === 'computador') {
    await cotuba.getByLabel('Pedir Cotuba zero').fill('5');
    await cotuba.getByLabel('Pedir Cotuba 600 ml').fill('2');
    await page.evaluate(() => { window.print = () => {}; });
    await cotuba.getByRole('button', { name: 'Imprimir' }).click();
    await page.emulateMedia({ media: 'print' });
    const cupom = page.locator('.cupom');
    assert.match(await cupom.innerText(), /5 un\s+Cotuba zero/);
    assert.match(await cupom.innerText(), /2 un\s+Cotuba 600 ml/);
    await cupom.screenshot({ path: `${FOTOS}/cupom-80mm.png` });
    await page.emulateMedia({ media: 'screen' });
    await cotuba.getByText('Salvo ✓').waitFor({ timeout: 10000 }); // o "Pedir" grava sozinho
    await page.goto(URL + '#historico');
    await page.getByRole('button', { name: 'Tudo' }).click();
    await page.getByText('Total por produto').waitFor({ timeout: 20000 });
    await page.screenshot({ path: `${FOTOS}/historico.png`, fullPage: true });
  }

  await page.goto(URL + '#produtos');
  await page.getByRole('heading', { name: 'Produtos' }).waitFor();
  await page.screenshot({ path: `${FOTOS}/${nome}-produtos.png` });
  await ctx.close();
}
await browser.close();
assert.deepEqual(erros, []);
console.log('tela ok');
