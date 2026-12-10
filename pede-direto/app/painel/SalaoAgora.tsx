'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Ic } from '@/lib/icones';
import { brl } from '@/lib/formato';
import type { Chamado, PedidoSalao, Solicitacao } from '@/lib/salao';
import { aprovarSolicitacao, chamadoSalao, recusarSolicitacao, statusCozinha } from './acoes-salao';

type Mesa = { mesa: string; total: number; desde: number; itens: number; pedidos: number };
type Dados = {
  loja: string; mesas: number; site: string | null; mesasAbertas: Mesa[];
  cozinha: PedidoSalao[]; chamados: Chamado[]; solicitacoes: Solicitacao[]; esgotados: number;
  hoje: { total: number; contas: number };
};

function bip(tipo: 'mesa' | 'conta' | 'pronto') {
  try {
    const ctx = new AudioContext();
    const notas = tipo === 'conta' ? [660, 880, 660, 880] : tipo === 'pronto' ? [988, 1319] : [523, 784, 1047];
    notas.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.18;
      o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.start(t); o.stop(t + 0.16);
    });
  } catch {}
}
const min = (ms: number) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
const nomeMesa = (m: string) => (/^\d+$/.test(m) ? `Mesa ${m}` : m);

/** O salão ao vivo dentro do painel: pedidos das mesas, chamados, cozinha e mapa das mesas. */
export default function SalaoAgora({ deliveryHoje }: { deliveryHoje: number }) {
  const [d, setD] = useState<Dados | null>(null);
  const [offset, setOffset] = useState(0);
  const [, tique] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [som, setSom] = useState(true);
  const vistos = useRef<Set<string> | null>(null);
  const seq = useRef(0);

  const carregar = useCallback(async () => {
    if (document.hidden && vistos.current) return;
    const minha = ++seq.current;
    try {
      const r = await fetch('/api/painel/salao', { cache: 'no-store' });
      if (r.status === 401) { location.href = '/entrar'; return; }
      const j = await r.json(); if (!j.salao || minha !== seq.current) return; // chegou uma leitura mais nova antes
      const s: Dados = j.salao; setOffset(Date.now() - j.agora);
      // avisos: o que apareceu desde a última olhada
      const chaves = new Set<string>([
        ...s.solicitacoes.map((x) => 's' + x.id),
        ...s.chamados.map((x) => 'c' + x.id),
        ...s.cozinha.filter((x) => x.status === 'pronto' && x.origem !== 'delivery').map((x) => 'p' + x.id),
      ]);
      if (vistos.current) {
        const novos = [...chaves].filter((k) => !vistos.current!.has(k));
        if (novos.length) {
          const som = localStorage.getItem('pd_som') === '1';
          const conta = s.chamados.find((c) => novos.includes('c' + c.id) && c.tipo === 'conta');
          const sol = s.solicitacoes.find((x) => novos.includes('s' + x.id));
          const cha = s.chamados.find((c) => novos.includes('c' + c.id));
          const pronto = s.cozinha.find((x) => novos.includes('p' + x.id));
          const [titulo, corpo, tipo] = conta ? [`${nomeMesa(conta.mesa)} pediu a conta`, conta.pagamento ? `Pagamento: ${conta.pagamento}` : 'Salão', 'conta' as const]
            : sol ? [`${nomeMesa(sol.mesa)} fez um pedido`, 'Aprovar para ir para a cozinha', 'mesa' as const]
            : cha ? [`${nomeMesa(cha.mesa)} chamou o garçom`, cha.motivo || 'Salão', 'mesa' as const]
            : pronto ? [`Pedido pronto · ${nomeMesa(pronto.mesa)}`, 'Esperando o garçom levar', 'pronto' as const] : [null, null, null];
          if (titulo) {
            if (som) bip(tipo!);
            if ('Notification' in window && Notification.permission === 'granted') new Notification(titulo, { body: corpo!, tag: novos[0] });
          }
        }
      }
      vistos.current = chaves;
      setD(s);
    } catch {}
  }, []);

  useEffect(() => {
    carregar(); const t = setInterval(carregar, 5000), r = setInterval(() => tique((x) => x + 1), 30000);
    const vis = () => { if (!document.hidden) carregar(); }; document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); clearInterval(r); document.removeEventListener('visibilitychange', vis); };
  }, [carregar]);
  useEffect(() => { const ler = () => setSom(localStorage.getItem('pd_som') === '1'); ler(); window.addEventListener('pd-som', ler); return () => window.removeEventListener('pd-som', ler); }, []);
  function ligarSom() {
    localStorage.setItem('pd_som', '1'); setSom(true); bip('mesa');
    window.dispatchEvent(new Event('pd-som')); // o quadro do delivery liga junto
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  }
  useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(null), 3500); return () => clearTimeout(t); } }, [msg]);

  async function fazer(chave: string, f: () => Promise<{ ok: boolean; erro?: string; msg?: string }>) {
    setOcupado(chave);
    const r = await f(); setOcupado(null);
    if (!r.ok) alert(r.erro); else if (r.msg) setMsg(r.msg);
    await carregar();
  }

  if (!d) return <div className="esqueleto" style={{ height: 120, marginBottom: 20 }} />;
  const agora = Date.now() - offset;
  const abertas = d.mesasAbertas;
  const emUso = new Set([...abertas.map((m) => m.mesa), ...d.solicitacoes.map((x) => x.mesa), ...d.chamados.filter((c) => c.status !== 'ok').map((c) => c.mesa)]).size;
  const emAberto = abertas.reduce((s, m) => s + m.total, 0);
  const atencao = d.solicitacoes.length + d.chamados.filter((c) => c.status === 'aberto').length;
  const fila = d.cozinha.filter((p) => p.status === 'novo').length, prep = d.cozinha.filter((p) => p.status === 'preparando').length, prontos = d.cozinha.filter((p) => p.status === 'pronto').length;

  return (
    <section style={{ marginBottom: 30 }}>
      <div className="grade g4" style={{ marginBottom: 14 }}>
        <div className="kpi forte"><span className="rot">Vendeu hoje · salão + delivery</span><strong>{brl(d.hoje.total + deliveryHoje)}</strong><span className="peq">salão {brl(d.hoje.total)} · delivery {brl(deliveryHoje)}</span></div>
        <div className="kpi"><span className="rot">Mesas em uso</span><strong>{emUso}<span className="peq" style={{ fontSize: 16 }}>/{d.mesas}</span></strong><span className="peq">{brl(emAberto)} em aberto nas mesas</span></div>
        <div className="kpi"><span className="rot">Cozinha agora</span><strong>{fila + prep + prontos}</strong><span className="peq">{fila} na fila · {prep} preparando · {prontos} prontos</span></div>
        <div className="kpi" style={atencao ? { borderColor: 'var(--laranja)' } : undefined}><span className="rot">Salão chamando</span><strong style={atencao ? { color: 'var(--laranja)' } : undefined}>{atencao}</strong><span className="peq">{d.solicitacoes.length} pedidos p/ aprovar · {d.chamados.filter((c) => c.tipo === 'conta').length} contas</span></div>
      </div>

      <div className="entre" style={{ margin: '22px 0 10px', flexWrap: 'wrap' }}>
        <h2 style={{ fontFamily: 'var(--fd)', fontSize: 22, letterSpacing: '-.03em' }}>Salão ao vivo</h2>
        <div className="linha" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="rot">{d.esgotados ? `${d.esgotados} itens esgotados · ` : ''}atualiza a cada 5 s</span>
          {!som ? <button className="btn btn-pri btn-pq" onClick={ligarSom}><Ic n="sino" />Ligar som e avisos (salão + delivery)</button> : <span className="tag t-ok">Som ligado</span>}
        </div>
      </div>
      {msg && <div className="aviso a-ok" style={{ marginBottom: 10 }}><Ic n="ok" />{msg}</div>}

      <div className="quadro salao">
        <section className="coluna">
          <header><span>Mesas pedindo</span><span className={`tag ${d.solicitacoes.length ? 't-la' : 't-ne'}`}>{d.solicitacoes.length}</span></header>
          {!d.solicitacoes.length && <p className="peq" style={{ textAlign: 'center', padding: '20px 0' }}>Nenhum pedido esperando.</p>}
          {d.solicitacoes.map((s) => {
            const tot = s.itens.reduce((t, i) => t + Number(i.preco || 0) * i.qtd, 0);
            return (
              <article key={s.id} className="pedido novo">
                <div className="entre"><b>{nomeMesa(s.mesa)}</b><span className="peq">{min(agora - s.criado)}</span></div>
                <div className="itens">{s.itens.map((i, k) => <div key={k}>{i.qtd}× {i.nome || i.id}</div>)}</div>
                {s.obs && <div className="aviso a-av" style={{ padding: '6px 10px', fontSize: 13 }}>{s.obs}</div>}
                {tot > 0 && <b className="num">{brl(tot)}</b>}
                <div className="acoes">
                  <button className="btn btn-pri btn-pq" style={{ flex: 1 }} disabled={ocupado === s.id} onClick={() => fazer(s.id, () => aprovarSolicitacao(s.id))}>Aprovar → cozinha</button>
                  <button className="btn btn-perigo btn-pq" aria-label="Recusar" disabled={ocupado === s.id} onClick={() => confirm(`Recusar o pedido da ${nomeMesa(s.mesa)}?`) && fazer(s.id, () => recusarSolicitacao(s.id))}><Ic n="x" /></button>
                </div>
              </article>
            );
          })}
        </section>

        <section className="coluna">
          <header><span>Chamados</span><span className={`tag ${d.chamados.length ? 't-la' : 't-ne'}`}>{d.chamados.length}</span></header>
          {!d.chamados.length && <p className="peq" style={{ textAlign: 'center', padding: '20px 0' }}>Ninguém chamando.</p>}
          {d.chamados.map((c) => (
            <article key={c.id} className={`pedido ${c.status === 'aberto' ? 'novo' : ''}`}>
              <div className="entre"><b>{nomeMesa(c.mesa)}</b><span className="peq">{min(agora - c.criado)}</span></div>
              <div className="linha" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className={`tag ${c.tipo === 'conta' ? 't-av' : 't-in'}`}>{c.tipo === 'conta' ? 'Pediu a conta' : 'Chamou o garçom'}</span>
                {c.status === 'indo' && <span className="tag t-ok">Garçom indo</span>}
              </div>
              {(c.motivo || c.pagamento) && <div className="itens">{c.motivo || `Pagamento: ${c.pagamento}${c.pessoas && c.pessoas > 1 ? ` · ${c.pessoas} pessoas` : ''}`}</div>}
              <div className="acoes">
                {c.status === 'aberto' && <button className="btn btn-con btn-pq" style={{ flex: 1 }} disabled={ocupado === c.id} onClick={() => fazer(c.id, () => chamadoSalao(c.id, 'indo'))}>Avisar que está indo</button>}
                {c.tipo === 'conta'
                  ? d.site && <a className="btn btn-pri btn-pq" style={{ flex: 1 }} href={`${d.site}/mesa/garcom.html`} target="_blank" rel="noopener">Fechar no garçom</a>
                  : <button className="btn btn-pri btn-pq" style={{ flex: 1 }} disabled={ocupado === c.id} onClick={() => fazer(c.id, () => chamadoSalao(c.id, 'ok'))}>Atendido</button>}
              </div>
            </article>
          ))}
        </section>

        <section className="coluna">
          <header><span>Cozinha</span><span className={`tag ${fila ? 't-la' : 't-ne'}`}>{d.cozinha.length}</span></header>
          {!d.cozinha.length && <p className="peq" style={{ textAlign: 'center', padding: '20px 0' }}>Cozinha livre.</p>}
          {d.cozinha.map((p) => (
            <article key={p.id} className={`pedido ${p.status === 'novo' ? 'novo' : ''}`}>
              <div className="entre"><b>{p.origem === 'delivery' ? p.mesa : nomeMesa(p.mesa)}</b><span className="peq">{min(agora - p.criado)}</span></div>
              <div className="linha" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className={`tag ${p.status === 'novo' ? 't-la' : p.status === 'preparando' ? 't-av' : 't-ok'}`}>{p.status === 'novo' ? 'Na fila' : p.status === 'preparando' ? 'Preparando' : 'Pronto'}</span>
                <span className="tag t-ne">{p.origem === 'delivery' ? 'Delivery' : 'Salão'}</span>
              </div>
              <div className="itens">{p.itens.map((i, k) => <div key={k}>{i.qtd}× {i.nome}{i.obs ? ` · "${i.obs}"` : ''}</div>)}</div>
              <div className="acoes">
                {p.status === 'novo' && <button className="btn btn-con btn-pq" style={{ flex: 1 }} disabled={ocupado === p.id} onClick={() => fazer(p.id, () => statusCozinha(p.id, 'preparando'))}>Começar preparo</button>}
                {p.status === 'preparando' && <button className="btn btn-con btn-pq" style={{ flex: 1 }} disabled={ocupado === p.id} onClick={() => fazer(p.id, () => statusCozinha(p.id, 'pronto'))}>Pronto</button>}
                {p.status === 'pronto' && p.origem !== 'delivery' && <button className="btn btn-pri btn-pq" style={{ flex: 1 }} disabled={ocupado === p.id} onClick={() => fazer(p.id, () => statusCozinha(p.id, 'entregue'))}>Entregue na mesa</button>}
                {p.status === 'pronto' && p.origem === 'delivery' && <span className="peq">Siga no quadro do delivery abaixo</span>}
              </div>
            </article>
          ))}
        </section>

        <section className="coluna">
          <header><span>Mesas</span><span className="tag t-ne">{emUso}/{d.mesas} em uso</span></header>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6 }}>
            {Array.from({ length: d.mesas }, (_, i) => {
              const n = String(i + 1), m = abertas.find((x) => x.mesa === n);
              const conta = d.chamados.some((c) => c.mesa === n && c.tipo === 'conta' && c.status !== 'ok');
              const pedindo = d.solicitacoes.some((x) => x.mesa === n);
              const chamando = d.chamados.some((c) => c.mesa === n && c.tipo !== 'conta' && c.status !== 'ok');
              // a mesa está em uso se tem consumo, pedido esperando ou alguém chamando
              const situacao = conta ? 'pediu a conta' : pedindo ? 'pedindo' : chamando ? 'chamando' : m ? 'ocupada' : 'livre';
              const alerta = conta || pedindo || chamando, uso = alerta || !!m;
              return (
                <div key={i} title={m ? `${m.itens} itens · aberta ${min(agora - m.desde)}` : situacao}
                  style={{ borderRadius: 12, padding: '8px 4px', textAlign: 'center', fontSize: 11.5, lineHeight: 1.3, border: `1px solid ${alerta ? 'var(--laranja)' : uso ? 'var(--ok)' : 'var(--g700)'}`, background: alerta ? 'var(--laranja-vidro)' : uso ? 'rgba(47,191,113,.10)' : 'transparent' }}>
                  <b style={{ display: 'block', fontSize: 15 }}>{n}</b>
                  <span style={{ display: 'block', fontWeight: 700, color: alerta ? 'var(--laranja)' : uso ? 'var(--ok)' : 'var(--mudo)' }}>{situacao}</span>
                  {m && <span className="num" style={{ color: 'var(--areia)' }}>{brl(m.total)}</span>}
                </div>
              );
            })}
          </div>
          {abertas.filter((m) => !/^\d+$/.test(m.mesa) || Number(m.mesa) > d.mesas).map((m) => <div key={m.mesa} className="peq">{nomeMesa(m.mesa)} · {brl(m.total)}</div>)}
          <p className="peq" style={{ fontSize: 12 }}>Verde: ocupada · laranja: precisa de atenção</p>
        </section>
      </div>
    </section>
  );
}
