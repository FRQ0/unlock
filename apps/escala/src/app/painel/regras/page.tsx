'use client';
import { useState, type ReactNode } from 'react';
import { Toggle } from '@/components/ui';
import { COLORS } from '@/lib/derive';
import { REGIME_DAYS_OFF } from '@/lib/law';
import type { CompanyData } from '@/lib/model';
import { uid } from '@/lib/model';
import { DAYS_SHORT, DAYS_TITLE, hhmm, parseHHMM, shortLabel, workHours, fmtHours } from '@/lib/scheduler/time';
import type { LawProfile, Regime } from '@/lib/scheduler/types';
import { useApp } from '@/lib/store';

function Section({ n, title, sub, children, action }: { n: string; title: string; sub?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <div className="row between" style={{ marginBottom: 14 }}>
        <div>
          <span className="mono acc">// REGRA {n}</span>
          <h3 style={{ fontSize: 19, marginTop: 6 }}>{title}</h3>
          {sub && <div className="muted" style={{ fontSize: 14 }}>{sub}</div>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function DaysPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="row" style={{ gap: 4 }}>
      {DAYS_SHORT.map((d, i) => {
        const on = value.includes(i);
        return (
          <button key={d} type="button" className="chip" style={{ height: 28, padding: '0 8px', fontSize: 11, ...(on ? { borderColor: 'var(--laranja)', color: 'var(--laranja)' } : { opacity: 0.55 }) }} onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())}>
            {d}
          </button>
        );
      })}
    </div>
  );
}

const T = ({ v, on }: { v: number; on: (m: number) => void }) => <input type="time" className="input num" style={{ width: 110 }} value={hhmm(v)} onChange={(e) => e.target.value && on(parseHHMM(e.target.value))} />;

