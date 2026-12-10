'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { Ic } from '@/lib/icones';
import { brl, hora, linkWhats, ORIGEM_NOME, telefoneBonito } from '@/lib/formato';
import type { Pedido, StatusPedido } from '@/lib/tipos';
import { marcarPago, mudarStatus } from './acoes';

type P = Pedido & { cliente: { nome: string; telefone: string; pedidos_count: number } | null };
const COLS: { s: StatusPedido; nome: string; prox?: StatusPedido; acao?: string }[] = [
  { s: 'novo', nome: 'Novos', prox: 'preparo', acao: 'Aceitar e preparar' },
  { s: 'preparo', nome: 'Em preparo', prox: 'saiu', acao: 'Saiu / pronto' },
  { s: 'saiu', nome: 'Saiu para entrega', prox: 'entregue', acao: 'Entregue' },
  { s: 'entregue', nome: 'Entregues hoje' },
];

function bip() {
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
  } catch {}
}

export default function Quadro({ slug }: { slug: string }) {
  const [peds, setPeds] = useState<P[] | null>(null);
  const [erro, setErro] = useState(false);
  const [som, setSom] = useState(false);
  const [imprimir, setImprimir] = useState<P | null>(null);
  const vistos = useRef<Set<string> | null>(null);

  const carregar = useCallback(async () => {
    if (document.hidden && vistos.current) return; // aba escondida: não gasta bateria nem dados
    try {
      const r = await fetch('/api/painel/pedidos', { cache: 'no-store' });
      if (r.status === 401) { location.href = '/entrar'; return; }
      const d = await r.json();
      const lista: P[] = d.pedidos;
      if (vistos.current) {
        const novos = lista.filter((p) => p.status === 'novo' && !vistos.current!.has(p.id));
        if (novos.length) {
          if (som) bip();
          if ('Notification' in window && Notification.permission === 'granted') new Notification(`Novo pedido #${novos[0].numero}`, { body: `${novos[0].cliente?.nome || ''} · ${brl(Number(novos[0].total))}`, icon: '/marca/icone-laranja.svg' });
        }
      }
      vistos.current = new Set(lista.map((p) => p.id));
      setPeds(lista); setErro(false);
    } catch { setErro(true); }
  }, [som]);

  useEffect(() => { carregar(); const t = setInterval(carregar, 6000); const vis = () => { if (!document.hidden) carregar(); }; document.addEventListener('visibilitychange', vis); return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); }; }, [carregar]);
  useEffect(() => { const ler = () => setSom(localStorage.getItem('pd_som') === '1'); ler(); window.addEventListener('pd-som', ler); return () => window.removeEventListener('pd-som', ler); }, []);

  async function ativarSom() {
    localStorage.setItem('pd_som', '1'); setSom(true); bip(); window.dispatchEvent(new Event('pd-som'));
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  }

  async function mover(p: P, s: StatusPedido) {
    if (s === 'cancelado' && !confirm(`Cancelar o pedido #${p.numero}? O cliente vê o cancelamento na tela dele.`)) return;
    setPeds((l) => l && l.map((x) => (x.id === p.id ? { ...x, status: s } : x)));
    const r = await mudarStatus(p.id, s);
    if (!r.ok) alert(r.erro);
    carregar();
  }
  async function pagar(p: P) {
    setPeds((l) => l && l.map((x) => (x.id === p.id ? { ...x, pago: !p.pago } : x)));
    await marcarPago(p.id, !p.pago); carregar();
  }

  useEffect(() => { if (imprimir) { const t = setTimeout(() => { window.print(); setImprimir(null); }, 100); return () => clearTimeout(t); } }, [imprimir]);

  if (!peds) return <div className="pilha">{[1, 2, 3].map((i) => <div key={i} className="esqueleto" style={{ height: 60 }} />)}</div>;

  return (
    <>
      <div className="entre nao-imprime" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <span className="rot">Ao vivo · atualiza a cada poucos segundos {erro && <span style={{ color: 'var(--erro)' }}>· sem conexão</span>}</span>
        {!som ? <button className="btn btn-pri btn-pq" onClick={ativarSom}><Ic n="sino" />Ligar som de novo pedido</button> : <span className="tag t-ok">Som ligado</span>}
      </div>
      <div className="quadro nao-imprime">
        {COLS.map((c) => {
          const lista = peds.filter((p) => p.status === c.s);
          return (
            <section key={c.s} className="coluna">
              <header><span>{c.nome}</span><span className={`tag ${c.s === 'novo' && lista.length ? 't-la' : 't-ne'}`}>{lista.length}</span></header>
              {lista.length === 0 && <p className="peq" style={{ textAlign: 'center', padding: '20px 0' }}>{c.s === 'novo' ? 'Nenhum pedido novo agora.' : '—'}</p>}
              {lista.map((p) => (
                <article key={p.id} className={`pedido ${p.status === 'novo' ? 'novo' : ''}`}>
                  <div className="entre">
                    <b>#{p.numero} · {p.cliente?.nome || 'Cliente'}</b>
                    <span className="peq num">{hora(p.criado_em)}</span>
                  </div>
                  <div className="linha" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <span className={`tag ${p.tipo === 'entrega' ? 't-in' : 't-ne'}`}>{p.tipo === 'entrega' ? p.bairro : 'Retirada'}</span>
                    {p.cliente && p.cliente.pedidos_count <= 1 && <span className="tag t-la">1º pedido direto</span>}
                    {p.origem && p.origem !== 'recompra' && p.origem !== 'direto' && <span className="tag t-ne">{ORIGEM_NOME[p.origem] || p.origem}</span>}
                  </div>
                  <div className="itens">{p.itens.map((i, k) => <div key={k}>{i.qtd}× {i.nome}{i.escolhas.length ? ` · ${i.escolhas.map((e) => e.o.join(', ')).join(' · ')}` : ''}{i.obs ? ` · "${i.obs}"` : ''}</div>)}</div>
                  {p.observacao && <div className="aviso a-av" style={{ padding: '6px 10px', fontSize: 13 }}>{p.observacao}</div>}
                  <div className="entre">
                    <b className="num">{brl(Number(p.total))}</b>
                    <button className={`tag ${p.pago ? 't-ok' : 't-av'}`} style={{ border: 0, cursor: 'pointer' }} onClick={() => pagar(p)} title="Clique para alternar">
                      {p.pagamento === 'pix' ? 'Pix' : p.pagamento === 'dinheiro' ? `Dinheiro${p.troco_para ? ` · troco p/ ${brl(Number(p.troco_para))}` : ''}` : 'Cartão'} · {p.pago ? 'pago' : 'a receber'}
                    </button>
                  </div>
                  <div className="acoes">
                    {c.prox && <button className="btn btn-pri btn-pq" style={{ flex: 1 }} onClick={() => mover(p, c.prox!)}>{c.s === 'preparo' && p.tipo === 'retirada' ? 'Pronto p/ retirar' : c.acao}</button>}
                    <button className="btn btn-con btn-pq" onClick={() => setImprimir(p)} aria-label="Imprimir"><Ic n="imprimir" /></button>
                    {p.cliente && (
                      <a className="btn btn-con btn-pq" target="_blank" rel="noopener" aria-label="WhatsApp do cliente"
                        href={linkWhats(p.cliente.telefone, `Oi, ${p.cliente.nome.split(' ')[0]}! Aqui é da loja, sobre o seu pedido #${p.numero}. Acompanhe por aqui: ${location.origin}/${slug}/pedido/${p.token}`)}>
                        <Ic n="zap" />
                      </a>
                    )}
                    {c.s !== 'entregue' && <button className="btn btn-perigo btn-pq" onClick={() => mover(p, 'cancelado')} aria-label="Cancelar"><Ic n="x" /></button>}
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
      {imprimir && <Comanda p={imprimir} />}
    </>
  );
}

function Comanda({ p }: { p: P }) {
  return (
    <div className="so-imprime" style={{ fontFamily: 'monospace', color: '#000', width: '72mm', fontSize: 13, lineHeight: 1.35 }}>
      <style>{'@media screen{.so-imprime{display:none}} @media print{@page{size:80mm auto;margin:3mm} body *{visibility:hidden} .so-imprime,.so-imprime *{visibility:visible} .so-imprime{position:absolute;left:0;top:0}}'}</style>
      <div style={{ fontSize: 18, fontWeight: 700 }}>PEDIDO #{p.numero}</div>
      <div>{new Date(p.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</div>
      <div>{p.cliente?.nome} · {p.cliente ? telefoneBonito(p.cliente.telefone) : ''}</div>
      <hr />
      {p.itens.map((i, k) => <div key={k}><b>{i.qtd}x {i.nome}</b> {brl(i.total)}{i.escolhas.map((e) => <div key={e.g}>  {e.g}: {e.o.join(', ')}</div>)}{i.obs && <div>  OBS: {i.obs}</div>}</div>)}
      <hr />
      {Number(p.taxa_entrega) > 0 && <div>Entrega: {brl(Number(p.taxa_entrega))}</div>}
      {Number(p.desconto) > 0 && <div>Desconto: -{brl(Number(p.desconto))}</div>}
      {Number(p.cashback_usado) > 0 && <div>Crédito: -{brl(Number(p.cashback_usado))}</div>}
      <div style={{ fontSize: 16, fontWeight: 700 }}>TOTAL: {brl(Number(p.total))}</div>
      <div>{p.pagamento.toUpperCase()} {p.pago ? '(PAGO)' : '(A RECEBER)'} {p.troco_para ? `· troco p/ ${brl(Number(p.troco_para))}` : ''}</div>
      <hr />
      {p.tipo === 'entrega' && p.endereco ? <div><b>ENTREGA</b><br />{p.endereco.rua}, {p.endereco.numero}{p.endereco.complemento ? ` - ${p.endereco.complemento}` : ''}<br />{p.endereco.bairro}{p.endereco.referencia ? <><br />Ref: {p.endereco.referencia}</> : null}</div> : <b>RETIRADA NO BALCÃO</b>}
      {p.observacao && <div>OBS: {p.observacao}</div>}
    </div>
  );
}
