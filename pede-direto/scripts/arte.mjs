// Ilustrações simples (SVG) para a loja de demonstração. Sem depender de banco de imagens externo.
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function pizza({ molho = '#C8361B', queijo = '#F6C453', coberturas = [], seed = 7, fundo = '#20252E' }) {
  const r = rnd(seed);
  let tops = '';
  for (const t of coberturas) {
    for (let i = 0; i < t.n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 118;
      const x = 200 + Math.cos(a) * d, y = 200 + Math.sin(a) * d;
      tops += t.forma === 'folha'
        ? `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${t.tam}" ry="${(t.tam / 2).toFixed(1)}" fill="${t.cor}" transform="rotate(${(r() * 180).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`
        : t.forma === 'anel'
          ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${t.tam}" fill="none" stroke="${t.cor}" stroke-width="4"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${t.tam}" fill="${t.cor}"/>${t.brilho ? `<circle cx="${(x - t.tam / 3).toFixed(1)}" cy="${(y - t.tam / 3).toFixed(1)}" r="${(t.tam / 4).toFixed(1)}" fill="#fff" opacity=".25"/>` : ''}`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="b" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#3a2a22"/><stop offset="1" stop-color="${fundo}"/></radialGradient><radialGradient id="q" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fff3c4" stop-opacity=".55"/><stop offset="1" stop-color="${queijo}" stop-opacity="0"/></radialGradient></defs><rect width="400" height="400" fill="url(#b)"/><ellipse cx="200" cy="214" rx="172" ry="164" fill="#000" opacity=".35"/><circle cx="200" cy="200" r="168" fill="#D9963F"/><circle cx="200" cy="200" r="168" fill="none" stroke="#B8702A" stroke-width="6" stroke-dasharray="3 9"/><circle cx="200" cy="200" r="146" fill="${molho}"/><circle cx="200" cy="200" r="140" fill="${queijo}"/><circle cx="200" cy="200" r="140" fill="url(#q)"/>${tops}<g stroke="#8a5320" stroke-width="2" opacity=".35"><path d="M200 32V368M32 200H368M81 81L319 319M319 81L81 319"/></g></svg>`;
}

export function burger(fundo = '#20252E') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${fundo}"/><ellipse cx="200" cy="330" rx="150" ry="22" fill="#000" opacity=".35"/><path d="M70 300h260a20 20 0 0 1-20 26H90a20 20 0 0 1-20-26z" fill="#D9963F"/><rect x="62" y="262" width="276" height="40" rx="18" fill="#5a2e1a"/><path d="M58 250c40 22 70-10 100 8s60-14 90 4 60-6 94-12v14H58z" fill="#F6C453"/><path d="M62 232c30 18 50-6 80 6s50-12 80 2 60-8 116-8v20H62z" fill="#55B04A"/><rect x="70" y="214" width="260" height="22" rx="8" fill="#C8361B"/><path d="M70 214c0-80 60-120 130-120s130 40 130 120z" fill="#E09A45"/><g fill="#FFF3D6"><ellipse cx="150" cy="150" rx="7" ry="4"/><ellipse cx="200" cy="130" rx="7" ry="4"/><ellipse cx="250" cy="152" rx="7" ry="4"/><ellipse cx="180" cy="175" rx="7" ry="4"/><ellipse cx="230" cy="180" rx="7" ry="4"/></g></svg>`;
}

export function lata(cor, nome, fundo = '#20252E') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${fundo}"/><ellipse cx="200" cy="350" rx="80" ry="14" fill="#000" opacity=".35"/><rect x="130" y="70" width="140" height="280" rx="26" fill="${cor}"/><rect x="138" y="58" width="124" height="24" rx="10" fill="#C9C3B8"/><rect x="150" y="90" width="18" height="250" rx="9" fill="#fff" opacity=".18"/><text x="200" y="225" font-family="Arial Black,Arial" font-weight="900" font-size="30" fill="#fff" text-anchor="middle" transform="rotate(-90 200 210)">${nome}</text></svg>`;
}

export function doce(fundo = '#20252E') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${fundo}"/><ellipse cx="200" cy="300" rx="150" ry="30" fill="#000" opacity=".35"/><circle cx="200" cy="200" r="150" fill="#D9963F"/><circle cx="200" cy="200" r="130" fill="#4a2414"/><g fill="#E5484D">${[[150, 160], [240, 150], [200, 210], [140, 240], [260, 240], [205, 140]].map(([x, y]) => `<path d="M${x} ${y + 12}c-14-10-16-26-4-28 6-1 10 4 10 4s4-5 10-4c12 2 10 18-4 28l-6 4z"/>`).join('')}</g><g fill="#fff" opacity=".9">${[[175, 180], [225, 190], [180, 260], [235, 270], [120, 200], [280, 200]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('')}</g></svg>`;
}

export function capa() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 500"><defs><radialGradient id="g" cx=".8" cy=".2" r=".9"><stop offset="0" stop-color="#C8361B"/><stop offset=".55" stop-color="#3a1810"/><stop offset="1" stop-color="#0E1116"/></radialGradient></defs><rect width="1200" height="500" fill="url(#g)"/><g opacity=".18" fill="none" stroke="#F6C453" stroke-width="3">${Array.from({ length: 9 }, (_, i) => `<circle cx="${980 + (i % 3) * 30}" cy="${120 + i * 6}" r="${60 + i * 34}"/>`).join('')}</g></svg>`;
}

export function logo() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="56" fill="#C8361B"/><path d="M100 36l62 110H38z" fill="#F6C453"/><path d="M100 36l62 110H38z" fill="none" stroke="#D9963F" stroke-width="10" stroke-linejoin="round"/><g fill="#C8361B"><circle cx="100" cy="90" r="9"/><circle cx="80" cy="124" r="9"/><circle cx="122" cy="122" r="9"/></g><text x="100" y="185" font-family="Arial Black,Arial" font-weight="900" font-size="26" fill="#FFFBF5" text-anchor="middle">BETO</text></svg>`;
}
