/** Escolhe texto grafite ou creme para ficar legível sobre a cor da loja. */
export function textoSobre(hex: string) {
  const h = (hex || '#FF6A3D').replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (L + 0.05) / (0.0113 + 0.05) > (0.9 + 0.05) / (L + 0.05) ? '#0E1116' : '#FFFBF5';
}
export const corValida = (s: string) => (/^#[0-9a-f]{6}$/i.test(s) ? s : '#FF6A3D');
