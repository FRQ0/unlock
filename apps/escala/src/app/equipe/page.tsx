'use client';
import { useState } from 'react';
import { Topo } from '@/components/ui';
import { uid } from '@/lib/model';
import { DAYS_TITLE } from '@/lib/scheduler/time';
import type { Employee } from '@/lib/scheduler/types';
import { useApp } from '@/lib/store';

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
            <p>Quem trabalha aqui, em que função e se tem algum dia preferido de folga. A escala usa essas informações para se montar.</p>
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
            <button className="btn prim" type="submit" disabled={!nome.trim()}>
              + Adicionar
            </button>
          </form>
        </section>
      </main>
    </>
  );
}
