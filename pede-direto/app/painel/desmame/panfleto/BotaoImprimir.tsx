'use client';
export default function BotaoImprimir() {
  return <button className="btn btn-pri btn-pq" onClick={() => window.print()}>Imprimir</button>;
}
