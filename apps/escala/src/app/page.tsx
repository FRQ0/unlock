'use client';
import { useEffect, useMemo, useState } from 'react';
import { EscolhaFuncao, Janela, Topo, folhasPorFuncao } from '@/components/ui';
import { addDays, dayMonth, longDate, parse, today, weekDates, weekStartOf } from '@/lib/dates';
import { holidayOn, hoursOf, tplMap, tplOptions } from '@/lib/derive';
import { buildInput, makeSchedule } from '@/lib/input';
import type { CompanyData } from '@/lib/model';
import { generateSchedule, normalize, validateSchedule } from '@/lib/scheduler';
import { DAYS_SHORT, DAYS_TITLE, fmtHours, hm, workHours } from '@/lib/scheduler/time';
import type { Cell, Grid, ShiftTemplate, Unavailability } from '@/lib/scheduler/types';
import { useApp } from '@/lib/store';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
const AUSENCIA: Record<string, string> = { ferias: 'FÉRIAS', atestado: 'ATESTADO', indisponivel: 'FALTA', folga: 'FOLGA' };
const horario = (t: Pick<ShiftTemplate, 'start' | 'end'>) => `${hm(t.start)} às ${hm(t.end)}`;
/** na célula: numa linha só, para ler fácil no papel ("12h–20h30") */
const curto = (t: Pick<ShiftTemplate, 'start' | 'end'>) => `${hm(t.start)}–${hm(t.end)}`;

function periodo(ws: string) {
  const a = parse(ws);
  const end = addDays(ws, 6);
  const b = parse(end);
  if (a.getUTCMonth() === b.getUTCMonth()) return `${a.getUTCDate()} a ${longDate(end)}`;
  return `${longDate(ws).replace(/ de \d{4}$/, '')} a ${longDate(end)}`;
}

/** "Seg a Sex, 8h às 18h · Sáb, 8h às 13h · Dom fechado" */
function funcionamento(data: CompanyData) {
  const parts: string[] = [];
  let i = 0;
  const o = [...data.opening].sort((x, y) => x.day - y.day);
  while (i < o.length) {
    let j = i;
    const same = (a: (typeof o)[0], b: (typeof o)[0]) => a.closed === b.closed && (a.closed || (a.open === b.open && a.close === b.close));
    while (j + 1 < o.length && same(o[j + 1], o[i])) j++;
    const dias = i === j ? DAYS_TITLE[o[i].day].slice(0, 3) : `${DAYS_TITLE[o[i].day].slice(0, 3)} a ${DAYS_TITLE[o[j].day].slice(0, 3)}`;
    parts.push(o[i].closed ? `${dias} fechado` : `${dias}, ${hm(o[i].open)} às ${hm(o[i].close)}`);
    i = j + 1;
  }
  return parts.join(' · ');
}

