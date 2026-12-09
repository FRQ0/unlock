'use client';
import { useState } from 'react';
import { Modal } from '@/components/ui';
import { dateTime, weekDates, weekLabel } from '@/lib/dates';
import { buildInput } from '@/lib/input';
import type { SwapRequest } from '@/lib/model';
import { uid } from '@/lib/model';
import { checkSwap, normalize } from '@/lib/scheduler';
import { DAYS_LONG, DAYS_TITLE } from '@/lib/scheduler/time';
import { useApp } from '@/lib/store';

export default function PedidosPage() {
  const { data, update, notify, toast } = useApp();
  const [filter, setFilter] = useState<'aguardando' | 'todos'>('aguardando');
  const [rejecting, setRejecting] = useState<SwapRequest | null>(null);
  const [reason, setReason] = useState('');
  const list = data.requests.filter((r) => filter === 'todos' || r.status === 'aguardando');
  const name = (id?: string) => data.employees.find((e) => e.id === id)?.name ?? '?';
  const ownerNotices = data.notices.filter((n) => n.to === 'owner').slice(0, 8);

  function recheck(r: SwapRequest) {
    if (r.kind === 'indisponivel' || !r.colleagueId) return { ok: true, checks: r.checks, grid: undefined };
    const input = buildInput(data, r.weekStart);
    const grid = normalize(input, data.schedules[r.weekStart]?.grid);
    return checkSwap(input, grid, { kind: r.kind === 'turno' ? 'turno' : 'folga', requesterId: r.requesterId, colleagueId: r.colleagueId, dayA: r.dayA, dayB: r.dayB });
  }

  function approve(r: SwapRequest) {
    const res = recheck(r);
    if (!res.ok) {
      toast('A escala mudou e essa troca agora quebra uma regra', 'erro');
      update((d) => {
        const x = d.requests.find((y) => y.id === r.id);
        if (x) {
          x.checks = res.checks;
          x.ok = false;
        }
      });
      return;
    }
    update(
      (d) => {
        const x = d.requests.find((y) => y.id === r.id)!;
        x.status = 'aprovada';
        x.decidedAt = new Date().toISOString();
        if (r.kind === 'indisponivel') {
          d.unavailability.push({ id: uid('u'), employeeId: r.requesterId, date: weekDates(r.weekStart)[r.dayA], kind: 'indisponivel', note: r.message });
          const s = d.schedules[r.weekStart];
          if (s) s.status = 'rascunho';
        } else if (res.grid) {
          const s = d.schedules[r.weekStart];
          if (s) {
            s.grid = res.grid;
            s.version += 1;
          }
        }
        notify(d, r.requesterId, 'Pedido aprovado ✓', r.summary);
        if (r.colleagueId) notify(d, r.colleagueId, 'Troca aprovada', r.summary);
      },
      { action: 'Aprovou pedido', detail: r.summary },
    );
    toast(r.kind === 'indisponivel' ? 'Aprovado · ajuste a escala e publique de novo' : 'Aprovado · a escala já foi atualizada');
  }

  function reject() {
    if (!rejecting) return;
    const r = rejecting;
    update(
      (d) => {
        const x = d.requests.find((y) => y.id === r.id)!;
        x.status = 'recusada';
        x.reason = reason || undefined;
        x.decidedAt = new Date().toISOString();
        notify(d, r.requesterId, 'Pedido recusado', `${r.summary}${reason ? ` Motivo: ${reason}` : ''}`);
      },
      { action: 'Recusou pedido', detail: r.summary },
    );
    setRejecting(null);
    setReason('');
  }

  return (
    <>
      <div className="pagehead">
        <div>
          <span className="mono acc">// PEDIDOS DA EQUIPE</span>
          <h1 className="wide">Trocas e folgas</h1>
        </div>
        <div className="seg">
          <button className={filter === 'aguardando' ? 'on' : ''} onClick={() => setFilter('aguardando')}>
            Aguardando
          </button>
          <button className={filter === 'todos' ? 'on' : ''} onClick={() => setFilter('todos')}>
            Todos
          </button>
        </div>
      </div>
      <div className="layout2">
        <div className="stack">
          {list.length === 0 && <div className="card empty">Nenhum pedido {filter === 'aguardando' ? 'aguardando' : ''}. Quando alguém pedir troca no celular, aparece aqui.</div>}
          {list.map((r) => (
            <div key={r.id} className="card">
              <div className="row between">
                <span className="mono muted">
                  // {r.kind === 'folga' ? 'TROCA DE FOLGA' : r.kind === 'turno' ? 'TROCA DE TURNO' : 'NÃO PODE TRABALHAR'} · {weekLabel(r.weekStart)}
                </span>
                <span className={`badge ${r.status === 'aprovada' ? 'ok' : r.status === 'recusada' ? 'bad' : ''}`}>{r.status}</span>
              </div>
              <h3 style={{ marginTop: 10, fontSize: 19 }}>
                {name(r.requesterId)}
                {r.colleagueId ? (
                  <>
                    {' '}
                    <span className="acc">⇄</span> {name(r.colleagueId)}
                  </>
                ) : null}
                {' · '}
                {DAYS_TITLE[r.dayA]}
                {r.dayB !== undefined ? ` ⇄ ${DAYS_LONG[r.dayB]}` : ''}
              </h3>
              <p className="muted" style={{ margin: '4px 0 10px' }}>
                {r.summary}
                {r.message ? ` “${r.message}”` : ''}
              </p>
              {r.checks.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  {r.checks.map((c, i) => (
                    <div key={i} className={`check ${c.ok ? 'ok' : 'no'}`}>
                      <span className="ic">{c.ok ? '✓' : '✕'}</span>
                      <span>{c.label}</span>
                    </div>
                  ))}
                  <div className="mono" style={{ marginTop: 6, color: r.ok ? 'var(--laranja)' : 'var(--danger)' }}>
                    {r.ok ? '✓ REGRAS CONFERIDAS' : '✕ QUEBRA REGRA'}
                  </div>
                </div>
              )}
              {r.status === 'aguardando' && (
                <div className="row">
                  <button className="btn primary" onClick={() => approve(r)} disabled={!r.ok}>
                    Aprovar
                  </button>
                  <button className="btn" onClick={() => setRejecting(r)}>
                    Recusar
                  </button>
                  <span className="muted grow" style={{ textAlign: 'right', fontSize: 12 }}>
                    {dateTime(r.createdAt)}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
        <aside className="card tight panel-list">
          <span className="mono muted">// AVISOS PRA VOCÊ</span>
          {ownerNotices.length === 0 && <div className="muted">Nada novo.</div>}
          {ownerNotices.map((n) => (
            <div key={n.id} className="issue">
              <span className="ic" style={{ background: 'var(--surface-2)' }}>
                •
              </span>
              <div>
                <b>{n.title}</b>
                <div className="muted">{n.body}</div>
                <div className="mono muted" style={{ fontSize: 9.5, marginTop: 4 }}>
                  {dateTime(n.at)}
                </div>
              </div>
            </div>
          ))}
        </aside>
      </div>
      {rejecting && (
        <Modal onClose={() => setRejecting(null)}>
          <h2>Recusar pedido</h2>
          <p className="muted">{rejecting.summary}</p>
          <input className="input" placeholder="Motivo (opcional)" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn" onClick={() => setRejecting(null)}>
              Voltar
            </button>
            <button className="btn danger" onClick={reject}>
              Recusar
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
