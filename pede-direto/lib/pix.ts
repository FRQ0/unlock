// Pix "copia e cola" (BR Code estático, padrão do Banco Central). Grátis, funciona com qualquer banco,
// sem API e sem taxa de intermediário. A confirmação do pagamento é feita pela loja no painel.

const campo = (id: string, valor: string) => id + String(valor.length).padStart(2, '0') + valor;

export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const limpar = (s: string, max: number) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().trim().slice(0, max) || 'LOJA';

function cpfValido(d: string) {
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

/** Deixa a chave no formato que o Pix exige. Telefone vira +55DDDNUMERO; CPF/CNPJ só números. */
export function normalizarChave(chave: string): string {
  const c = chave.trim();
  if (c.includes('@')) return c.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)) return c.toLowerCase();
  const d = c.replace(/\D/g, '');
  if (c.startsWith('+')) return '+' + d;
  if (d.length === 14) return d; // CNPJ
  if (d.length === 11 && cpfValido(d)) return d; // CPF
  if (d.length === 13 && d.startsWith('55')) return '+' + d;
  if (d.length === 10 || d.length === 11) return '+55' + d; // telefone com DDD
  return c;
}

export function gerarPix(o: { chave: string; nome: string; cidade: string; valor: number; txid?: string }): string {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', normalizarChave(o.chave));
  const txid = (o.txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const p =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    (o.valor > 0 ? campo('54', o.valor.toFixed(2)) : '') +
    campo('58', 'BR') +
    campo('59', limpar(o.nome, 25)) +
    campo('60', limpar(o.cidade, 15)) +
    campo('62', campo('05', txid)) +
    '6304';
  return p + crc16(p);
}
