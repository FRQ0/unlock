'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Brand, Mark, Tile3D, contactLink } from '@/components/ui';
import { today, weekStartOf } from '@/lib/dates';
import { tplMap } from '@/lib/derive';
import { DAYS_SHORT, shortLabel } from '@/lib/scheduler/time';
import { useApp } from '@/lib/store';

const RULES = [
  ['01', 'Horário', 'Abre das 12h às 22h? Diga uma vez. Os turnos saem prontos.'],
  ['02', 'Balcão', 'Mínimo de 2 no balcão. Se faltar gente em qualquer meia hora, o sistema acusa e corrige.'],
  ['03', 'Escala', '6x1 ou 5x2, 44h, 42h ou 40h. As folgas se reorganizam sozinhas.'],
  ['04', 'Calor', 'Puxa a previsão do tempo. Sábado de 34 °C? Sugere chamar um extra.'],
  ['05', 'Celular', 'Cada um vê a escala no celular e pede troca de folga. Você aprova num toque.'],
];

const FAQ = [
  ['A lei da escala 6x1 vai mudar mesmo. E agora?', 'A jornada está mudando em etapas. No Queiroz Escala cada número da lei (folgas, horas por semana, descanso) é editável. Quando a regra mudar, você troca o número e a escala se refaz sozinha. Confira sempre os valores com seu contador.'],
  ['Preciso instalar alguma coisa?', 'Não. Funciona no navegador do computador e do celular. A equipe pode adicionar o app à tela de início, como um aplicativo.'],
  ['E se eu quiser mexer na escala na mão?', 'Pode arrastar, trocar e travar qualquer turno. O sistema confere as regras na hora e avisa se algo ficou fora.'],
  ['Serve para o meu tipo de negócio?', 'Serve para quem tem equipe em turnos: padaria, sorveteria, açaí, pizzaria, lanchonete, mercado, farmácia, salão, academia.'],
  ['Como começa?', 'A gente configura as regras da sua loja com você e entrega a escala da regra nova pronta. Chama a gente.'],
];

