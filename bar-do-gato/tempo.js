// Medidor de velocidade: abra qualquer tela com ?tempo=1 para ver quanto ela levou para abrir.
// Não roda para ninguém sem esse parâmetro.
const ms = n => n == null ? "—" : `${Math.round(n)} ms`;
const esperar = () => new Promise(r => {
  if (performance.getEntriesByName("pronto").length) return r();
  const t0 = Date.now(), iv = setInterval(() => { if (performance.getEntriesByName("pronto").length || Date.now() - t0 > 8000) { clearInterval(iv); r(); } }, 50);
});
let lcp = null;
try { new PerformanceObserver(l => { const e = l.getEntries(); lcp = e[e.length - 1].startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {}
await esperar();
await new Promise(r => setTimeout(r, 300));
const nav = performance.getEntriesByType("navigation")[0] || {};
const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
const pronto = performance.getEntriesByName("pronto")[0]?.startTime;
const recursos = performance.getEntriesByType("resource");
const kb = Math.round((recursos.reduce((s, r) => s + (r.transferSize || 0), 0) + (nav.transferSize || 0)) / 1024);
const d = document.createElement("div");
d.id = "medidor-tempo";
d.style.cssText = "position:fixed;left:8px;top:8px;z-index:2147483647;background:#000;color:#0f0;font:600 13px/1.5 monospace;padding:8px 10px;border-radius:8px;white-space:pre;pointer-events:none";
d.textContent = [
  `servidor      ${ms(nav.responseStart)}`,
  `1ª pintura    ${ms(fcp)}`,
  `maior pintura ${ms(lcp)}`,
  `tela pronta   ${ms(pronto)}`,
  `carregado     ${ms(nav.loadEventEnd)}`,
  `${recursos.length + 1} arquivos · ${kb} KB`,
].join("\n");
document.body.appendChild(d);
