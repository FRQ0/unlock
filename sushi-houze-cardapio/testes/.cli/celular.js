// Celular do cliente: o mesmo número digitado de qualquer jeito vira sempre o mesmo.
//   997772264, 34997772264, (34) 99777-2264, 5534997772264 e +55 34 99777-2264 são o mesmo número.
// Regras: tira tudo que não é número, o 0 da frente (034...), o 55 do Brasil; sem DDD usa o da loja (34, Frutal);
// celular antigo sem o 9 (34 9777-2264) ganha o 9. Fixo (começa com 2 a 5 depois do DDD) fica com 10 números.
export const DDD_PADRAO = "34";

export function normalizarCelular(tel, ddd = DDD_PADRAO) {
  let d = String(tel ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length === 8 || d.length === 9) d = ddd + d;
  if (d.length === 10 && /[6-9]/.test(d[2])) d = d.slice(0, 2) + "9" + d.slice(2);
  return d;
}

export const celularOk = tel => /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/.test(normalizarCelular(tel));

// como o mesmo celular podia ter sido guardado antes desta regra (sem o 9 na frente)
export function formasAntigas(dig) {
  const out = [];
  if (dig.length === 11 && dig[2] === "9") out.push(dig.slice(0, 2) + dig.slice(3));
  return out;
}
