// Contagem sem internet fica guardada e vai sozinha quando a conexão volta. Uso: node test/offline.spec.mjs [url]
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL = process.argv[2] || 'http://localhost:8765/';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const browser = await chromium.launch({ proxy });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
  // Contagens do teste ganham chave 'teste-…' para a limpeza apagar só elas.
  await page.addInitScript(() => { const o = crypto.randomUUID.bind(crypto); crypto.randomUUID = () => 'teste-' + o(); });
page.on('dialog', d => d.accept());
await page.goto(URL + '#contar');
await page.getByRole('heading', { name: /Hoje é/ }).waitFor({ timeout: 20000 });
await page.locator('details', { hasText: 'Outros dias' }).locator('summary').click();
await page.locator('.cartao', { hasText: 'Líder' }).click();
await page.getByRole('button', { name: 'Mais Açúcar cristal' }).click();
await ctx.setOffline(true);
await page.getByRole('button', { name: 'Enviar contagem' }).click();
await page.getByText('Sem internet: vai ser enviada quando a conexão voltar').waitFor();
assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('estoque-fila')).length), 1);
await ctx.setOffline(false);
await page.getByText('Contagem enviada').waitFor({ timeout: 15000 });
assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('estoque-fila')).length), 0);
await browser.close();
console.log('offline ok');
