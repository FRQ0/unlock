'use client';
import { useEffect, useMemo, useState } from 'react';
import { Lock, Sheet, ShiftPill, initials } from '@/components/ui';
import { addDays, dateTime, dayMonth, parse, today, weekDates, weekLabel, weekStartOf } from '@/lib/dates';
import { hoursOf, orderedEmployees, tplMap } from '@/lib/derive';
import { buildInput } from '@/lib/input';
import type { CompanyData, SwapRequest } from '@/lib/model';
import { uid } from '@/lib/model';
import { checkSwap, extraCandidates, normalize } from '@/lib/scheduler';
import type { SwapResult } from '@/lib/scheduler/swap';
import { DAYS_LONG, DAYS_SHORT, DAYS_TITLE, fmtHours, longLabel } from '@/lib/scheduler/time';
import { useApp } from '@/lib/store';

type Tab = 'semana' | 'equipe' | 'pedidos' | 'avisos' | 'horas';
const ME_KEY = 'unlock-escala:eu';

export default function EmployeeApp() {
  const { data, state, setCompany } = useApp();
  const [me, setMe] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ME_KEY) || '{}');
      if (saved.company && state.companies[saved.company]) {
        if (saved.company !== state.currentId) setCompany(saved.company);
        setMe(saved.emp ?? null);
      }
    } catch {}
    setLoaded(true);
  }, []); // eslint-disable-line
  const choose = (emp: string | null) => {
    setMe(emp);
    localStorage.setItem(ME_KEY, JSON.stringify({ company: state.currentId, emp }));
  };
  const emp = data.employees.find((e) => e.id === me && e.active && e.kind !== 'dono');
  if (!loaded) return null;
  return <div className="m-wrap">{emp ? <Home data={data} meId={emp.id} onLogout={() => choose(null)} /> : <Pick onPick={choose} />}</div>;
}