export default function RegrasPage() {
  const { data, update } = useApp();
  const u = (fn: (d: CompanyData) => void) => update(fn);
  const [lawId, setLawId] = useState(data.activeLawId);
  const law = data.laws.find((l) => l.id === lawId) ?? data.laws[0];
  const setLaw = (patch: Partial<LawProfile>) =>
    update((d) => {
      const l = d.laws.find((x) => x.id === law.id);
      if (l) Object.assign(l, patch);
    });

  return (
    <>
      <div className="pagehead">
        <div>
          <span className="mono acc">// REGRAS DO NEGÓCIO</span>
          <h1 className="wide">As regras mandam</h1>
        </div>
        <span className="muted" style={{ maxWidth: 380, fontSize: 14 }}>
          Mudou alguma coisa aqui? Volte na Escala e toque em “Gerar outra opção” ou “Corrigir”: ela se refaz sozinha.
        </span>
      </div>

      <Section n="1/5" title="Horário de funcionamento">
        <div className="stack" style={{ gap: 8 }}>
          {data.opening.map((o) => (
            <div key={o.day} className="row">
              <b style={{ width: 90 }}>{DAYS_TITLE[o.day]}</b>
              <Toggle on={!o.closed} onChange={(v) => u((d) => void (d.opening[o.day].closed = !v))} label={`Aberto ${DAYS_TITLE[o.day]}`} />
              {o.closed ? (
                <span className="muted">Fechado</span>
              ) : (
                <>
                  <T v={o.open} on={(m) => u((d) => void (d.opening[o.day].open = m))} />
                  <span className="muted">às</span>
                  <T v={o.close} on={(m) => u((d) => void (d.opening[o.day].close = m))} />
                </>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section
        n="1/5"
        title="Turnos"
        sub="Os horários que a equipe pode pegar. O intervalo é descontado das horas."
        action={
          <button className="btn sm" onClick={() => u((d) => void d.templates.push({ id: uid('t'), start: 8 * 60, end: 16 * 60, breakMin: 60, color: COLORS[d.templates.length % COLORS.length], days: [0, 1, 2, 3, 4, 5, 6] }))}>
            + Turno
          </button>
        }
      >
        <div className="stack" style={{ gap: 10 }}>
          {data.templates.map((t, i) => (
            <div key={t.id} className="row" style={{ padding: 10, borderRadius: 14, background: 'var(--bg-2)', border: '1px solid var(--line)' }}>
              <span className={`cell ${t.color}`} style={{ width: 80, minWidth: 80, height: 36 }}>
                {shortLabel(t)}
              </span>
              <T v={t.start} on={(m) => u((d) => void (d.templates[i].start = m))} />
              <T v={t.end} on={(m) => u((d) => void (d.templates[i].end = m))} />
              <label className="row" style={{ gap: 6 }}>
                <span className="mono muted">PAUSA</span>
                <input className="input num" type="number" min={0} max={180} step={15} style={{ width: 80 }} value={t.breakMin} onChange={(e) => u((d) => void (d.templates[i].breakMin = Number(e.target.value)))} />
              </label>
              <span className="pill">{fmtHours(workHours(t))}</span>
              <DaysPicker value={t.days} onChange={(v) => u((d) => void (d.templates[i].days = v))} />
              <select className="input" style={{ width: 100 }} value={t.color} onChange={(e) => u((d) => void (d.templates[i].color = e.target.value))} aria-label="Cor">
                {COLORS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button className="iconbtn" aria-label="Remover turno" onClick={() => u((d) => void (d.templates = d.templates.filter((x) => x.id !== t.id)))}>
                ✕
              </button>
            </div>
          ))}
        </div>
      </Section>

      <Section
        n="2/5"
        title="Cobertura mínima"
        sub="Quantas pessoas precisam estar em cada função, em cada faixa de horário."
        action={
          <div className="row">
            <button
              className="btn sm"
              onClick={() => {
                const name = prompt('Nome da função (ex.: Caixa, Cozinha, Entrega)');
                if (name) u((d) => void d.roles.push({ id: uid('f'), name }));
              }}
            >
              + Função
            </button>
            <button className="btn sm" onClick={() => u((d) => void d.coverage.push({ id: uid('c'), role: d.roles[0].id, days: [0, 1, 2, 3, 4, 5, 6], start: d.opening[0].open, end: d.opening[0].close, min: 1 }))}>
              + Faixa
            </button>
          </div>
        }
      >
        <div className="row" style={{ marginBottom: 12, gap: 8 }}>
          <span className="mono muted">FUNÇÕES:</span>
          {data.roles.map((r) => (
            <span key={r.id} className="chip static">
              {r.name}
              {data.roles.length > 1 && (
                <button
                  style={{ border: 0, background: 'none', cursor: 'pointer', color: 'var(--muted)' }}
                  aria-label={`Remover ${r.name}`}
                  onClick={() =>
                    confirm(`Remover a função ${r.name}?`) &&
                    u((d) => {
                      d.roles = d.roles.filter((x) => x.id !== r.id);
                      d.coverage = d.coverage.filter((c) => c.role !== r.id);
                      for (const e of d.employees) e.roles = e.roles.filter((x) => x !== r.id);
                    })
                  }
                >
                  ✕
                </button>
              )}
            </span>
          ))}
        </div>
        <div className="stack" style={{ gap: 10 }}>
          {data.coverage.map((c, i) => (
            <div key={c.id} className="row" style={{ padding: 10, borderRadius: 14, background: 'var(--bg-2)', border: '1px solid var(--line)' }}>
              <select className="input" style={{ width: 130 }} value={c.role} onChange={(e) => u((d) => void (d.coverage[i].role = e.target.value))}>
                {data.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <T v={c.start} on={(m) => u((d) => void (d.coverage[i].start = m))} />
              <T v={c.end} on={(m) => u((d) => void (d.coverage[i].end = m))} />
              <label className="row" style={{ gap: 6 }}>
                <span className="mono muted">MÍN.</span>
                <input className="input num" type="number" min={0} max={30} style={{ width: 70 }} value={c.min} onChange={(e) => u((d) => void (d.coverage[i].min = Number(e.target.value)))} />
              </label>
              <label className="row" style={{ gap: 6 }}>
                <span className="mono muted">IDEAL</span>
                <input className="input num" type="number" min={0} max={30} style={{ width: 70 }} value={c.ideal ?? c.min} onChange={(e) => u((d) => void (d.coverage[i].ideal = Number(e.target.value)))} />
              </label>
              <DaysPicker value={c.days} onChange={(v) => u((d) => void (d.coverage[i].days = v))} />
              <button className="iconbtn" aria-label="Remover faixa" onClick={() => u((d) => void (d.coverage = d.coverage.filter((x) => x.id !== c.id)))}>
                ✕
              </button>
            </div>
          ))}
        </div>
      </Section>

      <Section n="3/5" title="Escala e lei" sub="Todos os números são editáveis. Quando a lei mudar, é aqui que você troca.">
        <div className="issue alerta" style={{ marginBottom: 14 }}>
          <span className="ic">!</span>
          <div>Confira os valores com seu contador. O sistema aplica exatamente os números desta tela, e a lei de jornada está mudando em etapas.</div>
        </div>
        <div className="row" style={{ marginBottom: 16 }}>
          <div className="seg">
            {data.laws.map((l) => (
              <button key={l.id} className={lawId === l.id ? 'on' : ''} onClick={() => setLawId(l.id)}>
                {l.maxWeek}h · {l.regime}
                {data.activeLawId === l.id ? ' ●' : ''}
              </button>
            ))}
          </div>
          <button
            className="btn sm"
            onClick={() =>
              update((d) => {
                const id = uid('law');
                d.laws.push({ ...law, id, name: `${law.name} (cópia)`, validFrom: undefined });
                setLawId(id);
              })
            }
          >
            Duplicar
          </button>
        </div>
        <div className="grid-cards">
          <label className="field">
            <span className="mono muted">NOME DO PERFIL</span>
            <input className="input" value={law.name} onChange={(e) => setLaw({ name: e.target.value })} />
          </label>
          <label className="field">
            <span className="mono muted">REGIME</span>
            <select className="input" value={law.regime} onChange={(e) => setLaw({ regime: e.target.value as Regime, daysOff: REGIME_DAYS_OFF[e.target.value] ?? law.daysOff })}>
              <option value="6x1">6x1 (1 folga)</option>
              <option value="5x2">5x2 (2 folgas)</option>
              <option value="4x3">4x3 (3 folgas)</option>
              <option value="personalizado">Personalizado</option>
            </select>
          </label>
          <Num label="FOLGAS POR SEMANA" v={law.daysOff} on={(v) => setLaw({ daysOff: v })} min={1} max={4} />
          <Num label="MÁX. HORAS POR SEMANA" v={law.maxWeek} on={(v) => setLaw({ maxWeek: v })} min={10} max={48} />
          <Num label="HORAS NORMAIS POR DIA" v={law.maxDay} on={(v) => setLaw({ maxDay: v })} min={4} max={12} />
          <Num label="HORA EXTRA MÁX. POR DIA" v={law.maxExtraDay} on={(v) => setLaw({ maxExtraDay: v })} min={0} max={4} />
          <Num label="DESCANSO ENTRE TURNOS (H)" v={law.interjornadaH} on={(v) => setLaw({ interjornadaH: v })} min={8} max={24} />
          <Num label="FOLGA EM 1 DOMINGO A CADA N SEMANAS" v={law.sundayEveryN} on={(v) => setLaw({ sundayEveryN: v })} min={1} max={8} />
          <Num label="INTERVALO P/ TURNO > 6H (MIN)" v={law.breakOver6} on={(v) => setLaw({ breakOver6: v })} min={0} max={120} />
          <Num label="INTERVALO P/ TURNO DE 4H A 6H (MIN)" v={law.break4to6} on={(v) => setLaw({ break4to6: v })} min={0} max={60} />
          <Num label="MENOR: MÁX. HORAS POR DIA" v={law.minorMaxDay} on={(v) => setLaw({ minorMaxDay: v })} min={4} max={8} />
          <label className="field">
            <span className="mono muted">FOLGAS SEGUIDAS DE PREFERÊNCIA</span>
            <Toggle on={law.consecutiveOffPreferred} onChange={(v) => setLaw({ consecutiveOffPreferred: v })} />
          </label>
        </div>
        <hr className="hr" />
        <div className="row between">
          <div className="row">
            {data.activeLawId === law.id ? (
              <span className="badge ok">Perfil em uso</span>
            ) : (
              <button className="btn sm primary" onClick={() => update((d) => void (d.activeLawId = law.id), { action: 'Trocou o perfil legal', detail: law.name })}>
                Usar este perfil agora
              </button>
            )}
          </div>
          <label className="row">
            <span className="muted" style={{ fontSize: 14 }}>
              Programar para valer a partir de
            </span>
            <input className="input" type="date" style={{ width: 170 }} value={law.validFrom ?? ''} onChange={(e) => setLaw({ validFrom: e.target.value || undefined })} />
          </label>
        </div>
      </Section>

      <Section
        n="4/5"
        title="Calor e movimento"
        sub="Usa a previsão do tempo da cidade para sugerir reforço."
        action={
          <button className="btn sm" onClick={() => u((d) => void d.weatherRules.push({ id: uid('w'), minTemp: 32, role: d.roles[0].id, templateId: d.templates[d.templates.length - 1]?.id ?? '', add: 1, active: true }))}>
            + Regra de clima
          </button>
        }
      >
        {data.weatherRules.length === 0 && <div className="muted">Nenhuma regra de clima. Ótimo para sorveteria, açaí, bar e lanchonete.</div>}
        <div className="stack" style={{ gap: 10 }}>
          {data.weatherRules.map((w, i) => (
            <div key={w.id} className="row" style={{ padding: 10, borderRadius: 14, background: 'var(--bg-2)', border: '1px solid var(--line)' }}>
              <Toggle on={w.active} onChange={(v) => u((d) => void (d.weatherRules[i].active = v))} />
              <span>Se fizer</span>
              <input className="input num" type="number" style={{ width: 70 }} value={w.minTemp} onChange={(e) => u((d) => void (d.weatherRules[i].minTemp = Number(e.target.value)))} />
              <span>°C ou mais, sugerir +</span>
              <input className="input num" type="number" min={1} max={5} style={{ width: 60 }} value={w.add} onChange={(e) => u((d) => void (d.weatherRules[i].add = Number(e.target.value)))} />
              <span>no</span>
              <select className="input" style={{ width: 120 }} value={w.role} onChange={(e) => u((d) => void (d.weatherRules[i].role = e.target.value))}>
                {data.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <span>no turno</span>
              <select className="input" style={{ width: 110 }} value={w.templateId} onChange={(e) => u((d) => void (d.weatherRules[i].templateId = e.target.value))}>
                {data.templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {shortLabel(t)}
                  </option>
                ))}
              </select>
              <button className="iconbtn" aria-label="Remover" onClick={() => u((d) => void (d.weatherRules = d.weatherRules.filter((x) => x.id !== w.id)))}>
                ✕
              </button>
            </div>
          ))}
        </div>
      </Section>

      <Section
        n="5/5"
        title="Regras da casa"
        sub="Combinados da equipe que o sistema também respeita."
        action={
          <button
            className="btn sm"
            onClick={() => {
              const staff = data.employees.filter((e) => e.kind !== 'dono');
              if (staff.length < 2) return;
              u((d) => void d.custom.push({ id: uid('r'), kind: 'naoFolgarJuntos', a: staff[0].id, b: staff[1].id, hard: false, active: true }));
            }}
          >
            + Não folgar juntos
          </button>
        }
      >
        {data.custom.length === 0 && <div className="muted">Ex.: “os dois que sabem fechar o caixa não folgam no mesmo dia”.</div>}
        <div className="stack" style={{ gap: 10 }}>
          {data.custom.map((r, i) => (
            <div key={r.id} className="row" style={{ padding: 10, borderRadius: 14, background: 'var(--bg-2)', border: '1px solid var(--line)' }}>
              <Toggle on={r.active} onChange={(v) => u((d) => void (d.custom[i].active = v))} />
              {(['a', 'b'] as const).map((k, j) => (
                <span key={k} className="row" style={{ gap: 8 }}>
                  {j === 1 && <span>e</span>}
                  <select className="input" style={{ width: 140 }} value={r[k]} onChange={(e) => u((d) => void (d.custom[i][k] = e.target.value))}>
                    {data.employees
                      .filter((e) => e.kind !== 'dono')
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                  </select>
                </span>
              ))}
              <span>não folgam no mesmo dia</span>
              <div className="seg">
                <button className={!r.hard ? 'on' : ''} onClick={() => u((d) => void (d.custom[i].hard = false))}>
                  Preferência
                </button>
                <button className={r.hard ? 'on' : ''} onClick={() => u((d) => void (d.custom[i].hard = true))}>
                  Obrigatório
                </button>
              </div>
              <button className="iconbtn" aria-label="Remover" onClick={() => u((d) => void (d.custom = d.custom.filter((x) => x.id !== r.id)))}>
                ✕
              </button>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

function Num({ label, v, on, min, max }: { label: string; v: number; on: (v: number) => void; min: number; max: number }) {
  return (
    <label className="field">
      <span className="mono muted">{label}</span>
      <input className="input num" type="number" min={min} max={max} value={v} onChange={(e) => e.target.value !== '' && on(Number(e.target.value))} />
    </label>
  );
}
