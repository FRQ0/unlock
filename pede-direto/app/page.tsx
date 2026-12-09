import Link from 'next/link';
import { Ic } from '@/lib/icones';
import { brl } from '@/lib/formato';
import { IMPLANTACAO, PLANOS } from '@/lib/planos';
import Calculadora from './Calculadora';
import './landing.css';

const ZAP = 'https://wa.me/5534997772264?text=' + encodeURIComponent('Oi! Quero parar de pagar taxa do iFood com o Pede Direto.');

export default function Landing() {
  const faixaA = 'SEM TAXA POR PEDIDO · O CLIENTE É SEU · PIX NA HORA · CARTÃO FIDELIDADE · ';
  const faixaB = 'MAIS CAIXA · MAIS CLIENTE · MAIS LUCRO · AVALIAÇÃO NO GOOGLE · ';
  return (
    <>
      <header className="lnav">
        <div className="lw">
          <img src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" style={{ height: 32 }} />
          <nav><a href="#conta">A conta</a><a href="#como">Como funciona</a><a href="#diferenciais">Diferenciais</a><a href="#planos">Planos</a><a href="#duvidas">Dúvidas</a></nav>
          <Link href="/entrar" className="btn btn-con btn-pq">Entrar</Link>
        </div>
      </header>

      <section className="hero pontos">
        <div className="lw">
          <div className="entra">
            <span className="lnum">Pede Direto · Queiroz Gestão</span>
            <h1>Pare de dar <span className="grifo">27%</span> de cada pedido pro aplicativo.</h1>
            <p className="lead" style={{ marginTop: 20 }}>O iFood te apresenta o cliente. O Pede Direto faz ele voltar a pedir direto com você, sem taxa por pedido, com Pix na sua conta e o nome dele na sua lista.</p>
            <div className="linha" style={{ flexWrap: 'wrap', marginTop: 32 }}>
              <a href="#conta" className="btn btn-pri">Calcular minha economia <Ic n="seta" /></a>
              <a href={ZAP} target="_blank" rel="noopener" className="btn btn-zap"><Ic n="zap" />Chamar no WhatsApp</a>
            </div>
            <div className="linha" style={{ flexWrap: 'wrap', gap: 10, marginTop: 28 }}>
              {['Sem taxa por pedido', 'Pronto em até 7 dias', 'Não precisa sair do iFood'].map((t) => <span key={t} className="tag t-ne" style={{ padding: '8px 14px' }}>{t}</span>)}
            </div>
            <Link href="/pizzaria-do-beto" className="btn btn-txt" style={{ marginTop: 18 }}>Ver uma loja de exemplo funcionando <Ic n="seta" /></Link>
          </div>
          <div className="hero-cel brilho">
            <div className="cel">
              <div className="tela">
                <div className="entre"><b style={{ fontSize: 18 }}>Hoje</b><span className="tag t-ok">Aberta</span></div>
                <div className="kpi forte" style={{ padding: 14 }}><span className="rot">Deixou de pagar ao iFood</span><strong style={{ fontSize: 26 }}>R$ 2.430</strong><span className="peq">este mês · 214 pedidos diretos</span></div>
                {[['Rafael M.', 'Calabresa + borda', 'Novo', 't-la'], ['Ana L.', 'Margherita G', 'Preparo', 't-in'], ['João P.', '2× Portuguesa', 'Saiu', 't-ok']].map(([n, i, s, t]) => (
                  <div key={n} className="kpi linha" style={{ padding: 12, gap: 10 }}><div style={{ flex: 1, fontSize: 13 }}><b>{n}</b><div className="peq" style={{ fontSize: 12 }}>{i}</div></div><span className={`tag ${t}`}>{s}</span></div>
                ))}
                <div className="kpi" style={{ padding: 12 }}><span className="rot">Meta de pedidos diretos</span><div className="barra" style={{ marginTop: 8 }}><i style={{ width: '62%' }} /></div><span className="peq" style={{ fontSize: 12 }}>31% de 50%</span></div>
              </div>
            </div>
            <div className="chip" style={{ left: -30, top: 70 }}><span className="ico"><Ic n="sobe" /></span><span><b>+R$ 1.240 hoje</b>sem taxa nenhuma</span></div>
            <div className="chip" style={{ right: -20, top: 300, animationDelay: '1.5s' }}><span className="ico"><Ic n="pedido" /></span><span><b>Novo pedido</b>veio da sacola do iFood</span></div>
            <div className="chip" style={{ left: -10, bottom: 50, animationDelay: '3s' }}><span className="ico"><Ic n="estrela" /></span><span><b>5 estrelas</b>no Google</span></div>
          </div>
        </div>
      </section>

      <div className="faixas" aria-hidden="true">
        <div className="faixa a"><span>{faixaA.repeat(8)}</span></div>
        <div className="faixa b"><span>{faixaB.repeat(8)}</span></div>
      </div>

      <section className="lsec" id="conta">
        <div className="lw">
          <span className="lnum">01 · A conta</span>
          <h2 className="h1" style={{ maxWidth: '18ch' }}>Quanto do seu lucro está <span className="grifo">indo embora</span> todo mês?</h2>
          <p className="lead" style={{ marginTop: 14 }}>Mexa nos números. O Pede Direto custa uma mensalidade fixa: quanto mais você vende direto, mais sobra.</p>
          <Calculadora plano={PLANOS.pro.preco} />
        </div>
      </section>

      <section className="lsec claro" id="como">
        <div className="lw">
          <span className="lnum">02 · Como funciona o desmame</span>
          <h2 className="h1" style={{ maxWidth: '20ch' }}>O iFood vira vitrine. O cliente vira <span className="grifo">seu</span>.</h2>
          <div className="grade g4" style={{ marginTop: 44 }}>
            {[['imprimir', 'Panfleto na sacola', 'Todo pedido do iFood leva um panfleto com QR e cupom: "na próxima, peça direto".'], ['qr', 'Cliente escaneia', 'Cai no seu cardápio, com sua marca e o cupom já aplicado.'], ['pedido', 'Pede direto', 'Paga no Pix direto na sua conta. Nome e telefone ficam com você.'], ['presente', 'Volta toda semana', 'Cartão fidelidade, lembrete do pedido de sempre e promoções.']].map(([ic, t, d], i) => (
              <div key={t} className="card passo"><div className="bola"><Ic n={ic} /></div><span className="rot" style={{ color: 'var(--laranja-fundo)' }}>Passo {i + 1}</span><h3>{t}</h3><p className="peq">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="lsec" id="diferenciais">
        <div className="lw">
          <span className="lnum">03 · Por que não é só um cardápio</span>
          <h2 className="h1" style={{ maxWidth: '18ch' }}>Tirar do iFood é o começo. Fazer <span className="grifo">voltar</span> é o lucro.</h2>
          <div className="grade g3" style={{ marginTop: 44 }}>
            {[
              ['dinheiro', 'O sistema mostra que se pagou', 'Topo do painel: "você deixou de pagar R$ X ao iFood este mês". Sem achismo.'],
              ['presente', 'Cartão fidelidade digital', 'Selos ou cashback, só no pedido direto. Sem app, sem cartão de papel.'],
              ['pedido', 'Pedido de sempre em 1 toque', '"Calabresa de novo, Rafael?" O cliente reconhecido refaz o último pedido com um botão.'],
              ['google', 'Avaliação no Google pós-pedido', 'Depois da entrega, o cliente dá nota e vai direto pro seu perfil do Google.'],
              ['megafone', 'Canal de promoções no WhatsApp', 'Promoções prontas com cupom e link. Um toque e posta no seu canal ou grupo.'],
              ['pessoa', 'Clientes sumindo', 'Quem pedia toda semana e parou aparece numa lista, com a mensagem pronta para chamar de volta.'],
            ].map(([ic, t, d]) => <div key={t} className="dif"><div className="bola"><Ic n={ic} /></div><h3>{t}</h3><p className="peq" style={{ marginTop: 8 }}>{d}</p></div>)}
          </div>
        </div>
      </section>

      <section className="lsec claro">
        <div className="lw">
          <span className="lnum">04 · Lado a lado</span>
          <h2 className="h1">iFood <span className="grifo">×</span> Pede Direto</h2>
          <div className="rolar">
            <table className="comp">
              <thead><tr><th></th><th>Aplicativo</th><th>Pede Direto</th></tr></thead>
              <tbody>
                {[['Taxa por pedido', '12% a 27%', 'Zero. Mensalidade fixa'], ['Dono do cliente', 'O aplicativo', 'Você: nome, telefone, histórico'], ['Quando recebe', 'Repasse semanal ou mensal', 'Na hora, Pix direto na sua conta'], ['Promoções', 'Você paga para aparecer', 'Você manda para quem já comprou'], ['Fidelidade', 'Do aplicativo', 'Da sua loja'], ['Sua marca', 'Mais uma no meio de centenas', 'Cardápio com sua cor e seu logo']].map(([a, b, c]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td><td>{c}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="lsec" id="planos">
        <div className="lw">
          <span className="lnum">05 · Planos</span>
          <h2 className="h1">Troque taxa por pedido por um valor <span className="grifo">fixo</span>.</h2>
          <p className="lead" style={{ marginTop: 14 }}>Implantação de {brl(IMPLANTACAO)} (cardápio cadastrado, 500 panfletos e treinamento), grátis no plano anual. 14 dias de teste.</p>
          <div className="grade g3" style={{ marginTop: 40, alignItems: 'stretch' }}>
            {Object.entries(PLANOS).map(([k, p]) => (
              <div key={k} className={`plano ${k === 'pro' ? 'dest' : ''}`}>
                <div className="entre"><h3>{p.nome}</h3>{k === 'pro' && <span className="tag t-la">Mais escolhido</span>}</div>
                <div className="preco num">{brl(p.preco).replace(',00', '')}<span className="peq" style={{ fontSize: 15, letterSpacing: 0 }}> /mês</span></div>
                <ul>{p.itens.map((i) => <li key={i}><Ic n="ok" />{i}</li>)}</ul>
                <Link href="/cadastro" className={`btn ${k === 'pro' ? 'btn-pri' : 'btn-con'} btn-bloco`}>Testar 14 dias grátis</Link>
              </div>
            ))}
          </div>
          <div className="aviso a-ok" style={{ marginTop: 24 }}><Ic n="escudo" /><div><b>Garantia do desmame:</b> se em 90 dias a economia mostrada no painel não pagar a mensalidade, o mês seguinte é por nossa conta.</div></div>
        </div>
      </section>

      <section className="lsec" id="duvidas">
        <div className="lw" style={{ maxWidth: 820 }}>
          <span className="lnum">06 · Dúvidas</span>
          <h2 className="h1">Perguntas que <span className="grifo">todo dono</span> faz</h2>
          <div className="faq" style={{ marginTop: 30 }}>
            {[
              ['Preciso sair do iFood?', 'Não. O iFood continua trazendo cliente novo. O Pede Direto faz quem já comprou pedir direto na próxima vez.'],
              ['Preciso entender de tecnologia?', 'Não. A Queiroz cadastra seu cardápio, configura tudo e te ensina. O painel funciona no celular.'],
              ['Como recebo o dinheiro?', 'Pix direto na sua conta (sem intermediário e sem taxa), dinheiro ou cartão na entrega com a sua maquininha.'],
              ['O cliente precisa baixar aplicativo?', 'Não. Ele abre um link, pede em menos de 1 minuto e não cria senha. Na segunda vez o sistema já reconhece.'],
              ['E o WhatsApp?', 'Continua o seu número. Os botões abrem o WhatsApp com a mensagem pronta, sem custo de API.'],
              ['Quanto tempo para ficar pronto?', 'Em até 7 dias com cardápio, fotos e panfletos. Se você mesmo cadastrar, fica no ar no mesmo dia.'],
            ].map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </div>
      </section>

      <section style={{ padding: '80px 0' }}>
        <div className="lw">
          <div className="cta">
            <h2>Bora fazer o cliente pedir <span className="serif" style={{ color: 'var(--grafite)' }}>direto</span> com você?</h2>
            <div className="linha" style={{ flexWrap: 'wrap' }}>
              <Link href="/cadastro" className="btn" style={{ background: 'var(--grafite)', color: 'var(--creme)' }}>Testar grátis</Link>
              <a href={ZAP} target="_blank" rel="noopener" className="btn" style={{ background: 'var(--creme)', color: 'var(--grafite)' }}><Ic n="zap" />(34) 99777-2264</a>
            </div>
          </div>
        </div>
      </section>

      <footer style={{ padding: '40px 0 60px', textAlign: 'center', color: 'var(--g400)', fontSize: 14 }}>
        <img src="/marca/icone-laranja.svg" alt="" style={{ width: 52, margin: '0 auto 14px', borderRadius: '27%' }} />
        Queiroz Gestão · Seu negócio em boas mãos.
      </footer>
    </>
  );
}
