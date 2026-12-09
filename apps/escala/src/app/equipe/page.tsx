'use client';
import { useState } from 'react';
import { Topo } from '@/components/ui';
import { uid } from '@/lib/model';
import { semanaAB } from '@/lib/input';
import { weekStartOf, today } from '@/lib/dates';
import { DAYS_SHORT, DAYS_TITLE, hm } from '@/lib/scheduler/time';
import type { Employee, Marca } from '@/lib/scheduler/types';
import { useApp } from '@/lib/store';

const vazio = (): Marca[] => ['', '', '', '', '', '', ''];
type Tpl = { id: string; start: number; end: number };

function Semana({ value, onChange, tpls }: { value: Marca[]; onChange: (v: Marca[]) => void; tpls: Tpl[] }) {
  // clique: sistema decide → folga → trabalha → trabalha em cada turno → sistema decide
  const ciclo: Marca[] = ['', 'F', 'T', ...tpls.map((t) => t.id)];
  return (
    <div className="dias combinado" role="group">
      {DAYS_SHORT.map((d, i) => {
        const m = value[i] ?? '';
        const t = tpls.find((x) => x.id === m);
        return (
          <button
            key={d}
            type="button"
            className={m === 'F' ? 'folga' : m ? 'trab' : ''}
            title={m === 'F' ? 'Folga fixa' : m === 'T' ? 'Trabalha (não folga)' : t ? `Trabalha das ${hm(t.start)} às ${hm(t.end)}` : 'O sistema decide'}
            onClick={() => onChange(value.map((x, k) => (k === i ? ciclo[(ciclo.indexOf(x ?? '') + 1) % ciclo.length] : (x ?? ''))))}
          >
            <b>{d.slice(0, 3)}</b>
            <small>{m === 'F' ? 'folga' : m === 'T' ? 'trab.' : t ? hm(t.start) : '·'}</small>
          </button>
        );
      })}
    </div>
  );
}

function Combinado({ e, onChange, tpls }: { e: Employee; onChange: (p: Employee['padrao']) => void; tpls: Tpl[] }) {
  const p = e.padrao;
  const a = p?.a ?? vazio();
  const reveza = !!p?.b;
  const limpa = (x: Employee['padrao']) => (x && (x.a.some(Boolean) || x.b?.some(Boolean) || x.b) ? x : undefined);
  return (
    <div className="combinado-box">
      <span className="rotulo">Folgas combinadas</span>
      <div className="combinado-linhas">
        <div>
          {reveza && <span className="sem">Semana A</span>}
          <Semana tpls={tpls} value={a} onChange={(v) => onChange(limpa({ a: v, b: p?.b }))} />
        </div>
        {reveza && (
          <div>
            <span className="sem">Semana B</span>
            <Semana tpls={tpls} value={p!.b!} onChange={(v) => onChange({ a, b: v })} />
          </div>
        )}
      </div>
      <label className="check">
        <input type="checkbox" checked={reveza} onChange={(ev) => onChange(limpa(ev.target.checked ? { a, b: [...a] } : { a }))} />
        Muda semana sim, semana não
      </label>
    </div>
  );
}

export default function Equipe() {
  const { data, update, toast } = useApp();
  const [nome, setNome] = useState('');
  const [funcao, setFuncao] = useState(data.roles[0]?.id ?? '');
  const ativos = data.employees.filter((e) => e.kind !== 'intermitente');

  const muda = (id: string, fn: (e: Employee) => void) =>
    update((d) => {
      const e = d.employees.find((x) => x.id === id);
      if (e) fn(e);
    });

  const adicionar = (ev: React.FormEvent) => {
    ev.preventDefault();
    const n = nome.trim();
    if (!n) return;
    update((d) => {
      d.employees.push({
        id: uid('p'),
        name: n,
        roles: [funcao],
        kind: 'clt',
        contractHours: 44,
        minor: false,
        unavailableWeekdays: [],
        preferOffWeekdays: [],
        sundayStreak: 0,
        active: true,
      });
    });
    setNome('');
    toast(`${n} entrou na equipe. Clique em "Montar outra" na escala para incluir.`);
  };

  return (
    <>
      <Topo />
      <main className="pagina">
        <div className="titulo-pag">
          <div>
            <h1>Equipe</h1>
            <p>Quem trabalha aqui, em que função e turno, e as folgas combinadas. Quem tem o mesmo turno na mesma função reveza as folgas entre si. Clique no dia para trocar: <b>folga</b> fixa, <b>trab.</b> (não folga nesse dia), um horário (trabalha nesse turno só nesse dia) ou deixar o sistema decidir. Esta semana é a <b>Semana {semanaAB(weekStartOf(today())).toUpperCase()}</b>.</p>
          </div>
        </div>

        <section className="cartao">
          <h2>{ativos.filter((e) => e.active).length} pessoas na escala</h2>
          <p>Desmarque “Na escala” para tirar alguém sem apagar (ex.: afastado por muito tempo).</p>
          <div className="lista">
            {ativos.map((e) => (
              <div key={e.id} className="item pessoa" style={{ opacity: e.active ? 1 : 0.55 }}>
                <label className="campo">
                  Nome
                  <input className="inp" value={e.name} onChange={(ev) => muda(e.id, (x) => void (x.name = ev.target.value))} />
                </label>
                <label className="campo">
                  Função
                  <select className="inp" value={e.roles[0]} onChange={(ev) => muda(e.id, (x) => void (x.roles = [ev.target.value]))}>
                    {data.roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  Turno
                  <select className="inp" value={e.turno ?? ''} onChange={(ev) => muda(e.id, (x) => void (ev.target.value ? (x.turno = ev.target.value) : delete x.turno))}>
                    <option value="">Qualquer turno</option>
                    {data.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {hm(t.start)} às {hm(t.end)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  Prefere folgar
                  <select
                    className="inp"
                    value={e.preferOffWeekdays[0] ?? ''}
                    onChange={(ev) => muda(e.id, (x) => void (x.preferOffWeekdays = ev.target.value === '' ? [] : [Number(ev.target.value)]))}
                  >
                    <option value="">Tanto faz</option>
                    {DAYS_TITLE.map((d, i) => (
                      <option key={d} value={i}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <Combinado e={e} tpls={data.templates} onChange={(p) => muda(e.id, (x) => void (p ? (x.padrao = p) : delete x.padrao))} />
                <div className="row" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <label className="check">
                    <input type="checkbox" checked={e.active} onChange={(ev) => muda(e.id, (x) => void (x.active = ev.target.checked))} />
                    Na escala
                  </label>
                  <button
                    className="btn sm perigo"
                    onClick={() => {
                      if (!window.confirm(`Apagar ${e.name} da equipe?`)) return;
                      update((d) => {
                        d.employees = d.employees.filter((x) => x.id !== e.id);
                        for (const s of Object.values(d.schedules)) delete s.grid[e.id];
                      });
                      toast(`${e.name} saiu da equipe.`);
                    }}
                  >
                    Apagar
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form className="item pessoa" onSubmit={adicionar} style={{ background: 'transparent', border: '1.5px dashed var(--line)' }}>
            <label className="campo">
              Nova pessoa
              <input className="inp" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome" />
            </label>
            <label className="campo">
              Função
              <select className="inp" value={funcao} onChange={(e) => setFuncao(e.target.value)}>
                {data.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <span />
            <span />
            <button className="btn prim" type="submit" disabled={!nome.trim()}>
              + Adicionar
            </button>
          </form>
        </section>
      </main>
    </>
  );
}