function Pick({ onPick }: { onPick: (id: string) => void }) {
  const { state, data, setCompany } = useApp();
  return (
    <div className="m-app gridbg-soft">
      <div className="m-top">
        <span className="brand">
          <Lock size={22} />
          <b style={{ fontFamily: 'var(--wide)', fontStretch: '125%', fontWeight: 800 }}>UNLOCK</b>
        </span>
        <span className="mono muted">ESCALA</span>
      </div>
      <div className="m-body" style={{ position: 'relative' }}>
        <span className="mono lime">// ENTRAR</span>
        <h1 className="wide" style={{ fontSize: 34, margin: '10px 0 8px' }}>
          Quem é você?
        </h1>
        <p className="muted" style={{ marginTop: 0 }}>
          Na versão final cada um entra pelo link que chega no WhatsApp. Aqui, na demonstração, é só tocar no seu nome.
        </p>
        <select className="input" value={state.currentId} onChange={(e) => setCompany(e.target.value)} style={{ marginBottom: 14 }} aria-label="Empresa">
          {state.order.map((id) => (
            <option key={id} value={id}>
              {state.companies[id].company.name}
            </option>
          ))}
        </select>
        <div className="who-pick">
          {orderedEmployees(data)
            .filter((e) => e.kind !== 'dono')
            .map((e) => (
              <button key={e.id} onClick={() => onPick(e.id)}>
                <span className="avatar">{initials(e.name)}</span>
                {e.name}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

function Home({ data, meId, onLogout }: { data: CompanyData; meId: string; onLogout: () => void }) {
  const { update, notify, toast } = useApp();
  const [tab, setTab] = useState<Tab>('semana');
  const [ws, setWs] = useState(() => weekStartOf(today()));
  const [sheet, setSheet] = useState<{ day: number } | null>(null);
  const me = data.employees.find((e) => e.id === meId)!;
  const first = me.name.split(' ')[0];
  const sched = data.schedules[ws];
  const published = sched?.status === 'publicada' || (sched && sched.publishedAt) ? sched : undefined;
  const input = useMemo(() => buildInput(data, ws), [data, ws]);
  const grid = useMemo(() => normalize(input, published?.grid), [input, published]);
  const tpl = tplMap(data);
  const dates = weekDates(ws);
  const myNotices = data.notices.filter((n) => n.to === meId || n.to === 'all');
  const unread = myNotices.filter((n) => !n.read.includes(meId)).length;
  const invites = data.extras.filter((x) => x.status === 'aberto' && x.invited.includes(meId) && !x.declined.includes(meId));
  const myReqs = data.requests.filter((r) => r.requesterId === meId || r.colleagueId === meId);

  // próximo turno
  const next = useMemo(() => {
    const t = today();
    for (let k = 0; k < 14; k++) {
      const date = addDays(t, k);
      const w = weekStartOf(date);
      const s = data.schedules[w];
      if (!s?.publishedAt) continue;
      const d = (parse(date).getUTCDay() + 6) % 7;
      const c = s.grid[meId]?.[d];
      if (c?.t) return { date, d, t: tpl.get(c.t)! };
    }
    return null;
  }, [data, meId]); // eslint-disable-line

  function accept(xid: string) {
    const x = data.extras.find((y) => y.id === xid)!;
    const s = data.schedules[x.weekStart];
    if (!s) return;
    const inp = buildInput(data, x.weekStart);
    const ok = extraCandidates(inp, s.grid, x.day, x.templateId, x.role).some((c) => c.id === meId);
    if (!ok) {
      toast('Esse turno não cabe mais na sua escala', 'erro');
      return;
    }
    update(
      (d) => {
        const call = d.extras.find((y) => y.id === xid)!;
        call.status = 'preenchido';
        call.acceptedBy = meId;
        const sc = d.schedules[x.weekStart];
        if (!sc.grid[meId]) sc.grid[meId] = Array.from({ length: 7 }, () => ({ t: null }));
        sc.grid[meId][x.day] = { t: x.templateId, r: x.role, o: 'extra' };
        notify(d, 'owner', 'Extra confirmado', `${me.name} vem ${DAYS_LONG[x.day]} (${x.reason}).`);
        for (const other of call.invited.filter((i) => i !== meId)) notify(d, other, 'Extra preenchido', `O turno extra de ${DAYS_LONG[x.day]} já foi pego.`);
      },
      { action: 'Extra aceito', detail: `${me.name} · ${DAYS_TITLE[x.day]}`, who: me.name },
    );
    toast('Fechado! Já está na sua escala');
  }
  function decline(xid: string) {
    update((d) => {
      const call = d.extras.find((y) => y.id === xid)!;
      call.declined.push(meId);
    });
  }

  return (
    <div className="m-app">
      <div className="m-top">
        <div>
          <span className="mono muted">// {data.company.name.toUpperCase()}</span>
          <div className="m-hello">Oi, {first} 👋</div>
        </div>
        <button className="avatar" style={{ cursor: 'pointer' }} onClick={onLogout} title="Trocar de pessoa">
          {initials(me.name)}
        </button>
      </div>
      <div className="m-body">
        {tab === 'semana' && (
          <>
            {invites.map((x) => {
              const t = tpl.get(x.templateId);
              return (
                <div key={x.id} className="card tight aim" style={{ marginBottom: 12, borderColor: 'rgba(200,245,66,.5)' }}>
                  <span className="mono lime">// CONVITE PRA EXTRA</span>
                  <div style={{ fontWeight: 700, fontSize: 17, margin: '6px 0 2px' }}>
                    {DAYS_TITLE[x.day]} {dayMonth(weekDates(x.weekStart)[x.day])} · {t ? longLabel(t) : ''}
                  </div>
                  <div className="muted" style={{ fontSize: 14 }}>
                    {x.reason}. Pode vir?
                  </div>
                  <div className="row" style={{ marginTop: 12 }}>
                    <button className="btn primary grow" onClick={() => accept(x.id)}>
                      Aceito
                    </button>
                    <button className="btn grow" onClick={() => decline(x.id)}>
                      Não posso
                    </button>
                  </div>
                </div>
              );
            })}
            {next && (
              <div className="card m-next gridbg-soft">
                <span className="mono cyan">// PRÓXIMO TURNO</span>
                <div className="big">{next.date === today() ? 'HOJE' : DAYS_TITLE[next.d].toUpperCase()}</div>
                <div className="muted">
                  {longLabel(next.t)} · {dayMonth(next.date)}
                </div>
              </div>
            )}
            <div className="row between" style={{ margin: '18px 4px 10px' }}>
              <div>
                <b>Sua semana</b>
                <div className="muted" style={{ fontSize: 13 }}>
                  {weekLabel(ws)}
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="iconbtn" onClick={() => setWs(addDays(ws, -7))} aria-label="Semana anterior">
                  ‹
                </button>
                <button className="iconbtn" onClick={() => setWs(addDays(ws, 7))} aria-label="Próxima semana">
                  ›
                </button>
              </div>
            </div>
            {!published ? (
              <div className="card empty">A escala dessa semana ainda não foi publicada. Você recebe um aviso quando sair.</div>
            ) : (
              <div className="card" style={{ padding: 0 }}>
                {dates.map((date, d) => {
                  const c = grid[meId]?.[d];
                  return (
                    <button
                      key={date}
                      className={`m-day${date === today() ? ' today' : ''}`}
                      style={{ width: '100%', background: date === today() ? undefined : 'transparent', border: 0, borderBottom: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}
                      onClick={() => setSheet({ day: d })}
                    >
                      <span className="d">
                        <b>{DAYS_SHORT[d]}</b>
                        {dayMonth(date)}
                      </span>
                      <ShiftPill cell={c} tpl={c?.t ? tpl.get(c.t) : undefined} long />
                    </button>
                  );
                })}
              </div>
            )}
            {published && (
              <p className="muted" style={{ fontSize: 13, textAlign: 'center', marginTop: 14 }}>
                Toque num dia para trocar folga ou turno com um colega.
              </p>
            )}
          </>
        )}

        {tab === 'equipe' && (
          <>
            <h2 style={{ margin: '8px 4px 12px' }}>Equipe · {weekLabel(ws)}</h2>
            {!published ? (
              <div className="card empty">Escala ainda não publicada.</div>
            ) : (
              dates.map((date, d) => {
                const working = orderedEmployees(data)
                  .map((e) => ({ e, c: grid[e.id]?.[d] }))
                  .filter((x) => x.c?.t)
                  .sort((a, b) => (tpl.get(a.c!.t!)?.start ?? 0) - (tpl.get(b.c!.t!)?.start ?? 0));
                return (
                  <div key={date} className="card tight" style={{ marginBottom: 10 }}>
                    <span className="mono muted">
                      // {DAYS_TITLE[d].toUpperCase()} {dayMonth(date)}
                    </span>
                    {working.length === 0 && <div className="muted">Loja fechada</div>}
                    {working.map(({ e, c }) => (
                      <div key={e.id} className="row between" style={{ padding: '6px 0' }}>
                        <span style={{ fontWeight: e.id === meId ? 700 : 500, color: e.id === meId ? 'var(--lime)' : undefined }}>{e.name}</span>
                        <ShiftPill cell={c} tpl={tpl.get(c!.t!)} />
                      </div>
                    ))}
                  </div>
                );
              })
            )}
          </>
        )}

        {tab === 'pedidos' && <MyRequests data={data} meId={meId} reqs={myReqs} />}

        {tab === 'avisos' && (
          <>
            <div className="row between" style={{ margin: '8px 4px 12px' }}>
              <h2 style={{ margin: 0 }}>Avisos</h2>
              {unread > 0 && (
                <button
                  className="btn sm"
                  onClick={() =>
                    update((d) => {
                      for (const n of d.notices) if ((n.to === meId || n.to === 'all') && !n.read.includes(meId)) n.read.push(meId);
                    })
                  }
                >
                  Marcar como lidos
                </button>
              )}
            </div>
            {myNotices.length === 0 && <div className="card empty">Nenhum aviso por enquanto.</div>}
            {myNotices.map((n) => (
              <div key={n.id} className="card tight" style={{ marginBottom: 8, borderColor: n.read.includes(meId) ? undefined : 'rgba(200,245,66,.45)' }}>
                <div className="row between">
                  <b>{n.title}</b>
                  <span className="mono muted" style={{ fontSize: 10 }}>
                    {dateTime(n.at)}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: 14 }}>
                  {n.body}
                </div>
              </div>
            ))}
            <PushOptIn />
          </>
        )}

        {tab === 'horas' && <MyHours data={data} meId={meId} />}
      </div>

      <nav className="m-nav">
        {(
          [
            ['semana', '▦', 'Semana'],
            ['equipe', '◉', 'Equipe'],
            ['pedidos', '⇄', 'Pedidos'],
            ['avisos', '◔', 'Avisos'],
            ['horas', '◷', 'Horas'],
          ] as [Tab, string, string][]
        ).map(([k, i, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            <span className="i">{i}</span>
            {l}
            {k === 'avisos' && unread > 0 && <span className="dotn" />}
            {k === 'semana' && invites.length > 0 && <span className="dotn" />}
          </button>
        ))}
      </nav>

      {sheet && published && <DaySheet data={data} meId={meId} ws={ws} day={sheet.day} onClose={() => setSheet(null)} onSent={() => (setSheet(null), setTab('pedidos'))} />}
    </div>
  );
}

function DaySheet({ data, meId, ws, day, onClose, onSent }: { data: CompanyData; meId: string; ws: string; day: number; onClose: () => void; onSent: () => void }) {
  const { update, notify, toast } = useApp();
  const input = useMemo(() => buildInput(data, ws), [data, ws]);
  const grid = useMemo(() => normalize(input, data.schedules[ws]?.grid), [input, data, ws]);
  const tpl = tplMap(data);
  const me = data.employees.find((e) => e.id === meId)!;
  const mine = grid[meId][day];
  const working = !!mine.t;
  const [mode, setMode] = useState<'folga' | 'turno' | 'indisponivel'>(working ? 'folga' : 'folga');
  const [colleague, setColleague] = useState<string | null>(null);
  const [dayB, setDayB] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [sent, setSent] = useState(false);

  const colleagues = data.employees.filter((e) => e.active && e.id !== meId && e.kind !== 'dono' && e.kind !== 'intermitente');
  // troca de folga: eu trabalho no dia A e o colega folga; no dia B eu folgo e ele trabalha (ou o contrário)
  const options = colleagues
    .map((c) => {
      const g = grid[c.id];
      if (mode === 'folga') {
        if (!!g[day].t === working) return null;
        const bs = [0, 1, 2, 3, 4, 5, 6].filter((b) => b !== day && !!grid[meId][b].t !== working && !!g[b].t === working);
        if (!bs.length) return null;
        return { c, bs };
      }
      if (mode === 'turno') {
        if (!working || !g[day].t || g[day].t === mine.t) return null;
        return { c, bs: [] as number[] };
      }
      return null;
    })
    .filter(Boolean) as { c: (typeof colleagues)[number]; bs: number[] }[];

  const sel = options.find((o) => o.c.id === colleague);
  const b = mode === 'folga' ? (dayB ?? sel?.bs[0] ?? null) : null;
  let result: SwapResult | null = null;
  if (sel && (mode === 'turno' || b !== null)) {
    // a troca é sempre do ponto de vista: requester folga em A (se trabalha) ou trabalha em A
    result = checkSwap(input, grid, { kind: mode === 'turno' ? 'turno' : 'folga', requesterId: meId, colleagueId: sel.c.id, dayA: day, dayB: b ?? undefined });
  }

  function send() {
    const owner = data.company.ownerName;
    const req: SwapRequest = {
      id: uid('r'),
      createdAt: new Date().toISOString(),
      weekStart: ws,
      kind: mode,
      requesterId: meId,
      colleagueId: mode === 'indisponivel' ? undefined : sel?.c.id,
      dayA: day,
      dayB: b ?? undefined,
      message: msg || undefined,
      status: 'aguardando',
      checks: result?.checks ?? [],
      ok: mode === 'indisponivel' ? true : !!result?.ok,
      summary:
        mode === 'indisponivel' ? `${me.name.split(' ')[0]} não pode trabalhar ${day >= 5 ? 'no' : 'na'} ${DAYS_LONG[day]}.` : (result?.summary ?? ''),
    };
    update(
      (d) => {
        d.requests.unshift(req);
        notify(d, 'owner', 'Novo pedido', req.summary);
        if (req.colleagueId) notify(d, req.colleagueId, 'Pedido de troca com você', `${req.summary} Aguardando ${owner}.`);
      },
      { action: 'Pediu troca', detail: req.summary, who: me.name },
    );
    setSent(true);
    toast(`Enviado pro ${owner} ✓`);
    setTimeout(onSent, 900);
  }

  const t = mine.t ? tpl.get(mine.t) : undefined;
  return (
    <Sheet onClose={onClose}>
      <div className="row between">
        <div>
          <span className="mono muted">
            // {DAYS_TITLE[day].toUpperCase()} {dayMonth(weekDates(ws)[day])}
          </span>
          <h2 style={{ margin: '4px 0 0' }}>{working ? 'Trocar folga ou turno' : 'Você folga nesse dia'}</h2>
        </div>
        <ShiftPill cell={mine} tpl={t} />
      </div>
      <div className="seg" style={{ margin: '14px 0 6px', width: '100%' }}>
        <button className={mode === 'folga' ? 'on' : ''} style={{ flex: 1 }} onClick={() => (setMode('folga'), setColleague(null), setDayB(null))}>
          Trocar folga
        </button>
        {working && (
          <button className={mode === 'turno' ? 'on' : ''} style={{ flex: 1 }} onClick={() => (setMode('turno'), setColleague(null))}>
            Trocar turno
          </button>
        )}
        {working && (
          <button className={mode === 'indisponivel' ? 'on' : ''} style={{ flex: 1 }} onClick={() => setMode('indisponivel')}>
            Não posso
          </button>
        )}
      </div>

      {mode !== 'indisponivel' && (
        <>
          <span className="mono muted" style={{ display: 'block', margin: '14px 0 8px' }}>
            // COM QUEM?
          </span>
          {options.length === 0 && <div className="muted">Ninguém da equipe encaixa nessa troca.</div>}
          <div className="row" style={{ gap: 8 }}>
            {options.map((o) => (
              <button key={o.c.id} className={`chip${colleague === o.c.id ? '' : ''}`} style={colleague === o.c.id ? { borderColor: 'var(--lime)', background: 'rgba(200,245,66,.1)' } : undefined} onClick={() => (setColleague(o.c.id), setDayB(null))}>
                {o.c.name}
              </button>
            ))}
          </div>
          {sel && mode === 'folga' && sel.bs.length > 1 && (
            <>
              <span className="mono muted" style={{ display: 'block', margin: '14px 0 8px' }}>
                // {working ? 'VOCÊ TRABALHA EM QUAL DIA?' : 'VOCÊ FOLGA EM QUAL DIA?'}
              </span>
              <div className="row" style={{ gap: 8 }}>
                {sel.bs.map((x) => (
                  <button key={x} className="chip" style={b === x ? { borderColor: 'var(--lime)', background: 'rgba(200,245,66,.1)' } : undefined} onClick={() => setDayB(x)}>
                    {DAYS_TITLE[x]}
                  </button>
                ))}
              </div>
            </>
          )}
          {sel && result && (
            <>
              <div className="swapline">
                <b>{DAYS_TITLE[day]}</b>
                <span className="lime" style={{ fontSize: 20 }}>
                  ⇄
                </span>
                <b>{sel.c.name.split(' ')[0]}</b>
              </div>
              <p className="muted" style={{ margin: '0 0 8px', fontSize: 14 }}>
                {mode === 'folga' && b !== null
                  ? working
                    ? `Você folga ${day >= 5 ? 'no' : 'na'} ${DAYS_LONG[day]} e ${sel.c.name.split(' ')[0]} folga ${b >= 5 ? 'no' : 'na'} ${DAYS_LONG[b]}.`
                    : `Você trabalha ${day >= 5 ? 'no' : 'na'} ${DAYS_LONG[day]} e folga ${b >= 5 ? 'no' : 'na'} ${DAYS_LONG[b]}.`
                  : result.summary}
              </p>
              {result.checks.map((c, i) => (
                <div key={i} className={`check ${c.ok ? 'ok' : 'no'}`}>
                  <span className="ic">{c.ok ? '✓' : '✕'}</span>
                  <span>{c.ok ? c.label : `Não dá: ${c.label}`}</span>
                </div>
              ))}
            </>
          )}
        </>
      )}

      {mode === 'indisponivel' && (
        <p className="muted" style={{ fontSize: 14 }}>
          Avise que não pode trabalhar nesse dia. O {data.company.ownerName} vê o pedido e reorganiza a escala.
        </p>
      )}

      <textarea className="input" placeholder="Mensagem (opcional)" value={msg} onChange={(e) => setMsg(e.target.value)} style={{ marginTop: 12, minHeight: 60 }} />
      <button
        className="btn primary block lg"
        style={{ marginTop: 14 }}
        disabled={sent || (mode !== 'indisponivel' && !result?.ok)}
        onClick={send}
      >
        {sent ? `Enviado pro ${data.company.ownerName} ✓` : mode === 'indisponivel' ? 'Avisar' : 'Pedir troca'}
      </button>
    </Sheet>
  );
}

function MyRequests({ data, meId, reqs }: { data: CompanyData; meId: string; reqs: SwapRequest[] }) {
  const { update } = useApp();
  const label = { aguardando: 'Aguardando', aprovada: 'Aprovada ✓', recusada: 'Recusada', cancelada: 'Cancelada' };
  return (
    <>
      <h2 style={{ margin: '8px 4px 12px' }}>Pedidos</h2>
      {reqs.length === 0 && <div className="card empty">Você não tem pedidos. Toque num dia da sua semana para pedir troca.</div>}
      {reqs.map((r) => (
        <div key={r.id} className="card tight" style={{ marginBottom: 10 }}>
          <div className="row between">
            <span className="mono muted">
              // {r.kind === 'folga' ? 'TROCA DE FOLGA' : r.kind === 'turno' ? 'TROCA DE TURNO' : 'NÃO POSSO'} · {weekLabel(r.weekStart)}
            </span>
            <span className={`badge ${r.status === 'aprovada' ? 'ok' : r.status === 'recusada' ? 'bad' : ''}`}>{label[r.status]}</span>
          </div>
          <div style={{ margin: '8px 0 4px', fontWeight: 600 }}>{r.summary}</div>
          {r.reason && <div className="muted">Motivo: {r.reason}</div>}
          {r.status === 'aguardando' && r.requesterId === meId && (
            <button
              className="btn sm"
              style={{ marginTop: 8 }}
              onClick={() =>
                update((d) => {
                  const x = d.requests.find((y) => y.id === r.id);
                  if (x) x.status = 'cancelada';
                })
              }
            >
              Cancelar
            </button>
          )}
        </div>
      ))}
    </>
  );
}

function MyHours({ data, meId }: { data: CompanyData; meId: string }) {
  const me = data.employees.find((e) => e.id === meId)!;
  const month = today().slice(0, 7);
  const pub = Object.values(data.schedules).filter((s) => s.publishedAt);
  let monthH = 0;
  let sundays = 0;
  const tpl = tplMap(data);
  for (const s of pub) {
    weekDates(s.weekStart).forEach((date, d) => {
      const c = s.grid[meId]?.[d];
      if (!c?.t) return;
      if (date.startsWith(month)) monthH += (tpl.get(c.t)!.end - tpl.get(c.t)!.start - tpl.get(c.t)!.breakMin) / 60;
      if (d === 6) sundays++;
    });
  }
  const ws = weekStartOf(today());
  const s = data.schedules[ws];
  const weekH = s?.publishedAt ? hoursOf(data, s.grid, meId) : 0;
  return (
    <>
      <h2 style={{ margin: '8px 4px 12px' }}>Minhas horas</h2>
      <div className="grid-cards" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="card tight kpi">
          <span className="mono muted">// SEMANA</span>
          <div className="v">{fmtHours(weekH)}</div>
          <div className="muted" style={{ fontSize: 13 }}>
            de {me.contractHours || '—'}h
          </div>
        </div>
        <div className="card tight kpi">
          <span className="mono muted">// MÊS</span>
          <div className="v">{fmtHours(monthH)}</div>
          <div className="muted" style={{ fontSize: 13 }}>
            escalas publicadas
          </div>
        </div>
        <div className="card tight kpi">
          <span className="mono muted">// DOMINGOS</span>
          <div className="v">{sundays}</div>
          <div className="muted" style={{ fontSize: 13 }}>
            trabalhados no histórico
          </div>
        </div>
        <div className="card tight kpi">
          <span className="mono muted">// CONTRATO</span>
          <div className="v" style={{ fontSize: 22 }}>
            {{ clt: 'CLT', meio: 'Meio período', aprendiz: 'Aprendiz', intermitente: 'Intermitente', dono: 'Dono' }[me.kind]}
          </div>
        </div>
      </div>
    </>
  );
}

function PushOptIn() {
  const [st, setSt] = useState<string>('');
  useEffect(() => {
    if (typeof Notification !== 'undefined') setSt(Notification.permission);
  }, []);
  if (!st || st === 'granted') return null;
  return (
    <div className="card tight" style={{ marginTop: 14 }}>
      <b>Receber avisos no celular</b>
      <p className="muted" style={{ margin: '4px 0 10px', fontSize: 14 }}>
        Instale o app (Compartilhar → Adicionar à tela de início) e ative os avisos.
      </p>
      <button className="btn sm" onClick={() => Notification.requestPermission().then(setSt)}>
        Ativar avisos
      </button>
    </div>
  );
}
