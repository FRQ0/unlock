'use client';
import { useEffect, useState } from 'react';
import { Ic } from '@/lib/icones';
import { brl, linkWhats, STATUS_NOME } from '@/lib/formato';
import type { Fidelidade, Pedido, StatusPedido } from '@/lib/tipos';
import { avaliar, marcarCliqueGoogle } from '../../acoes';

type L = { slug: string; nome: string; logo_url: string | null; whatsapp: string | null; google_review_url: string | null; fidelidade: Fidelidade; tem_pix: boolean };

export default function Acompanhar({ inicial, pix, loja, cliente }: { inicial: Pedido; pix: { codigo: string; qr: string } | null; loja: L; cliente: { nome: string; selos: number; cashback: number } | null }) {
  const [status, setStatus] = useState<StatusPedido>(inicial.status);
  const [pago, setPago] = useState(inicial.pago);
  const [nota, setNota] = useState<number | null>(inicial.nota);
  const [escolha, setEscolha] = useState(0);
  const [coment, setComent] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (status === 'entregue' || status === 'cancelado') return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/pedido?t=${inicial.token}`, { cache: 'no-store' }).catch(() => null);
      if (!r?.ok) return;
      const d = await r.json();
      setStatus(d.status); setPago(d.pago); setNota(d.nota);
    }, 8000);
    return () => clearInterval(t);
  }, [status, inicial.token]);

  const passos: { s: StatusPedido; nome: string; txt: string }[] = [
    { s: 'novo', nome: 'Pedido recebido', txt: 'A loja já está vendo seu pedido.' },
    { s: 'preparo', nome: 'Em preparo', txt: 'Mão na massa.' },
    ...(inicial.tipo === 'entrega' ? [{ s: 'saiu' as StatusPedido, nome: 'Saiu para entrega', txt: 'Já está a caminho.' }] : [{ s: 'saiu' as StatusPedido, nome: 'Pronto para retirar', txt: 'Pode vir buscar.' }]),
    { s: 'entregue', nome: inicial.tipo === 'entrega' ? 'Entregue' : 'Retirado', txt: 'Bom apetite!' },
  ];
  const ordem = ['novo', 'preparo', 'saiu', 'entregue'];
  const idx = ordem.indexOf(status);

  async function enviarNota() {
    const r = await avaliar(inicial.token, escolha, coment);
    if (r.ok) { setNota(escolha); setEnviado(true); }
  }
  function abrirGoogle() {
    marcarCliqueGoogle(inicial.token);
    window.open(loja.google_review_url!, '_blank', 'noopener');
  }

  const msgLoja = `Oi! Sobre o meu pedido #${inicial.numero} na ${loja.nome}`;

  return (
    <div className="ac">
      <a href={`/${loja.slug}`} className="btn btn-txt" style={{ paddingLeft: 0 }}><Ic n="voltar" />Cardápio da {loja.nome}</a>
      <div className="entre" style={{ marginTop: 8 }}>
        <div>
          <span className="rot">Pedido #{inicial.numero}</span>
          <h1 className="h2" style={{ marginTop: 2 }}>{status === 'cancelado' ? 'Pedido cancelado' : status === 'entregue' ? 'Pedido entregue' : `Valeu, ${(cliente?.nome || '').split(' ')[0] || 'tudo certo'}!`}</h1>
        </div>
        {loja.logo_url && <img src={loja.logo_url} alt="" style={{ width: 52, height: 52, borderRadius: 16, objectFit: 'cover' }} />}
      </div>

      {status === 'cancelado' ? (
        <div className="aviso a-er" style={{ marginTop: 16 }}><Ic n="x" /><div>A loja cancelou este pedido. Se tiver dúvida, fale com eles.</div></div>
      ) : (
        <div className="ac-passos">
          {passos.map((p, i) => (
            <div key={p.s} className={`ac-passo ${i <= idx ? 'feito' : ''} ${i === idx ? 'atual' : ''}`}>
              <i>{i < idx || (i === idx && p.s === 'entregue') ? <Ic n="ok" /> : i + 1}</i>
              <div><b>{p.nome}</b>{i === idx && <span className="peq">{p.txt}</span>}</div>
            </div>
          ))}
        </div>
      )}

      {inicial.pagamento === 'pix' && status !== 'cancelado' && (
        pago ? <div className="aviso a-ok" style={{ marginTop: 6 }}><Ic n="ok" /><div><b>Pix confirmado.</b></div></div>
          : pix ? (
            <div className="ac-pix" style={{ marginTop: 6 }}>
              <span className="rot" style={{ color: 'var(--g500)' }}>Pague com Pix</span>
              <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-.03em' }} className="num">{brl(Number(inicial.total))}</div>
              <img src={pix.qr} alt="QR Code do Pix" />
              <button className="btn btn-pri btn-bloco" onClick={() => { navigator.clipboard?.writeText(pix.codigo); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}>
                <Ic n={copiado ? 'ok' : 'copiar'} />{copiado ? 'Código copiado!' : 'Copiar código Pix'}
              </button>
              <p style={{ fontSize: 13, color: 'var(--g500)', margin: '10px 0' }}>Abra o app do seu banco, escolha Pix copia e cola e cole o código. A loja confirma assim que cair.</p>
              <code>{pix.codigo}</code>
            </div>
          ) : <div className="aviso a-av" style={{ marginTop: 6 }}><Ic n="sino" /><div>A loja vai te mandar a chave Pix pelo WhatsApp.</div></div>
      )}

      {status === 'entregue' && (
        <section className="card" style={{ marginTop: 18, textAlign: 'center' }}>
          {nota == null && !enviado ? (
            <>
              <h2 className="h3">Chegou tudo certinho?</h2>
              <p className="peq">Dá uma nota pro seu pedido.</p>
              <div className="ac-estrelas" role="radiogroup" aria-label="Nota de 1 a 5">
                {[1, 2, 3, 4, 5].map((n) => <button key={n} className={n <= escolha ? 'on' : ''} onClick={() => setEscolha(n)} aria-label={`${n} estrela${n > 1 ? 's' : ''}`}><Ic n="estrela" /></button>)}
              </div>
              {escolha > 0 && escolha <= 3 && <label className="campo" style={{ textAlign: 'left', marginBottom: 12 }}>Poxa! Conta pra gente o que aconteceu?<textarea rows={3} value={coment} onChange={(e) => setComent(e.target.value)} /></label>}
              {escolha > 3 && <label className="campo" style={{ textAlign: 'left', marginBottom: 12 }}>Quer deixar um recado? (opcional)<input value={coment} onChange={(e) => setComent(e.target.value)} /></label>}
              <button className="btn btn-acento btn-bloco" disabled={!escolha} onClick={enviarNota}>Enviar nota</button>
            </>
          ) : (
            <>
              <h2 className="h3">{(nota || escolha) >= 4 ? 'Que bom que gostou!' : 'Obrigado por contar.'}</h2>
              <p className="peq" style={{ margin: '4px 0 14px' }}>{(nota || escolha) >= 4 ? 'Ajuda muito a gente se você contar isso no Google também. Leva 30 segundos.' : 'A loja já recebeu seu recado. Se quiser, também dá para avaliar no Google.'}</p>
              {(nota || escolha) <= 3 && loja.whatsapp && <a className="btn btn-zap btn-bloco" style={{ marginBottom: 10 }} href={linkWhats(loja.whatsapp, msgLoja)} target="_blank" rel="noopener"><Ic n="zap" />Falar com a loja</a>}
            </>
          )}
          {loja.google_review_url && <button className="btn btn-con btn-bloco" style={{ marginTop: 10 }} onClick={abrirGoogle}><Ic n="google" />Avaliar no Google</button>}
        </section>
      )}

      {cliente && loja.fidelidade?.tipo !== 'off' && status !== 'cancelado' && (
        <section className="vt-fid" style={{ marginTop: 18, background: 'var(--g800)', border: '1px solid var(--g700)' }}>
          {loja.fidelidade.tipo === 'selos' ? (
            <>
              <div className="entre"><span className="rot">Cartão fidelidade</span><span className="peq">{status === 'entregue' ? 'Selo deste pedido já está no cartão' : 'O selo entra quando o pedido for entregue'}</span></div>
              <div className="vt-selos">{Array.from({ length: Math.max(2, loja.fidelidade.meta) }, (_, i) => <i key={i} className={i < cliente.selos ? 'on' : ''}>{i < cliente.selos ? <Ic n="ok" /> : i + 1}</i>)}</div>
              <span className="peq">Com {loja.fidelidade.meta} selos você ganha {loja.fidelidade.premio}.</span>
            </>
          ) : (
            <><span className="rot">Seu crédito</span><b className="num" style={{ fontSize: 22 }}>{brl(cliente.cashback)}</b><span className="peq">{loja.fidelidade.cashback_pct}% deste pedido entra como crédito quando for entregue.</span></>
          )}
        </section>
      )}

      <section className="card" style={{ marginTop: 18 }}>
        <span className="rot">Resumo</span>
        <div className="pilha" style={{ marginTop: 10, gap: 8 }}>
          {inicial.itens.map((i, k) => (
            <div key={k} className="entre" style={{ alignItems: 'flex-start', fontSize: 14 }}>
              <span>{i.qtd}× {i.nome}{i.escolhas.length ? <span className="peq" style={{ display: 'block' }}>{i.escolhas.map((e) => e.o.join(', ')).join(' · ')}</span> : null}</span>
              <span className="num">{brl(i.total)}</span>
            </div>
          ))}
          {Number(inicial.taxa_entrega) > 0 && <div className="entre peq"><span>Entrega</span><span className="num">{brl(Number(inicial.taxa_entrega))}</span></div>}
          {Number(inicial.desconto) > 0 && <div className="entre peq" style={{ color: 'var(--ok)' }}><span>Desconto</span><span className="num">− {brl(Number(inicial.desconto))}</span></div>}
          {Number(inicial.cashback_usado) > 0 && <div className="entre peq" style={{ color: 'var(--ok)' }}><span>Crédito</span><span className="num">− {brl(Number(inicial.cashback_usado))}</span></div>}
          <div className="entre" style={{ fontWeight: 800, borderTop: '1px solid var(--g700)', paddingTop: 8 }}><span>Total · {inicial.pagamento === 'pix' ? 'Pix' : inicial.pagamento === 'dinheiro' ? 'Dinheiro' : 'Cartão'}</span><span className="num">{brl(Number(inicial.total))}</span></div>
          {inicial.endereco && <p className="peq">{inicial.endereco.rua}, {inicial.endereco.numero}{inicial.endereco.complemento ? ` · ${inicial.endereco.complemento}` : ''} · {inicial.endereco.bairro}</p>}
        </div>
      </section>

      {loja.whatsapp && status !== 'entregue' && (
        <a className="btn btn-zap btn-bloco" style={{ marginTop: 14 }} href={linkWhats(loja.whatsapp, msgLoja)} target="_blank" rel="noopener"><Ic n="zap" />Falar com a loja</a>
      )}
      <p className="peq" style={{ textAlign: 'center', marginTop: 18 }}>Status: {STATUS_NOME[status]}. Esta página atualiza sozinha.</p>
    </div>
  );
}
