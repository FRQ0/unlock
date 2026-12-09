'use client';
import { useState } from 'react';
import { Modal, Toggle, initials } from '@/components/ui';
import { dayMonth, today } from '@/lib/dates';
import { kindLabel, orderedEmployees, roleNames } from '@/lib/derive';
import { uid } from '@/lib/model';
import { DAYS_SHORT } from '@/lib/scheduler/time';
import type { Employee, EmployeeKind, Unavailability } from '@/lib/scheduler/types';
import { useApp } from '@/lib/store';

const KINDS: [EmployeeKind, string][] = [
  ['clt', 'CLT'],
  ['meio', 'Meio período'],
  ['aprendiz', 'Aprendiz'],
  ['intermitente', 'Intermitente (chamado quando precisa)'],
  ['dono', 'Dono / gerente (cobre se precisar)'],
];

function blank(roles: string[]): Employee {
  return { id: uid('e'), name: '', roles: roles.slice(0, 1), kind: 'clt', contractHours: 44, minor: false, unavailableWeekdays: [], preferOffWeekdays: [], sundayStreak: 0, active: true };
}

export default function EquipePage() {
  const { data, update, toast } = useApp();
  const [edit, setEdit] = useState<Employee | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [absence, setAbsence] = useState<Unavailability | null>(null);
  const emps = orderedEmployees(data);
  const inactive = data.employees.filter((e) => !e.active);
  const appUrl = typeof window !== 'undefined' ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ''}/m/` : '';

  function save() {
    if (!edit || !edit.name.trim()) return toast('Coloque o nome', 'erro');
    if (!edit.roles.length) return toast('Escolha pelo menos uma função', 'erro');
    update(
      (d) => {
        const i = d.employees.findIndex((e) => e.id === edit.id);
        if (i >= 0) d.employees[i] = edit;
        else d.employees.push(edit);
      },
      { action: isNew ? 'Cadastrou funcionário' : 'Editou funcionário', detail: edit.name },
    );
    setEdit(null);
    toast(isNew ? 'Cadastrado' : 'Salvo');
  }

  function importBulk() {
    const names = bulkText
      .split(/\n|,|;/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!names.length) return;
    update(
      (d) => {
        for (const n of names) d.employees.push({ ...blank(d.roles.map((r) => r.id)), id: uid('e'), name: n });
      },
      { action: 'Importou equipe', detail: `${names.length} pessoa(s)` },
    );
    setBulk(false);
    setBulkText('');
    toast(`${names.length} pessoa(s) cadastrada(s)`);
  }

  const toggleIn = (arr: number[], v: number) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v].sort());
  const upcomingAbs = data.unavailability.filter((u) => u.date >= today()).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <div className="pagehead">
        <div>
          <span className="mono acc">// EQUIPE</span>
          <h1 className="wide">{emps.length} pessoas</h1>
        </div>
        <div className="row">
          <button className="btn sm" onClick={() => setBulk(true)}>
            Colar lista de nomes
          </button>
          <button
            className="btn primary"
            onClick={() => {
              setIsNew(true);
              setEdit(blank(data.roles.map((r) => r.id)));
            }}
          >
            + Funcionário
          </button>
        </div>
      </div>
      <div className="layout2">
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="list">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Função</th>
                <th>Contrato</th>
                <th>Restrições</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {emps.map((e) => (
                <tr key={e.id}>
                  <td>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <span className="avatar">{initials(e.name)}</span>
                      <div>
                        <b>{e.name}</b>
                        {e.minor && <div className="mono muted" style={{ fontSize: 9.5 }}>MENOR DE IDADE</div>}
                      </div>
                    </div>
                  </td>
                  <td>{roleNames(data, e.roles)}</td>
                  <td>
                    <span className="pill">
                      {kindLabel(e)}
                      {e.contractHours ? ` · ${e.contractHours}h` : ''}
                    </span>
                  </td>
                  <td className="muted" style={{ fontSize: 13 }}>
                    {e.unavailableWeekdays.length ? `Não pode: ${e.unavailableWeekdays.map((d) => DAYS_SHORT[d]).join(', ')}` : ''}
                    {e.preferOffWeekdays.length ? `${e.unavailableWeekdays.length ? ' · ' : ''}Prefere folgar: ${e.preferOffWeekdays.map((d) => DAYS_SHORT[d]).join(', ')}` : ''}
                    {!e.unavailableWeekdays.length && !e.preferOffWeekdays.length && '—'}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {e.kind !== 'dono' && (
                      <a
                        className="btn sm ghost"
                        href={`https://wa.me/${e.phone ? '55' + e.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(`Oi, ${e.name.split(' ')[0]}! Sua escala agora fica no app: ${appUrl}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Enviar acesso pelo WhatsApp"
                      >
                        Enviar acesso
                      </a>
                    )}
                    <button
                      className="btn sm"
                      onClick={() => {
                        setIsNew(false);
                        setEdit(structuredClone(e));
                      }}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {inactive.length > 0 && (
            <div style={{ padding: 16 }} className="muted">
              Inativos: {inactive.map((e) => e.name).join(', ')}
            </div>
          )}
        </div>
        <aside className="card tight panel-list">
          <div className="row between">
            <span className="mono muted">// FÉRIAS, ATESTADOS, FOLGAS</span>
            <button
              className="btn sm"
              onClick={() => setAbsence({ id: uid('u'), employeeId: emps.find((e) => e.kind !== 'dono')?.id ?? '', date: today(), kind: 'ferias' })}
            >
              + Lançar
            </button>
          </div>
          {upcomingAbs.length === 0 && <div className="muted">Nada lançado. O sistema não escala ninguém nos dias lançados aqui.</div>}
          {upcomingAbs.map((u) => (
            <div className="issue" key={u.id}>
              <span className="ic" style={{ background: 'var(--surface-2)' }}>
                {u.kind === 'ferias' ? '✈' : u.kind === 'atestado' ? '✚' : '•'}
              </span>
              <div className="grow">
                <b>{data.employees.find((e) => e.id === u.employeeId)?.name}</b> · {dayMonth(u.date)}
                <div className="muted">{{ ferias: 'Férias', atestado: 'Atestado', folga: 'Folga pedida', indisponivel: 'Não pode' }[u.kind]}{u.note ? ` · ${u.note}` : ''}</div>
              </div>
              <button
                className="iconbtn"
                aria-label="Remover"
                onClick={() =>
                  update((d) => {
                    d.unavailability = d.unavailability.filter((x) => x.id !== u.id);
                  })
                }
              >
                ✕
              </button>
            </div>
          ))}
        </aside>
      </div>

      {edit && (
        <Modal onClose={() => setEdit(null)}>
          <span className="mono acc">// {isNew ? 'NOVO FUNCIONÁRIO' : 'EDITAR'}</span>
          <h2>{edit.name || 'Funcionário'}</h2>
          <div className="stack" style={{ marginTop: 14 }}>
            <div className="row">
              <label className="field grow">
                <span className="mono muted">NOME</span>
                <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
              </label>
              <label className="field grow">
                <span className="mono muted">WHATSAPP</span>
                <input className="input" inputMode="tel" placeholder="34 99999-9999" value={edit.phone ?? ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
              </label>
            </div>
            <div className="field">
              <span className="mono muted">FUNÇÕES QUE SABE FAZER</span>
              <div className="row" style={{ gap: 8 }}>
                {data.roles.map((r) => {
                  const on = edit.roles.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="chip"
                      style={on ? { borderColor: 'var(--laranja)', background: 'rgba(254,105,59,.1)' } : undefined}
                      onClick={() => setEdit({ ...edit, roles: on ? edit.roles.filter((x) => x !== r.id) : [...edit.roles, r.id] })}
                    >
                      {on ? '✓ ' : ''}
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="row">
              <label className="field grow">
                <span className="mono muted">CONTRATO</span>
                <select
                  className="input"
                  value={edit.kind}
                  onChange={(e) => {
                    const kind = e.target.value as EmployeeKind;
                    setEdit({ ...edit, kind, contractHours: kind === 'clt' ? 44 : kind === 'meio' ? 30 : kind === 'aprendiz' ? 30 : 0 });
                  }}
                >
                  {KINDS.map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              {(edit.kind === 'clt' || edit.kind === 'meio' || edit.kind === 'aprendiz') && (
                <label className="field" style={{ width: 130 }}>
                  <span className="mono muted">HORAS/SEMANA</span>
                  <input className="input num" type="number" min={1} max={44} value={edit.contractHours} onChange={(e) => setEdit({ ...edit, contractHours: Number(e.target.value) })} />
                </label>
              )}
            </div>
            <div className="field">
              <span className="mono muted">NÃO PODE TRABALHAR</span>
              <div className="row" style={{ gap: 6 }}>
                {DAYS_SHORT.map((d, i) => (
                  <button key={d} type="button" className="chip" style={edit.unavailableWeekdays.includes(i) ? { borderColor: 'var(--danger)', color: 'var(--danger)' } : undefined} onClick={() => setEdit({ ...edit, unavailableWeekdays: toggleIn(edit.unavailableWeekdays, i) })}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="mono muted">PREFERE FOLGAR</span>
              <div className="row" style={{ gap: 6 }}>
                {DAYS_SHORT.map((d, i) => (
                  <button key={d} type="button" className="chip" style={edit.preferOffWeekdays.includes(i) ? { borderColor: 'var(--laranja)', color: 'var(--laranja)' } : undefined} onClick={() => setEdit({ ...edit, preferOffWeekdays: toggleIn(edit.preferOffWeekdays, i) })}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div className="row between">
              <span>Menor de idade (sem noite, máx. 6h por dia)</span>
              <Toggle on={edit.minor} onChange={(v) => setEdit({ ...edit, minor: v })} label="Menor de idade" />
            </div>
            <div className="row between">
              <span>Domingos seguidos já trabalhados</span>
              <input className="input num" style={{ width: 90 }} type="number" min={0} max={9} value={edit.sundayStreak} onChange={(e) => setEdit({ ...edit, sundayStreak: Number(e.target.value) })} />
            </div>
            <div className="row between">
              <span>Ativo</span>
              <Toggle on={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="Ativo" />
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 20 }}>
            {!isNew ? (
              <button
                className="btn sm danger"
                onClick={() => {
                  if (!confirm(`Excluir ${edit.name} e todos os dados dessa pessoa (LGPD)?`)) return;
                  update(
                    (d) => {
                      d.employees = d.employees.filter((e) => e.id !== edit.id);
                      d.unavailability = d.unavailability.filter((u) => u.employeeId !== edit.id);
                      d.requests = d.requests.filter((r) => r.requesterId !== edit.id && r.colleagueId !== edit.id);
                      d.notices = d.notices.filter((n) => n.to !== edit.id);
                      for (const s of Object.values(d.schedules)) delete s.grid[edit.id];
                    },
                    { action: 'Excluiu dados de funcionário', detail: 'Pedido de exclusão (LGPD)' },
                  );
                  setEdit(null);
                }}
              >
                Excluir dados
              </button>
            ) : (
              <span />
            )}
            <div className="row">
              <button className="btn" onClick={() => setEdit(null)}>
                Cancelar
              </button>
              <button className="btn primary" onClick={save}>
                Salvar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {bulk && (
        <Modal onClose={() => setBulk(false)}>
          <span className="mono acc">// IMPORTAR</span>
          <h2>Cole os nomes</h2>
          <p className="muted">Um por linha ou separados por vírgula. Todos entram como CLT 44h na função {data.roles[0]?.name}; depois é só ajustar.</p>
          <textarea className="input" rows={8} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={'Maria\nJosé\nPedro'} autoFocus />
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
            <button className="btn" onClick={() => setBulk(false)}>
              Cancelar
            </button>
            <button className="btn primary" onClick={importBulk}>
              Importar
            </button>
          </div>
        </Modal>
      )}

      {absence && (
        <Modal onClose={() => setAbsence(null)}>
          <span className="mono acc">// LANÇAR AUSÊNCIA</span>
          <h2>Férias, atestado ou folga</h2>
          <div className="stack" style={{ marginTop: 12 }}>
            <select className="input" value={absence.employeeId} onChange={(e) => setAbsence({ ...absence, employeeId: e.target.value })}>
              {emps
                .filter((e) => e.kind !== 'dono')
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </select>
            <div className="row">
              <input className="input grow" type="date" value={absence.date} onChange={(e) => setAbsence({ ...absence, date: e.target.value })} style={{ width: 'auto' }} />
              <select className="input grow" value={absence.kind} onChange={(e) => setAbsence({ ...absence, kind: e.target.value as Unavailability['kind'] })} style={{ width: 'auto' }}>
                <option value="ferias">Férias</option>
                <option value="atestado">Atestado</option>
                <option value="folga">Folga pedida</option>
                <option value="indisponivel">Não pode</option>
              </select>
            </div>
            <label className="row between">
              <span>Repetir por quantos dias</span>
              <input id="abs-days" className="input num" type="number" min={1} max={60} defaultValue={1} style={{ width: 90 }} />
            </label>
            <input className="input" placeholder="Observação (opcional)" value={absence.note ?? ''} onChange={(e) => setAbsence({ ...absence, note: e.target.value })} />
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn" onClick={() => setAbsence(null)}>
              Cancelar
            </button>
            <button
              className="btn primary"
              onClick={() => {
                const n = Math.max(1, Number((document.getElementById('abs-days') as HTMLInputElement)?.value || 1));
                update(
                  (d) => {
                    const start = new Date(absence.date + 'T12:00:00Z');
                    for (let k = 0; k < n; k++) {
                      const dt = new Date(start.getTime() + k * 86400000).toISOString().slice(0, 10);
                      d.unavailability.push({ ...absence, id: uid('u'), date: dt });
                    }
                  },
                  { action: 'Lançou ausência', detail: `${data.employees.find((e) => e.id === absence.employeeId)?.name} · ${n} dia(s)` },
                );
                setAbsence(null);
                toast('Lançado · a escala vai respeitar');
              }}
            >
              Lançar
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