export default function Escala() {
  const { data, update, toast } = useApp();
  const [ws, setWs] = useState(() => weekStartOf(today()));
  const [edit, setEdit] = useState<{ emp: string; day: number } | null>(null);
  const [funcao, setFuncao] = useState('todas');
  const [hist, setHist] = useState<Record<string, { grid: Grid; aus: Unavailability[] }[]>>({});
  const s = data.schedules[ws];

  // semana nova: monta sozinha na primeira vez que abre
  useEffect(() => {
    if (!s) update((d) => void (d.schedules[ws] ??= makeSchedule(d, ws, 1)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws, s]);

  const input = useMemo(() => buildInput(data, ws), [data, ws]);
  const grid = useMemo(() => (s ? normalize(input, s.grid) : null), [input, s]);
  const viol = useMemo(() => (grid ? validateSchedule(input, grid) : []), [input, grid]);
  if (!s || !grid) return <Topo />;

  const law = input.law;
  const tpl = tplMap(data);
  const dates = weekDates(ws);
  const closed = new Set(input.closedDays ?? []);
  const emps = data.employees.filter((e) => e.active && e.kind !== 'intermitente');
  const grupos = data.roles.map((r) => ({ r, emps: emps.filter((e) => e.roles[0] === r.id) })).filter((g) => g.emps.length);
  const semFuncao = emps.filter((e) => !data.roles.some((r) => r.id === e.roles[0]));
  if (semFuncao.length) grupos.push({ r: { id: '-', name: 'Equipe' }, emps: semFuncao });
  const erros = viol.filter((v) => v.severity === 'erro');
  // com a equipe que tem, o que não dá para cobrir não é "problema": o motor já divide a falta entre os dias
  const cobertura = [...new Set(erros.filter((v) => v.code === 'COBERTURA').map((v) => v.message))];
  const corrigiveis = erros.filter((v) => v.code !== 'COBERTURA');
  const alertas = viol.filter((v) => v.severity === 'alerta');
  const errCell = new Set(erros.filter((v) => v.employeeId && v.day !== undefined).map((v) => `${v.employeeId}:${v.day}`));
  const ausencia = (emp: string, day: number): Unavailability | undefined => data.unavailability.find((u) => u.employeeId === emp && u.date === dates[day]);
  const usados = data.templates.filter((t) => Object.values(grid).some((row) => row.some((c) => c.t === t.id)));
  const manual = Object.values(grid).some((row) => row.some((c) => c.lock));
  // uma folha com todo mundo, uma folha por função ou só uma função
  const folhas = folhasPorFuncao(grupos, funcao);
  // cada folha numa página só: com muita gente imprime em pé (A4 retrato) e a linha encolhe para caber todo mundo
  const retrato = folhas.some((f) => f.reduce((n, g) => n + g.emps.length, 0) > 16);

  const salvarHist = () => setHist((h) => ({ ...h, [ws]: [...(h[ws] ?? []).slice(-19), { grid: structuredClone(grid), aus: structuredClone(data.unavailability) }] }));
  const mudar = (fn: (d: CompanyData, g: Grid) => void) => {
    salvarHist();
    update((d) => {
      const sc = d.schedules[ws];
      sc.grid = normalize(buildInput(d, ws), sc.grid);
      fn(d, sc.grid);
      sc.version++;
    });
  };
  const gerar = (modo: 'corrigir' | 'nova') => {
    salvarHist();
    update((d) => {
      const sc = d.schedules[ws];
      const seed = modo === 'nova' ? sc.seed + 1 : sc.seed;
      const res = generateSchedule(buildInput(d, ws), { seed, current: sc.grid, stabilityWeight: modo === 'corrigir' ? 4 : 0 });
      d.schedules[ws] = { ...sc, grid: res.grid, seed, generatedAt: new Date().toISOString(), version: sc.version + 1 };
    });
    toast(modo === 'nova' ? 'Escala montada de novo. O que você mudou na mão ficou como estava.' : 'Pronto, corrigido mexendo o mínimo.');
  };
  const desfazer = () => {
    const pilha = hist[ws] ?? [];
    const last = pilha[pilha.length - 1];
    if (!last) return;
    setHist((h) => ({ ...h, [ws]: pilha.slice(0, -1) }));
    update((d) => {
      d.schedules[ws].grid = last.grid;
      d.unavailability = last.aus;
    });
  };

  return (
    <>
      <Topo />
      <main className="pagina">
        <div className="acoes">
          <div className="semana">
            <button className="btn iconbtn" onClick={() => setWs(addDays(ws, -7))} aria-label="Semana anterior">
              ‹
            </button>
            <b>{periodo(ws).replace(/ de \d{4}$/, '')}</b>
            <button className="btn iconbtn" onClick={() => setWs(addDays(ws, 7))} aria-label="Próxima semana">
              ›
            </button>
            {ws !== weekStartOf(today()) && (
              <button className="btn sm" onClick={() => setWs(weekStartOf(today()))}>
                Esta semana
              </button>
            )}
          </div>
          <div className="dir">
            <button className="btn" onClick={desfazer} disabled={!(hist[ws] ?? []).length}>
              ↶ Desfazer
            </button>
            <button className="btn" onClick={() => gerar('nova')}>
              ⟳ Montar outra
            </button>
            <EscolhaFuncao roles={grupos.map((g) => g.r)} value={funcao} onChange={setFuncao} />
            <button className="btn prim" onClick={() => window.print()}>
              🖨 Imprimir
            </button>
          </div>
        </div>

        {corrigiveis.length > 0 && (
          <div className="confere ruim">
            <span className="ic">!</span>
            <div>
              <b>
                {corrigiveis.length} problema{corrigiveis.length > 1 ? 's' : ''} na escala
              </b>
              <ul>
                {[...new Set(corrigiveis.map((v) => v.message))].slice(0, 6).map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
            <button className="btn escuro" onClick={() => gerar('corrigir')}>
              Corrigir sozinho
            </button>
          </div>
        )}
        {alertas.length > 0 && (
          <div className="confere aviso">
            <span className="ic">i</span>
            <div>
              <b>{alertas.length === 1 ? 'Uma observação' : `${alertas.length} observações`}</b>
              <ul>
                {[...new Set(alertas.map((v) => v.message))].slice(0, 5).map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {!corrigiveis.length && (
          <div className="confere ok">
            <span className="ic">✓</span>
            <div>
              <b>Escala pronta, pode imprimir</b>
              <p>
                Todo mundo com {law.daysOff} folgas na semana, sem folga seguida, e ninguém passa de {law.maxWeek}h. Clique em qualquer dia para mudar.
              </p>
              {cobertura.length > 0 && (
                <details>
                  <summary>Onde fica com menos gente que o mínimo</summary>
                  <p>Com a equipe que você tem não dá para cobrir todo o mínimo. O sistema dividiu a falta entre os dias, para nenhum dia ficar muito vazio.</p>
                  <ul>
                    {cobertura.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </div>
        )}

        <div className="folha-wrap">
          {retrato && <style>{'@page { size: A4 portrait; margin: 8mm; }'}</style>}
          {folhas.map((fg) => {
            const n = fg.reduce((k, g) => k + g.emps.length, 0);
            const alturaLinha = Math.max(20, Math.min(54, Math.floor(((retrato ? 1000 : 640) - 200 - fg.length * 24) / Math.max(1, n))));
            const titulo = funcao === 'todas' ? '' : fg[0].r.name;
            const usadosAqui = usados.filter((t) => fg.some((g) => g.emps.some((e) => grid[e.id]?.some((c) => c.t === t.id))));
            return (
              <article key={fg.map((g) => g.r.id).join()} className={retrato ? 'folha retrato' : 'folha'} style={{ ['--rh' as string]: `${alturaLinha}px` }}>
                <div className="f-topo">
                  <img src={`${base}/marca/logo-fundo-claro.svg`} alt={data.company.name} width={179} height={52} />
                  <div className="f-titulo">
                    <h1>Escala da semana{titulo && <em className="f-funcao"> · {titulo}</em>}</h1>
                    <span>
                      {periodo(ws)}
                      {data.employees.some((e) => e.padrao?.b) && <> · Semana {(input.semana ?? 'a').toUpperCase()}</>}
                    </span>
                  </div>
                  <div className="f-info">
                    <span className="f-tag">
                      Escala {law.regime} · {law.daysOff} folgas por semana
                    </span>
                    <br />
                    <b>Funcionamento:</b> {funcionamento(data)}
                    <br />
                    Até {law.maxWeek}h por semana · {law.interjornadaH}h de descanso entre um dia e outro
                  </div>
                </div>

                <table className="grade">
                  <thead>
                    <tr>
                      <th className="nomecol">Nome</th>
                      {dates.map((dt, d) => {
                        const h = holidayOn(data, dt);
                        return (
                          <th key={dt}>
                            {DAYS_TITLE[d]}
                            <small>{dayMonth(dt)}</small>
                            {h && <span className="fer">{h.name}</span>}
                          </th>
                        );
                      })}
                      <th className="horascol">Horas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fg.map(({ r, emps: lista }) => [
                      <tr key={r.id} className="grupo">
                        <td colSpan={9}>{r.name}</td>
                      </tr>,
                      ...lista.map((e) => {
                        const h = hoursOf(data, grid, e.id);
                        return (
                          <tr key={e.id}>
                            <td className="nome">{e.name}</td>
                            {grid[e.id].map((c, d) => {
                              if (closed.has(d))
                                return (
                                  <td key={d}>
                                    <span className="c fechado">FECHADO</span>
                                  </td>
                                );
                              const t = c.t ? tpl.get(c.t) : undefined;
                              const au = !t ? ausencia(e.id, d) : undefined;
                              const cls = t ? t.color : au && au.kind !== 'folga' ? 'ausente' : 'folga';
                              return (
                                <td key={d}>
                                  <button
                                    className={`c ${cls}${c.lock ? ' mao' : ''}${errCell.has(`${e.id}:${d}`) ? ' erro' : ''}`}
                                    onClick={() => setEdit({ emp: e.id, day: d })}
                                    aria-label={`${e.name}, ${DAYS_TITLE[d]}: ${t ? horario(t) : 'folga'}`}
                                  >
                                    {t ? curto(t) : au ? AUSENCIA[au.kind] : 'FOLGA'}
                                  </button>
                                </td>
                              );
                            })}
                            <td className={`horas${h > law.maxWeek ? ' passou' : ''}`}>{fmtHours(h)}</td>
                          </tr>
                        );
                      }),
                    ])}
                  </tbody>
                </table>

                <div className="f-pe">
                  <div className="legenda">
                    {usadosAqui.map((t) => (
                      <span key={t.id}>
                        <i style={{ background: `var(--t-${t.color})` }} />
                        {horario(t)} ({fmtHours(workHours(t))}
                        {t.breakMin ? `, ${t.breakMin >= 60 ? hm(t.breakMin) : `${t.breakMin} min`} de intervalo` : ''})
                      </span>
                    ))}
                    <span>
                      <i style={{ background: 'repeating-linear-gradient(135deg,#f4f1ec 0 3px,#e2dcd2 3px 6px)' }} />
                      Folga
                    </span>
                    {manual && (
                      <span className="noprint">
                        <i style={{ background: 'var(--laranja)', width: 8, height: 8, borderRadius: 9 }} />
                        mudado à mão
                      </span>
                    )}
                    <p>Trocas de folga só com o responsável. Confira seu horário toda segunda-feira.</p>
                  </div>
                  <div className="assina">
                    <div>Responsável</div>
                    <div>Data</div>
                  </div>
                </div>
                <div className="f-rodape">
                  <span>
                    {data.company.name} · Escala da semana de {periodo(ws)}
                  </span>
                  <span>
                    Impressa em {dayMonth(today())}/{today().slice(0, 4)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      {edit && (
        <EditarDia
          data={data}
          cell={grid[edit.emp][edit.day]}
          emp={edit.emp}
          day={edit.day}
          date={dates[edit.day]}
          aus={ausencia(edit.emp, edit.day)}
          onClose={() => setEdit(null)}
          onSet={(cell, kind) => {
            mudar((d, g) => {
              d.unavailability = d.unavailability.filter((u) => !(u.employeeId === edit.emp && u.date === dates[edit.day]));
              if (kind) d.unavailability.push({ id: `u${Date.now().toString(36)}`, employeeId: edit.emp, date: dates[edit.day], kind });
              g[edit.emp][edit.day] = cell;
            });
            setEdit(null);
          }}
        />
      )}
    </>
  );
}

function EditarDia({
  data,
  cell,
  emp,
  day,
  date,
  aus,
  onClose,
  onSet,
}: {
  data: CompanyData;
  cell: Cell;
  emp: string;
  day: number;
  date: string;
  aus?: Unavailability;
  onClose: () => void;
  onSet: (c: Cell, ausencia?: Unavailability['kind']) => void;
}) {
  const e = data.employees.find((x) => x.id === emp)!;
  const role = cell.r ?? e.roles[0];
  const opts = tplOptions(data, day);
  return (
    <Janela onClose={onClose}>
      <h2>{e.name}</h2>
      <p className="sub">
        {DAYS_TITLE[day]}, {dayMonth(date)} · {DAYS_SHORT[day] === 'DOM' ? 'domingo' : 'dia de semana'}
      </p>
      <div className="opcoes">
        {opts.map((t) => (
          <button
            key={t.id}
            className={cell.t === t.id ? 'on' : ''}
            style={{ background: `var(--t-${t.color})` }}
            onClick={() => onSet({ t: t.id, r: role, lock: true, o: 'manual' })}
          >
            {horario(t)} <small>{fmtHours(workHours(t))} de trabalho</small>
          </button>
        ))}
        <button className={!cell.t && !aus ? 'on' : ''} style={{ background: '#efeae2' }} onClick={() => onSet({ t: null, lock: true, o: 'manual' })}>
          Folga <small>não trabalha</small>
        </button>
        <div className="linha">
          <button className={aus?.kind === 'ferias' ? 'on' : ''} style={{ background: '#fde3e3' }} onClick={() => onSet({ t: null, lock: true, o: 'manual' }, 'ferias')}>
            Férias
          </button>
          <button className={aus?.kind === 'atestado' ? 'on' : ''} style={{ background: '#fde3e3' }} onClick={() => onSet({ t: null, lock: true, o: 'manual' }, 'atestado')}>
            Atestado
          </button>
        </div>
        {cell.lock && (
          <button style={{ background: 'transparent', border: '1.5px dashed var(--line)', justifyContent: 'center' }} onClick={() => onSet({ ...cell, lock: false, o: 'auto' })}>
            Deixar o sistema decidir este dia
          </button>
        )}
      </div>
    </Janela>
  );
}