export default function Landing() {
  const { state } = useApp();
  const demo = state.companies['sorveteria-beto'] ?? state.companies[state.currentId];
  const ws = weekStartOf(today());
  const s = demo.schedules[ws] ?? Object.values(demo.schedules)[0];
  const tpl = tplMap(demo);
  const people = demo.employees.filter((e) => e.kind === 'clt').slice(0, 5);
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPhase((p) => (p + 1) % 6), 1700);
    return () => clearInterval(t);
  }, []);
  const filled = phase >= 2;

  return (
    <>
      <nav className="l-nav">
        <div className="l-nav-in">
        <Brand />
        <div className="l-links">
          <a href="#regras">Como funciona</a>
          <a href="#pra-quem">Pra quem é</a>
          <a href="#duvidas">Dúvidas</a>
        </div>
        <div className="row">
          <Link href="/m/" className="btn sm ghost">
            App da equipe
          </Link>
          <Link href="/painel/" className="btn sm primary">
            Ver demonstração
          </Link>
        </div>
        </div>
      </nav>

      <header className="gridbg-soft">
        <div className="l-hero" style={{ position: 'relative' }}>
          <div>
            <span className="pill-tag">
              <i /> Queiroz Escala · Frutal-MG <b>Novo</b>
            </span>
            <h1 className="wide">
              A 6x1 acabou. Sua escala se monta <span className="serif acc">sozinha</span>.
            </h1>
            <p>Coloque as regras do seu negócio e a escala da semana sai pronta, sem furo e dentro da lei. Quando a lei mudar de novo, você troca um número.</p>
            <div className="row" style={{ marginTop: 28 }}>
              <Link href="/painel/" className="btn primary lg">
                Ver funcionando
              </Link>
              <Link href="/comecar/" className="btn lg">
                Montar a da minha loja
              </Link>
            </div>
          </div>
          <div className="hero-demo">
          <Tile3D className="hero-tile" />
          <div className="card aim glow" style={{ padding: 18 }}>
            <div className="row between" style={{ marginBottom: 12 }}>
              <div className="row">
                <Mark size={18} />
                <b>Escala · {demo.company.name}</b>
              </div>
              {phase < 2 ? <span className="badge busy">Montando…</span> : <span className="badge ok">✓ Tudo certo</span>}
            </div>
            <div className="row" style={{ gap: 6, marginBottom: 12 }}>
              {['🕐 12h às 22h', '👥 Mín. 2 no balcão', '📅 5x2 · até 42h', '☀ Calor: +1', '📱 No celular'].map((c, i) => (
                <span key={c} className="chip static" style={{ height: 26, fontSize: 11, opacity: phase > i ? 1 : 0.3, borderColor: phase === i + 1 ? 'var(--laranja)' : undefined, transition: 'all .3s' }}>
                  {c}
                </span>
              ))}
            </div>
            <div className="demo-grid">
              <span />
              {DAYS_SHORT.map((d) => (
                <span key={d} className="h">
                  {d}
                </span>
              ))}
              {people.map((e, i) => [
                <span key={e.id} className="n">
                  {e.name}
                </span>,
                ...Array.from({ length: 7 }, (_, d) => {
                  const c = s?.grid[e.id]?.[d];
                  const t = c?.t ? tpl.get(c.t) : undefined;
                  return (
                    <span
                      key={`${e.id}${d}`}
                      className={`cell ${filled ? (t ? t.color : 'off') : 'off'}`}
                      style={{ transition: `background .35s ${(i * 7 + d) * 22}ms, color .35s`, color: filled ? undefined : 'transparent' }}
                    >
                      {t ? shortLabel(t) : 'FOLGA'}
                    </span>
                  );
                }),
              ])}
            </div>
          </div>
          </div>
        </div>
        <div className="marquee" aria-hidden>
          <div>
            {[0, 1].map((k) =>
              ['Padaria', 'Sorveteria', 'Açaí', 'Pizzaria', 'Lanchonete', 'Mercado', 'Farmácia', 'Salão', 'Academia', 'Restaurante'].map((s, i) => (
                <span key={`${k}${s}`} className={i % 2 ? 'out' : ''}>
                  {s}
                  <i />
                </span>
              )),
            )}
          </div>
        </div>
      </header>

      <section className="l-sec" id="regras">
        <span className="mono acc">// 5 REGRAS. PRONTO.</span>
        <h2 className="wide">
          Você diz as regras.
          <br />O sistema faz <span className="serif acc">o resto</span>.
        </h2>
        <div className="l-rules">
          {RULES.map(([n, t, p], i) => (
            <div key={n} className="l-rule" style={{ borderColor: phase === i + 1 ? 'var(--laranja)' : undefined, transition: 'border-color .3s' }}>
              <span className="mono n">// REGRA {n}</span>
              <h3>{t}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="l-sec">
        <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {[
            ['ANTES', 'Domingo, 22:47', 'Escala no papel, grupo do WhatsApp com “quem cobre sábado?” e ninguém responde.'],
            ['DEPOIS', 'Em 2 minutos', 'Escala pronta, conferida e publicada. Troca de folga chega já conferida pra você aprovar.'],
            ['NA PRÓXIMA MUDANÇA', 'Troca um número', 'A lei mudou de novo? Máx. por semana de 42 para 40. A escala se refaz sozinha.'],
          ].map(([k, t, p]) => (
            <div key={k} className="card aim">
              <span className="mono muted">// {k}</span>
              <h3 className="wide" style={{ fontSize: 28, margin: '14px 0 10px' }}>
                {t}
              </h3>
              <p className="muted" style={{ margin: 0 }}>
                {p}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="l-sec" id="pra-quem">
        <span className="mono acc">// PRA QUEM É</span>
        <h2 className="wide">Feito pro comércio de Frutal</h2>
        <div className="row" style={{ gap: 10 }}>
          {['Padaria', 'Sorveteria', 'Açaí', 'Pizzaria', 'Lanchonete', 'Restaurante', 'Mercado', 'Farmácia', 'Posto', 'Salão e barbearia', 'Academia', 'Clínica'].map((s) => (
            <span key={s} className="chip static" style={{ height: 40, fontSize: 15, padding: '0 18px' }}>
              {s}
            </span>
          ))}
        </div>
      </section>

      <section className="l-sec faq" id="duvidas">
        <span className="mono acc">// PERGUNTAS</span>
        <h2 className="wide">Dúvidas</h2>
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <section className="l-sec">
        <div className="cta-band">
          <Tile3D className="cta-tile" glyph="simbolo-creme-laranja" />
          <div>
            <h2 className="wide" style={{ margin: '0 0 12px' }}>
              Sua escala pronta <span className="serif">pra regra nova</span>.
            </h2>
            <p style={{ margin: 0, fontSize: 17 }}>Sistema sob medida, com as regras do seu negócio. A gente configura com você.</p>
          </div>
          <a href={contactLink()} className="btn lg cta-btn">
            Falar com a gente →
          </a>
        </div>
      </section>

      <footer className="l-foot">
        <div className="row" style={{ gap: 16 }}>
          <Brand />
          <span>Sistemas, sites e gestão pro comércio de Frutal e região.</span>
        </div>
        <span>© {new Date().getFullYear()} Queiroz Gestão · Frutal-MG</span>
      </footer>
    </>
  );
}
