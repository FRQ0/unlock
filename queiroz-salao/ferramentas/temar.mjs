// Uma vez só: troca as cores fixas do modelo (Sabor) por variáveis (--p-*) no CSS de base/,
// para a cor de cada casa (ou da Queiroz Gestão, na equipe) entrar na hora, sem montar de novo.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const B = new URL("../base/", import.meta.url).pathname;
const PAL = {
  fundo: "16110D", fundo2: "201812", fundo3: "2A2018", fundo4: "33271D", acento: "CC9338", acento2: "EBCD94",
  tinta: "F7EFE2", apagado: "B9A993", sombra: "0C0907", fogo: "C9500F", fogoEscuro: "A8400B", brasa: "66330A",
  tintaSuave: "D6C8B2", bege: "C9B9A0", fundoQuente: "241B14", acentoEscuro: "A8752A",
};
const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
function css(t) {
  for (const [k, h] of Object.entries(PAL)) {
    t = t.replace(new RegExp("#" + h + "(?![0-9A-Fa-f])", "gi"), `var(--p-${k})`);
    const [r, g, b] = rgb(h);
    t = t.replace(new RegExp(`rgba\\(\\s*${r}\\s*,\\s*${g}\\s*,\\s*${b}\\s*,\\s*([0-9.]+)\\s*\\)`, "g"),
      (_, a) => `color-mix(in srgb,var(--p-${k}) ${+(a * 100).toFixed(1)}%,transparent)`);
    t = t.replace(new RegExp(`rgb\\(\\s*${r}\\s*,\\s*${g}\\s*,\\s*${b}\\s*\\)`, "g"), `var(--p-${k})`);
  }
  return t;
}
for (const f of readdirSync(B)) {
  const p = B + f;
  if (f.endsWith(".css")) { writeFileSync(p, css(readFileSync(p, "utf8"))); continue; }
  if (!f.endsWith(".html")) continue;
  let t = readFileSync(p, "utf8");
  t = t.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (_, a, b, c) => a + css(b) + c);
  t = t.replace(/style="([^"]*)"/g, (_, s) => `style="${css(s)}"`);
  writeFileSync(p, t);
}
console.log("ok");
for (const f of ["vitrine.js", "estoque.js"]) writeFileSync(B + f, css(readFileSync(B + f, "utf8")));
console.log("ok js");
