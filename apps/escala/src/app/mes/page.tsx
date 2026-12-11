'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { EscolhaFuncao, Topo, folhasPorFuncao } from '@/components/ui';
import { addDays, dayMonth, parse, today, weekStartOf } from '@/lib/dates';
import { holidayOn, tplMap } from '@/lib/derive';
import { buildInput, makeSchedule, semanaAB } from '@/lib/input';
import { normalize } from '@/lib/scheduler';
import { fmtHours, hm, workHours } from '@/lib/scheduler/time';
import type { Cell } from '@/lib/scheduler/types';
import { useApp } from '@/lib/store';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']; // getUTCDay: 0 = domingo
const AUS: Record<string, string> = { ferias: 'FÉR', atestado: 'AT', indisponivel: 'FT' };

/** 'AAAA-MM' do mês de uma data */
const mesDe = (iso: string) => iso.slice(0, 7);
function mover(mes: string, n: number) {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1, 12));
  return d.toISOString().slice(0, 7);
}

export default function Mes() {
  const { data, update } = useApp();
  const [mes, setMes] = useState(() => mesDe(today()));
  const [funcao, setFuncao] = useState('todas');

  // dias do mês e as semanas (segunda a domingo) que tocam nele
  const dias = useMemo(() => {
    const out: string[] = [];
    for (let d = `${mes}-01`; mesDe(d) === mes; d = addDays(d, 1)) out.push(d);
    return out;
  }, [mes]);
  const semanas = useMemo(() => {
    const out: string[] = [];
    for (let ws = weekStartOf(dias[0]); ws <= dias[dias.length - 1]; ws = addDays(ws, 7)) out.push(ws);
    return out;
  }, [dias]);

  // semana deste mês que ainda não tem escala (da semana atual para frente): monta uma de cada vez, na ordem,
  // porque cada semana depende da anterior (domingos trabalhados)
  const hoje = weekStartOf(today());
  const faltando = semanas.filter((ws) => !data.schedules[ws] && ws >= hoje);
  const proxima = faltando[0];
  useEffect(() => {
    if (!proxima) return;
    const t = setTimeout(() => update((d) => void (d.schedules[proxima] ??= makeSchedule(d, proxima, 1))), 60);
    return () => clearTimeout(t);
  }, [proxima, update]);

  // célula de cada pessoa em cada dia do mês
  const celulas = useMemo(() => {
    const m = new Map<string, Cell | null>(); // `${empId}|${data}` → célula (null = sem escala)
    for (const ws of semanas) {
      const s = data.schedules[ws];
      if (!s) continue;
      const g = normalize(buildInput(data, ws), s.grid);
      for (const [emp, row] of Object.entries(g)) row.forEach((c, i) => m.set(`${emp}|${addDays(ws, i)}`, c));
    }
    return m;
  }, [data, semanas]);

  const tpl = tplMap(data);
  const emps = data.employees.filter((e) => e.active && e.kind !== 'intermitente');
  const grupos = data.roles.map((r) => ({ r, emps: emps.filter((e) => e.roles[0] === r.id) })).filter((g) => g.emps.length);
  const semFuncao = emps.filter((e) => !data.roles.some((r) => r.id === e.roles[0]));
  if (semFuncao.length) grupos.push({ r: { id: '-', name: 'Equipe' }, emps: semFuncao });
  const folhas = folhasPorFuncao(grupos, funcao);
  const [y, mm] = mes.split('-').map(Number);
  const titulo = `${MESES[mm - 1]} de ${y}`;
  const usados = data.templates.filter((t) => [...celulas.values()].some((c) => c?.t === t.id));
  const temAB = data.employees.some((e) => e.padrao?.b);
  const ausencia = (emp: string, dt: string) => data.unavailability.find((u) => u.employeeId === emp && u.date === dt && u.kind !== 'folga');

  return (
    <>
      <Topo />
      <main className="pagina">
        <div className="acoes">
          <div className="semana">
            <button className="btn iconbtn" onClick={() => setMes(mover(mes, -1))} aria-label="Mês anterior">
              ‹
            </button>
            <b>{titulo}</b>
            <button className="btn iconbtn" onClick={() => setMes(mover(mes, 1))} aria-label="Próximo mês">
              ›
            </button>
            {mes !== mesDe(today()) && (
              <button className="btn sm" onClick={() => setMes(mesDe(today()))}>
                Este mês
              </button>
            )}
          </div>
          <div className="dir">
            <EscolhaFuncao roles={grupos.map((g) => g.r)} value={funcao} onChange={setFuncao} />
            <button className="btn prim" onClick={() => window.print()} disabled={!!proxima}>
              🖨 Imprimir
            </button>
          </div>
        </div>

        {proxima ? (
          <div className="confere aviso">
            <span className="ic">i</span>
            <div>
              <b>Montando a escala do mês…</b>
              <p>
                Semana de {dayMonth(proxima)} ({faltando.length} {faltando.length === 1 ? 'falta' : 'faltam'}). Espere um pouquinho.
              </p>
            </div>
          </div>
        ) : (
          <div className="confere ok">
            <span className="ic">✓</span>
            <div>
              <b>O mês inteiro numa folha</b>
              <p>
                Cada quadradinho mostra a hora que a pessoa entra. Para mudar um dia, abra a <Link href="/">Escala da semana</Link>.
              </p>
            </div>
          </div>
        )}

        <div className="folha-wrap">
          {folhas.map((fg) => {
            const n = fg.reduce((k, g) => k + g.emps.length, 0);
            const alturaLinha = Math.max(11, Math.min(34, Math.floor((500 - fg.length * 15) / Math.max(1, n))));
            const funcaoNome = funcao === 'todas' ? '' : fg[0].r.name;
            return (
              <article key={fg.map((g) => g.r.id).join()} className="folha mensal" style={{ ['--rh' as string]: `${alturaLinha}px` }}>
                <div className="f-topo">
                  <img src={`${base}/marca/logo-fundo-claro.svg`} alt={data.company.name} width={179} height={52} />
                  <div className="f-titulo">
                    <h1>Escala do mês{funcaoNome && <em className="f-funcao"> · {funcaoNome}</em>}</h1>
                    <span>{titulo}</span>
                  </div>
                </div>

                <table className="grade mes">
                  <thead>
                    <tr>
                      <th className="nomecol">Nome</th>
                      {dias.map((dt) => {
                        const wd = parse(dt).getUTCDay();
                        const h = holidayOn(data, dt);
                        return (
                          <th key={dt} className={`${wd === 0 ? 'dom' : ''}${h ? ' feriado' : ''}`} title={h?.name}>
                            {Number(dt.slice(8))}
                            <small>{LETRA[wd]}</small>
                          </th>
                        );
                      })}
                      <th className="totcol">Folgas</th>
                      <th className="totcol">Horas</th>
                    </tr>
                    {temAB && (
                      <tr className="ab">
                        <th />
                        {dias.map((dt) => (
                          <th key={dt} className={parse(dt).getUTCDay() === 0 ? 'dom' : ''}>
                            {parse(dt).getUTCDay() === 0 ? semanaAB(weekStartOf(dt)).toUpperCase() : ''}
                          </th>
                        ))}
                        <th />
                        <th />
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {fg.map(({ r, emps: lista }) => [
                      <tr key={r.id} className="grupo">
                        <td colSpan={dias.length + 3}>{r.name}</td>
                      </tr>,
                      ...lista.map((e) => {
                        let folgas = 0;
                        let horas = 0;
                        return (
                          <tr key={e.id}>
                            <td className="nome">{e.name}</td>
                            {dias.map((dt) => {
                              const wd = parse(dt).getUTCDay();
                              const c = celulas.get(`${e.id}|${dt}`);
                              const dom = wd === 0 ? ' dom' : '';
                              if (c === undefined)
                                return (
                                  <td key={dt} className={`m vazio${dom}`}>
                                    ·
                                  </td>
                                );
                              const t = c?.t ? tpl.get(c.t) : undefined;
                              if (t) {
                                horas += workHours(t);
                                return (
                                  <td key={dt} className={`m${dom}`}>
                                    <span className={`mc ${t.color}`}>{hm(t.start)}</span>
                                  </td>
                                );
                              }
                              const au = ausencia(e.id, dt);
                              if (!au) folgas++;
                              return (
                                <td key={dt} className={`m${dom}`}>
                                  <span className={`mc ${au ? 'ausente' : 'folga'}`}>{au ? AUS[au.kind] : 'F'}</span>
                                </td>
                              );
                            })}
                            <td className="tot">{folgas}</td>
                            <td className="tot">{fmtHours(horas)}</td>
                          </tr>
                        );
                      }),
                    ])}
                  </tbody>
                </table>

                <div className="f-pe">
                  <div className="legenda">
                    {usados.map((t) => (
                      <span key={t.id}>
                        <i style={{ background: `var(--t-${t.color})` }} />
                        <b>{hm(t.start)}</b> = {hm(t.start)} às {hm(t.end)}
                      </span>
                    ))}
                    <span>
                      <i style={{ background: 'repeating-linear-gradient(135deg,#f4f1ec 0 3px,#e2dcd2 3px 6px)' }} />
                      <b>F</b> = folga
                    </span>
                    <span>
                      <b>FÉR</b> férias · <b>AT</b> atestado
                    </span>
                    {temAB && <span>A / B = semana do domingo</span>}
                  </div>
                  <div className="assina">
                    <div>Responsável</div>
                    <div>Data</div>
                  </div>
                </div>
                <div className="f-rodape">
                  <span>
                    {data.company.name} · Escala de {titulo.toLowerCase()}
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
    </>
  );
}
