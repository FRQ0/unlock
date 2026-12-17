'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { estaAberta, proximaAbertura } from '@/lib/horario';
import { Ic } from '@/lib/icones';
import { brl, linkWhats } from '@/lib/formato';
import type { Bairro, Categoria, Fidelidade, Grupo, ItemCarrinho, Loja, Premio, Produto } from '@/lib/tipos';
import { criarPedido, meuPerfil, previa, trocarPremio, type DadosPedido } from './acoes';
import { pontosLigado, proximoPremio, pts } from '@/lib/pontos';

type LojaPublica = {
  slug: string; nome: string; cor: string; logo_url: string | null; capa_url: string | null; whatsapp: string | null; instagram: string | null;
  endereco: string | null; cidade: string | null; pedido_minimo: number; tempo_entrega: string | null;
  horarios: Loja['horarios']; modo_abertura: Loja['modo_abertura']; cancelada: boolean;
  aceita_entrega: boolean; aceita_retirada: boolean; pagamentos: { pix: boolean; dinheiro: boolean; cartao: boolean }; fidelidade: Fidelidade; premios: Premio[];
};
type Perfil = Awaited<ReturnType<typeof meuPerfil>>;
type Linha = ItemCarrinho & { chave: string };

/** Escolha padrão para adicionar com 1 toque (primeira opção dos grupos obrigatórios de escolha única). */
function escolhaPadrao(p: Produto): ItemCarrinho['escolhas'] | null {
  const esc: ItemCarrinho['escolhas'] = [];
  for (const g of p.grupos || []) {
    if ((g.min || 0) === 0) continue;
    if (g.min > 1 || !g.opcoes.length) return null; // precisa de várias escolhas: não dá em 1 toque
    esc.push({ g: g.nome, o: [g.opcoes[0].nome] });
  }
  return esc;
}

/** "Combina com": o que o dono escolheu para esses itens; sem escolha, itens baratos de outras categorias (bebida, sobremesa). */
function sugestoesDe(base: Produto[], todos: Produto[], excluir: Set<string>, max = 3): Produto[] {
  const disponivel = (p: Produto | undefined): p is Produto => !!p && !p.esgotado && !excluir.has(p.id) && escolhaPadrao(p) !== null;
  const mapa = new Map(todos.map((p) => [p.id, p]));
  const escolhidos = Array.from(new Set(base.flatMap((p) => p.sugestoes || []))).map((id) => mapa.get(id)).filter(disponivel);
  if (escolhidos.length) return escolhidos.slice(0, max);
  const cats = new Set(base.map((p) => p.categoria_id));
  const media = base.reduce((s, p) => s + Number(p.preco), 0) / Math.max(1, base.length);
  return todos.filter((p) => disponivel(p) && !cats.has(p.categoria_id) && Number(p.preco) <= Math.max(20, media * 0.6))
    .sort((a, b) => Number(a.preco) - Number(b.preco)).slice(0, max);
}

const precoComEscolhas = (p: Produto, esc: ItemCarrinho['escolhas']) =>
  Number(p.preco) + (p.grupos || []).reduce((s, g) => s + (esc.find((e) => e.g === g.nome)?.o || []).reduce((t, n) => t + (Number(g.opcoes.find((o) => o.nome === n)?.preco) || 0), 0), 0);

export default function Vitrine(props: { loja: LojaPublica; aberta: boolean; proxima: string; categorias: Categoria[]; produtos: Produto[]; bairros: Bairro[] }) {
  const { loja, produtos, bairros } = props;
  const router = useRouter();
  // A página vem pronta do cache; aberto/fechado é conferido de novo aqui no celular, minuto a minuto.
  const [aberta, setAberta] = useState(props.aberta);
  const [proxima, setProxima] = useState(props.proxima);
  useEffect(() => {
    const ver = () => { setAberta(!loja.cancelada && estaAberta(loja)); setProxima(proximaAbertura(loja)); };
    ver();
    const t = setInterval(ver, 60000);
    return () => clearInterval(t);
  }, [loja]);
  const kCar = `pd_car_${loja.slug}`, kCli = `pd_cli_${loja.slug}`, kOri = `pd_ori_${loja.slug}`;

  const [carrinho, setCarrinho] = useState<Linha[]>([]);
  const [perfil, setPerfil] = useState<Perfil>(null);
  const [aberto, setAberto] = useState<Produto | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [cupomUrl, setCupomUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const mapa = useMemo(() => new Map(produtos.map((p) => [p.id, p])), [produtos]);

  // carrega carrinho, origem e cliente reconhecido
  useEffect(() => {
    try { setCarrinho(JSON.parse(localStorage.getItem(kCar) || '[]')); } catch {}
    const busca = new URLSearchParams(location.search);
    const ori = busca.get('origem');
    if (ori && !localStorage.getItem(kOri)) localStorage.setItem(kOri, ori);
    const cup = busca.get('cupom');
    if (cup) setCupomUrl(cup.toUpperCase());
    const tk = localStorage.getItem(kCli);
    if (tk) meuPerfil(loja.slug, tk).then(setPerfil).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { localStorage.setItem(kCar, JSON.stringify(carrinho)); }, [carrinho, kCar]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2200); return () => clearTimeout(t); }, [toast]);

  const linhasValidas = carrinho.filter((l) => mapa.has(l.produto_id));
  const qtdTotal = linhasValidas.reduce((s, l) => s + l.qtd, 0);
  const subtotal = linhasValidas.reduce((s, l) => s + precoComEscolhas(mapa.get(l.produto_id)!, l.escolhas) * l.qtd, 0);

  function adicionar(item: ItemCarrinho) {
    const chave = item.produto_id + JSON.stringify(item.escolhas) + (item.obs || '') + (item.sug ? '·s' : '');
    setCarrinho((c) => {
      const i = c.findIndex((l) => l.chave === chave);
      if (i >= 0) { const n = [...c]; n[i] = { ...n[i], qtd: Math.min(50, n[i].qtd + item.qtd) }; return n; }
      return [...c, { ...item, chave }];
    });
    setToast(item.sug ? `${mapa.get(item.produto_id)?.nome || 'Item'} adicionado` : 'Adicionado ao carrinho');
  }

  function trocou(r: { codigo: string; nome: string; valor: number; validade: string; saldo: number }) {
    setPerfil((p) => p ? { ...p, selos: r.saldo, premios: [{ codigo: r.codigo, valor: r.valor, validade: r.validade, nome: r.nome }, ...p.premios] } : p);
    setCupomUrl(r.codigo);
    setToast(`Prêmio trocado: ${r.nome}`);
  }

  function pedirDeNovo() {
    if (!perfil?.ultimo) return;
    let n = 0;
    for (const it of perfil.ultimo.itens) {
      const p = mapa.get(it.produto_id);
      if (!p || p.esgotado) continue;
      adicionar({ produto_id: it.produto_id, qtd: it.qtd, escolhas: it.escolhas || [], obs: it.obs });
      n++;
    }
    if (n) setCheckout(true); else setToast('Os itens do último pedido não estão disponíveis hoje');
  }

  const destaques = produtos.filter((p) => p.destaque && !p.esgotado).slice(0, 5);
  const cats = props.categorias.filter((c) => produtos.some((p) => p.categoria_id === c.id));
  const semCat = produtos.filter((p) => !p.categoria_id || !cats.some((c) => c.id === p.categoria_id));

  return (
    <>
      <header className="vt-capa" style={loja.capa_url ? { backgroundImage: `linear-gradient(180deg,rgba(14,17,22,.15),#0E1116 92%),url(${loja.capa_url})` } : undefined}>
        <div className="vt-w">
          <div className="vt-id">
            {loja.logo_url ? <img src={loja.logo_url} alt="" className="vt-logo" /> : <div className="vt-logo vt-logo-letra">{loja.nome[0]}</div>}
            <div style={{ minWidth: 0 }}>
              <h1 className="vt-nome">{loja.nome}</h1>
              <div className="vt-meta">
                <span className={`tag ${aberta ? 't-ok' : 't-er'}`}>{aberta ? 'Aberto agora' : proxima}</span>
                {loja.tempo_entrega && <span className="peq linha" style={{ gap: 5 }}><Ic n="relogio" className="ic ic-p" />{loja.tempo_entrega}</span>}
                {loja.pedido_minimo > 0 && <span className="peq">Mínimo {brl(loja.pedido_minimo)}</span>}
              </div>
            </div>
          </div>
          <div className="vt-acoes">
            {loja.whatsapp && <a className="btn btn-con btn-pq" href={linkWhats(loja.whatsapp, `Oi! Vim pelo cardápio da ${loja.nome}`)} target="_blank" rel="noopener"><Ic n="zap" />WhatsApp</a>}
            {loja.instagram && <a className="btn btn-con btn-pq" href={`https://instagram.com/${loja.instagram.replace('@', '')}`} target="_blank" rel="noopener">Instagram</a>}
          </div>
        </div>
      </header>

      <main className="vt-w vt-main">
        {!aberta && <div className="aviso a-av" style={{ marginBottom: 16 }}><Ic n="relogio" /><div><b>Estamos fechados agora.</b> {proxima}. Dá para olhar o cardápio à vontade.</div></div>}
        {cupomUrl && <div className="aviso a-ok" style={{ marginBottom: 16 }}><Ic n="ticket" /><div><b>Cupom {cupomUrl} guardado.</b> Ele entra sozinho no seu pedido.</div></div>}

        {perfil && (
          <section className="vt-ola entra">
            <div className="entre" style={{ alignItems: 'flex-start' }}>
              <div>
                <span className="rot">Que bom te ver de novo</span>
                <h2 className="h3" style={{ marginTop: 2 }}>Oi, {perfil.nome.split(' ')[0]}!</h2>
              </div>
              {perfil.ultimo && <button className="btn btn-acento btn-pq" onClick={pedirDeNovo} disabled={!aberta}><Ic n="pedido" />Pedir de novo</button>}
            </div>
            {pontosLigado(loja.fidelidade) && <Pontos slug={loja.slug} premios={loja.premios} saldo={perfil.selos} onTroca={trocou} />}
            {perfil.premios.map((p) => (
              <div key={p.codigo} className="aviso a-ok" style={{ marginTop: 10 }}><Ic n="presente" /><div><b>Seu prêmio: {p.nome}</b> · cupom <b>{p.codigo}</b>{Number(p.valor) > 0 ? ` (vale ${brl(Number(p.valor))})` : ''}. Coloque o item no carrinho e use o cupom.
                {cupomUrl !== p.codigo && <button className="btn btn-txt btn-pq" style={{ padding: 0, marginLeft: 6 }} onClick={() => { setCupomUrl(p.codigo); setToast('Cupom guardado para o seu pedido'); }}>Usar no próximo pedido</button>}</div></div>
            ))}
            {perfil.ultimo && perfil.ultimo.status !== 'entregue' && (
              <a className="btn-txt btn" href={`/${loja.slug}/pedido/${perfil.ultimo.token}`}>Acompanhar pedido #{perfil.ultimo.numero} <Ic n="seta" /></a>
            )}
          </section>
        )}

        {!perfil && pontosLigado(loja.fidelidade) && loja.premios.length > 0 && (
          <div className="vt-fid-chamada"><Ic n="presente" /><span>Pedindo direto, <b>cada R$ 1 vira 1 ponto</b>. Troque por prêmios como {loja.premios.slice(0, 3).map((p) => p.nome).join(', ')}, a partir de <b>{pts(loja.premios[0].pontos)}</b>.</span></div>
        )}

        {destaques.length > 0 && (
          <section className="vt-dest">
            <span className="rot">Os mais pedidos</span>
            <div className="vt-dest-lista">
              {destaques.map((p) => (
                <button key={p.id} className="vt-dest-card" onClick={() => setAberto(p)}>
                  <Midia p={p} />
                  <div className="vt-dest-info"><b>{p.nome}</b><span>{brl(Number(p.preco))}{(p.grupos || []).some((g) => g.opcoes.some((o) => Number(o.preco) > 0)) ? '+' : ''}</span></div>
                </button>
              ))}
            </div>
          </section>
        )}

        {cats.length > 1 && (
          <nav className="vt-cats" aria-label="Categorias">
            {cats.map((c) => <a key={c.id} href={`#c-${c.id}`}>{c.nome}</a>)}
          </nav>
        )}

        {cats.map((c) => (
          <section key={c.id} id={`c-${c.id}`} className="vt-cat">
            <h2 className="h3">{c.nome}</h2>
            {produtos.filter((p) => p.categoria_id === c.id).map((p) => <LinhaProduto key={p.id} p={p} onAbrir={() => setAberto(p)} />)}
          </section>
        ))}
        {semCat.length > 0 && (
          <section className="vt-cat">
            {cats.length > 0 && <h2 className="h3">Outros</h2>}
            {semCat.map((p) => <LinhaProduto key={p.id} p={p} onAbrir={() => setAberto(p)} />)}
          </section>
        )}
        {produtos.length === 0 && <div className="vazio"><b>Cardápio sendo montado</b>Volte daqui a pouquinho.</div>}

        <footer className="vt-rodape">
          {loja.endereco && <p className="linha" style={{ justifyContent: 'center', gap: 6 }}><Ic n="pin" className="ic ic-p" />{loja.endereco}{loja.cidade ? ` · ${loja.cidade}` : ''}</p>}
          <p>Pedido direto, sem taxa de aplicativo.</p>
          <span className="vt-feito">Sistema feito sob medida pela <b>Queiroz Gestão</b> · Frutal-MG</span>
        </footer>
      </main>

      {qtdTotal > 0 && !checkout && !aberto && (
        <button className="vt-barra entra" onClick={() => setCheckout(true)}>
          <span className="vt-barra-qtd">{qtdTotal}</span>
          <span>Ver carrinho</span>
          <b className="num">{brl(subtotal)}</b>
        </button>
      )}

      {aberto && <ModalProduto p={aberto} todos={produtos} aberta={aberta} onFechar={() => setAberto(null)} onAdicionar={(itens) => { itens.forEach(adicionar); setAberto(null); }} />}

      {checkout && (
        <Checkout
          loja={loja} aberta={aberta} bairros={bairros} mapa={mapa} todos={produtos} carrinho={linhasValidas} setCarrinho={setCarrinho} onAdicionar={adicionar}
          perfil={perfil} cupomInicial={cupomUrl} origem={typeof window !== 'undefined' ? localStorage.getItem(kOri) : null}
          onFechar={() => setCheckout(false)}
          onFeito={(pedido, cliente) => { localStorage.setItem(kCli, cliente); localStorage.removeItem(kCar); localStorage.removeItem(kOri); router.push(`/${loja.slug}/pedido/${pedido}`); }}
        />
      )}
      {toast && <div className="vt-toast" role="status">{toast}</div>}
    </>
  );
}

/** Clube de pontos: saldo, quanto falta para o próximo prêmio e o catálogo para trocar. */
function Pontos({ slug, premios, saldo, onTroca }: { slug: string; premios: Premio[]; saldo: number; onTroca: (r: { codigo: string; nome: string; valor: number; validade: string; saldo: number }) => void }) {
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const prox = proximoPremio(saldo, premios);
  const chave = (p: Premio) => `${p.nome}|${p.pontos}`;
  async function trocar(p: Premio) {
    if (confirmar !== chave(p)) { setConfirmar(chave(p)); setErro(null); return; }
    setEnviando(true); setErro(null);
    try {
      const tk = localStorage.getItem(`pd_cli_${slug}`) || '';
      const r = await trocarPremio(slug, tk, { nome: p.nome, pontos: p.pontos });
      if (r.ok) { onTroca(r.dados); setConfirmar(null); } else setErro(r.erro);
    } catch { setErro('Não deu para trocar agora. Tente de novo.'); }
    setEnviando(false);
  }
  return (
    <div className="vt-fid">
      <div className="entre"><span className="rot">Seus pontos</span><b className="num" style={{ fontSize: 22 }}>{pts(saldo)}</b></div>
      {prox && (
        <>
          <div className="barra"><i style={{ width: `${Math.min(100, (saldo / prox.pontos) * 100)}%` }} /></div>
          <span className="peq">Faltam {pts(prox.pontos - saldo)} para {prox.nome}. Cada R$ 1 em pedido direto vira 1 ponto.</span>
        </>
      )}
      {premios.length > 0 && (
        <div className="vt-premios">
          {premios.map((p) => {
            const pode = saldo >= p.pontos;
            const conf = confirmar === chave(p);
            return (
              <div key={chave(p)} className={`vt-premio ${pode ? 'on' : ''}`}>
                <span><b>{p.nome}</b><span className="peq">{pts(p.pontos)}</span></span>
                {pode && <button className={`btn btn-pq ${conf ? 'btn-acento' : 'btn-con'}`} disabled={enviando} onClick={() => trocar(p)}>{conf ? 'Confirmar troca' : 'Trocar'}</button>}
              </div>
            );
          })}
        </div>
      )}
      {erro && <span className="peq" style={{ color: 'var(--erro, #ef4e4e)' }}>{erro}</span>}
    </div>
  );
}

function Midia({ p }: { p: Produto }) {
  return (
    <div className="vt-midia">
      {p.foto_url ? <img src={p.foto_url} alt="" loading="lazy" decoding="async" /> : <div className="vt-sem-foto"><Ic n="cardapio" /></div>}
      {p.modelo_url && <span className="vt-selo3d">3D</span>}
    </div>
  );
}

/** Tamanho real do prato em cm: "35 cm" no nome da opção escolhida vale mais que o do cadastro. */
function tamanhoReal(p: Produto, escolhas: ItemCarrinho['escolhas']): number | null {
  for (const e of escolhas) for (const n of e.o) { const m = /(\d{1,3}(?:[.,]\d)?)\s?cm\b/i.exec(n); if (m) return Number(m[1].replace(',', '.')); }
  return p.tamanho_cm ? Number(p.tamanho_cm) : null;
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX { interface IntrinsicElements { 'model-viewer': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & Record<string, unknown> } }
}

type MV = HTMLElement & { getDimensions(): { x: number; y: number; z: number } };

/** Foto do prato; com 3D, o botão "Ver em 3D" baixa o visualizador só quando o cliente toca.
 *  No celular, o 3D tem "Ver na sua mesa": abre a câmera e põe o prato em cima da mesa em tamanho real (AR). */
function Midia3D({ p, cm }: { p: Produto; cm: number | null }) {
  const [estado, setEstado] = useState<'foto' | 'carregando' | '3d' | 'erro'>('foto');
  // Escala aplicada ao modelo. Vai já na criação do visualizador (mudar depois de carregado dispara
  // um erro do model-viewer 4.4), então trocar a escala recria o visualizador; o arquivo vem do cache.
  const [escala, setEscala] = useState(1);
  const [base, setBase] = useState(0); // maior medida do modelo como veio no arquivo (metros)
  const ref = useRef<MV | null>(null);
  async function ver() {
    setEstado('carregando');
    try { await import('@google/model-viewer'); setEstado('3d'); } catch { setEstado('erro'); }
  }
  useEffect(() => {
    const mv = ref.current; if (estado !== '3d' || !mv) return;
    const aoCarregar = () => { const d = mv.getDimensions(); setBase(Math.max(d.x, d.y, d.z) / escala || 0); };
    mv.addEventListener('load', aoCarregar);
    return () => mv.removeEventListener('load', aoCarregar);
  }, [estado, escala]);
  useEffect(() => {
    if (!base || !cm) return;
    const alvo = cm / 100 / base;
    if (Math.abs(alvo / escala - 1) > 0.01) setEscala(alvo);
  }, [base, cm, escala]);
  return (
    <div className="vt-midia">
      {estado === '3d' ? (
        <model-viewer key={escala} ref={ref} src={p.modelo_url} poster={p.foto_url || undefined} alt={`${p.nome} em 3D`} camera-controls camera-orbit="0deg 58deg auto" min-camera-orbit="auto 20deg auto" max-camera-orbit="auto 80deg auto" auto-rotate auto-rotate-delay="0" rotation-per-second="24deg" interaction-prompt="none" shadow-intensity="1" exposure="1.05" disable-zoom touch-action="pan-y"
          ar ar-modes="webxr scene-viewer quick-look" ar-scale="fixed" ar-placement="floor" scale={escala === 1 ? undefined : `${escala} ${escala} ${escala}`}
          style={{ width: '100%', height: '100%', background: 'radial-gradient(circle at 50% 40%, #2a303a, #0e1116 75%)' }}>
          <button slot="ar-button" type="button" className="vt-ver3d vt-mesa"><Ic n="cubo" />Ver na sua mesa{cm ? ` · ${String(cm).replace('.', ',')} cm` : ''}</button>
        </model-viewer>
      ) : p.foto_url ? <img src={p.foto_url} alt="" decoding="async" /> : <div className="vt-sem-foto"><Ic n="cardapio" /></div>}
      {p.modelo_url && estado !== '3d' && (
        <button type="button" className="vt-ver3d" onClick={ver} disabled={estado === 'carregando'}>
          {estado === 'carregando' ? 'Carregando 3D…' : estado === 'erro' ? 'Não deu para abrir o 3D' : <><Ic n="cubo" />Ver em 3D</>}
        </button>
      )}
      {estado === '3d' && <span className="vt-dica3d">Arraste para girar</span>}
    </div>
  );
}

/** Cartão pequeno de sugestão: foto, nome, preço e botão de adicionar. */
function CartaoSugestao({ p, marcado, onToque }: { p: Produto; marcado?: boolean; onToque: () => void }) {
  return (
    <button type="button" className={`vt-sug ${marcado ? 'on' : ''}`} onClick={onToque} aria-pressed={marcado}>
      {p.foto_url ? <img src={p.foto_url} alt="" loading="lazy" /> : <span className="vt-sug-ph"><Ic n="cardapio" /></span>}
      <span className="vt-sug-txt"><b>{p.nome}</b><span className="num">+ {brl(precoComEscolhas(p, escolhaPadrao(p) || []))}</span></span>
      <span className="vt-sug-mais">{marcado ? <Ic n="ok" /> : <Ic n="mais" />}</span>
    </button>
  );
}

function LinhaProduto({ p, onAbrir }: { p: Produto; onAbrir: () => void }) {
  const aPartir = (p.grupos || []).some((g) => g.min > 0 && g.opcoes.some((o) => Number(o.preco) > 0));
  return (
    <button className={`vt-prod ${p.esgotado ? 'esg' : ''}`} onClick={onAbrir} disabled={p.esgotado}>
      <div className="vt-prod-txt">
        <b>{p.nome}</b>
        {p.descricao && <span className="vt-desc">{p.descricao}</span>}
        <span className="vt-preco num">{p.esgotado ? 'Esgotado hoje' : `${aPartir ? 'a partir de ' : ''}${brl(Number(p.preco))}`}</span>
      </div>
      {p.foto_url ? <img src={p.foto_url} alt="" loading="lazy" className="vt-prod-foto" /> : null}
      {!p.esgotado && <span className="vt-mais"><Ic n="mais" /></span>}
    </button>
  );
}

function ModalProduto({ p, todos, aberta, onFechar, onAdicionar }: { p: Produto; todos: Produto[]; aberta: boolean; onFechar: () => void; onAdicionar: (itens: ItemCarrinho[]) => void }) {
  const grupos: Grupo[] = p.grupos || [];
  const [esc, setEsc] = useState<Record<string, string[]>>(() => Object.fromEntries(grupos.map((g) => [g.nome, g.min === 1 && g.max === 1 && g.opcoes.length ? [g.opcoes[0].nome] : []])));
  const [qtd, setQtd] = useState(1);
  const [obs, setObs] = useState('');
  const sugs = useMemo(() => sugestoesDe([p], todos, new Set([p.id])), [p, todos]);
  const [junto, setJunto] = useState<string[]>([]);
  const extra = sugs.filter((x) => junto.includes(x.id)).reduce((s, x) => s + precoComEscolhas(x, escolhaPadrao(x) || []), 0);
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onFechar(); addEventListener('keydown', f); document.body.style.overflow = 'hidden'; return () => { removeEventListener('keydown', f); document.body.style.overflow = ''; }; }, [onFechar]);
  const escolhas = Object.entries(esc).map(([g, o]) => ({ g, o }));
  const unit = precoComEscolhas(p, escolhas);
  const faltando = grupos.find((g) => (esc[g.nome] || []).length < (g.min || 0));

  function alternar(g: Grupo, nome: string) {
    setEsc((s) => {
      const atual = s[g.nome] || [];
      if (g.max === 1) return { ...s, [g.nome]: atual[0] === nome && g.min === 0 ? [] : [nome] };
      if (atual.includes(nome)) return { ...s, [g.nome]: atual.filter((n) => n !== nome) };
      if (g.max && atual.length >= g.max) return s;
      return { ...s, [g.nome]: [...atual, nome] };
    });
  }

  return (
    <div className="vt-fundo" onClick={onFechar}>
      <div className="vt-folha entra" role="dialog" aria-modal="true" aria-label={p.nome} onClick={(e) => e.stopPropagation()}>
        <button className="vt-fechar" onClick={onFechar} aria-label="Fechar"><Ic n="x" /></button>
        <div className="vt-folha-corpo">
          {(p.foto_url || p.modelo_url) && <div className="vt-folha-midia"><Midia3D p={p} cm={tamanhoReal(p, escolhas)} /></div>}
          <h2 className="h2">{p.nome}</h2>
          {p.descricao && <p className="peq" style={{ marginTop: 6 }}>{p.descricao}</p>}
          {grupos.map((g) => (
            <fieldset key={g.nome} className="vt-grupo">
              <legend className="entre" style={{ width: '100%' }}>
                <b>{g.nome}</b>
                <span className={`tag ${g.min > 0 ? 't-la' : 't-ne'}`}>{g.min > 0 ? 'Obrigatório' : 'Opcional'}{g.max > 1 ? ` · até ${g.max}` : ''}</span>
              </legend>
              {g.opcoes.map((o) => {
                const on = (esc[g.nome] || []).includes(o.nome);
                return (
                  <label key={o.nome} className={`vt-op ${on ? 'on' : ''}`}>
                    <input type={g.max === 1 ? 'radio' : 'checkbox'} name={g.nome} checked={on} onChange={() => alternar(g, o.nome)} onClick={() => g.max === 1 && on && g.min === 0 && alternar(g, o.nome)} />
                    <span>{o.nome}</span>
                    {Number(o.preco) > 0 && <span className="num peq">+ {brl(Number(o.preco))}</span>}
                  </label>
                );
              })}
            </fieldset>
          ))}
          {sugs.length > 0 && (
            <section className="vt-combina">
              <b>Combina com</b>
              <div className="vt-sugs">{sugs.map((x) => <CartaoSugestao key={x.id} p={x} marcado={junto.includes(x.id)} onToque={() => setJunto((l) => (l.includes(x.id) ? l.filter((y) => y !== x.id) : [...l, x.id]))} />)}</div>
            </section>
          )}
          <label className="campo" style={{ marginTop: 18 }}>Alguma observação?
            <textarea rows={2} maxLength={200} placeholder="Ex.: sem cebola, bem passado" value={obs} onChange={(e) => setObs(e.target.value)} />
          </label>
        </div>
        <div className="vt-folha-pe">
          <div className="vt-qtd">
            <button onClick={() => setQtd((q) => Math.max(1, q - 1))} aria-label="Menos"><Ic n="menos" /></button>
            <b className="num">{qtd}</b>
            <button onClick={() => setQtd((q) => Math.min(50, q + 1))} aria-label="Mais"><Ic n="mais" /></button>
          </div>
          <button className="btn btn-acento" style={{ flex: 1 }} disabled={!!faltando} onClick={() => onAdicionar([{ produto_id: p.id, qtd, escolhas: escolhas.filter((e) => e.o.length), obs: obs.trim() || undefined }, ...sugs.filter((x) => junto.includes(x.id)).map((x) => ({ produto_id: x.id, qtd: 1, escolhas: escolhaPadrao(x) || [], sug: true }))])}>
            {faltando ? `Escolha: ${faltando.nome}` : <>Adicionar <span className="num">{brl(unit * qtd + extra)}</span></>}
          </button>
        </div>
        {!aberta && <p className="peq" style={{ textAlign: 'center', padding: '0 16px 14px' }}>Loja fechada: você pode montar o carrinho, mas só envia quando abrir.</p>}
      </div>
    </div>
  );
}

function Checkout(props: {
  loja: LojaPublica; aberta: boolean; bairros: Bairro[]; mapa: Map<string, Produto>; todos: Produto[]; carrinho: Linha[]; onAdicionar: (i: ItemCarrinho) => void;
  setCarrinho: React.Dispatch<React.SetStateAction<Linha[]>>; perfil: Perfil; cupomInicial: string | null; origem: string | null;
  onFechar: () => void; onFeito: (pedido: string, cliente: string) => void;
}) {
  const { loja, perfil, mapa, carrinho } = props;
  const pagIni = loja.pagamentos.pix ? 'pix' : loja.pagamentos.dinheiro ? 'dinheiro' : 'cartao';
  const [tipo, setTipo] = useState<'entrega' | 'retirada'>(loja.aceita_entrega ? 'entrega' : 'retirada');
  const [nome, setNome] = useState(perfil?.nome || '');
  const [tel, setTel] = useState(perfil?.telefone || '');
  const [bairroId, setBairroId] = useState(() => props.bairros.find((b) => b.nome === perfil?.endereco?.bairro)?.id || '');
  const [rua, setRua] = useState(perfil?.endereco?.rua || '');
  const [numero, setNumero] = useState(perfil?.endereco?.numero || '');
  const [comp, setComp] = useState(perfil?.endereco?.complemento || '');
  const [ref, setRef] = useState(perfil?.endereco?.referencia || '');
  const [pag, setPag] = useState<DadosPedido['pagamento']>(pagIni);
  const [troco, setTroco] = useState('');
  const [cupom, setCupom] = useState(props.cupomInicial || perfil?.premios?.[0]?.codigo || '');
  const [usarCb, setUsarCb] = useState(false);
  const [obs, setObs] = useState('');
  const [optIn, setOptIn] = useState(false);
  // Conta feita aqui no celular, na hora. O servidor só é consultado para cupom e crédito (e confere tudo de novo ao enviar).
  const [extra, setExtra] = useState<{ desconto: number; cashback: number; cupomMsg?: string } | null>(null);
  const subtotal = carrinho.reduce((s, l) => s + precoComEscolhas(mapa.get(l.produto_id)!, l.escolhas) * l.qtd, 0);
  const taxa = tipo === 'entrega' ? Number(props.bairros.find((b) => b.id === bairroId)?.taxa || 0) : 0;
  const desconto = extra?.desconto || 0, cashback = extra?.cashback || 0;
  const tot = { subtotal, taxa, desconto, cashback, total: Math.max(0, Math.round((subtotal + taxa - desconto - cashback) * 100) / 100), cupomMsg: extra?.cupomMsg };
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const tokenCli = typeof window !== 'undefined' ? localStorage.getItem(`pd_cli_${loja.slug}`) : null;

  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  const precisaServidor = !!cupom.trim() || usarCb;
  const chaveCarrinho = carrinho.map((l) => l.chave + l.qtd).join('|');
  const telPronto = tel.replace(/\D/g, '').length >= 10 ? tel.replace(/\D/g, '') : '';
  useEffect(() => {
    if (!carrinho.length || !precisaServidor) { setExtra(null); return; }
    let vivo = true;
    const t = setTimeout(() => {
      previa(loja.slug, { carrinho: carrinho.map(({ chave: _c, ...i }) => i), tipo, bairroId, cupom, telefone: tel, tokenCliente: tokenCli, usarCashback: usarCb })
        .then((r) => { if (!vivo) return; setExtra(r.ok ? { desconto: r.dados.desconto, cashback: r.dados.cashback, cupomMsg: r.dados.cupomMsg } : { desconto: 0, cashback: 0, cupomMsg: r.erro }); })
        .catch(() => {});
    }, 600);
    return () => { vivo = false; clearTimeout(t); };
    // telefone só entra quando está completo: não consulta o servidor a cada dígito
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveCarrinho, tipo, bairroId, cupom, usarCb, precisaServidor, telPronto, loja.slug, tokenCli]);

  function mudarQtd(chave: string, d: number) {
    props.setCarrinho((c) => c.map((l) => (l.chave === chave ? { ...l, qtd: l.qtd + d } : l)).filter((l) => l.qtd > 0));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null); setEnviando(true);
    const r = await criarPedido(loja.slug, {
      carrinho: carrinho.map(({ chave: _c, ...i }) => i), nome, telefone: tel, tokenCliente: tokenCli, tipo, bairroId,
      endereco: tipo === 'entrega' ? { rua, numero, complemento: comp, referencia: ref, bairro: '' } : null,
      pagamento: pag, trocoPara: troco ? Number(troco.replace(',', '.')) : null, cupom, usarCashback: usarCb, observacao: obs, origem: props.origem, optIn,
    });
    setEnviando(false);
    if (r.ok) props.onFeito(r.dados.pedido, r.dados.cliente); else setErro(r.erro);
  }

  const podeCashback = !!perfil && perfil.cashback > 0; // crédito que sobrou do cashback antigo ainda pode ser usado

  return (
    <div className="vt-fundo" onClick={props.onFechar}>
      <form className="vt-folha vt-check entra" onClick={(e) => e.stopPropagation()} onSubmit={enviar} aria-label="Finalizar pedido">
        <div className="vt-check-topo">
          <button type="button" className="vt-fechar estatico" onClick={props.onFechar} aria-label="Voltar ao cardápio"><Ic n="voltar" /></button>
          <h2 className="h3">Seu pedido</h2>
        </div>
        <div className="vt-folha-corpo">
          {carrinho.length === 0 && <div className="vazio"><b>Carrinho vazio</b>Escolha algo no cardápio.</div>}
          {carrinho.map((l) => {
            const p = mapa.get(l.produto_id)!;
            return (
              <div key={l.chave} className="vt-item">
                <div style={{ minWidth: 0 }}>
                  <b>{p.nome}</b>
                  {l.escolhas.map((e) => <span key={e.g} className="peq vt-esc">{e.g}: {e.o.join(', ')}</span>)}
                  {l.obs && <span className="peq vt-esc">Obs.: {l.obs}</span>}
                  <span className="num" style={{ fontWeight: 700 }}>{brl(precoComEscolhas(p, l.escolhas) * l.qtd)}</span>
                </div>
                <div className="vt-qtd pq">
                  <button type="button" onClick={() => mudarQtd(l.chave, -1)} aria-label="Menos">{l.qtd === 1 ? <Ic n="lixo" /> : <Ic n="menos" />}</button>
                  <b className="num">{l.qtd}</b>
                  <button type="button" onClick={() => mudarQtd(l.chave, 1)} aria-label="Mais"><Ic n="mais" /></button>
                </div>
              </div>
            );
          })}

          {carrinho.length > 0 && (() => {
            const noCarrinho = new Set(carrinho.map((l) => l.produto_id));
            const sugs = sugestoesDe(carrinho.map((l) => mapa.get(l.produto_id)!), props.todos, noCarrinho);
            return sugs.length ? (
              <section className="vt-combina">
                <b>Que tal levar também?</b>
                <div className="vt-sugs">{sugs.map((x) => <CartaoSugestao key={x.id} p={x} onToque={() => props.onAdicionar({ produto_id: x.id, qtd: 1, escolhas: escolhaPadrao(x) || [], sug: true })} />)}</div>
              </section>
            ) : null;
          })()}

          {carrinho.length > 0 && (
            <>
              {loja.aceita_entrega && loja.aceita_retirada && (
                <div className="vt-seg" role="radiogroup" aria-label="Entrega ou retirada">
                  <button type="button" className={tipo === 'entrega' ? 'on' : ''} onClick={() => setTipo('entrega')}><Ic n="moto" />Entrega</button>
                  <button type="button" className={tipo === 'retirada' ? 'on' : ''} onClick={() => setTipo('retirada')}><Ic n="loja" />Retirar</button>
                </div>
              )}
              <div className="grade g2" style={{ marginTop: 14 }}>
                <label className="campo">Seu nome<input required value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" /></label>
                <label className="campo">WhatsApp com DDD<input required inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="(34) 99999-9999" autoComplete="tel" /></label>
              </div>
              {tipo === 'entrega' ? (
                <div className="grade" style={{ marginTop: 12 }}>
                  <label className="campo">Bairro
                    <select required value={bairroId} onChange={(e) => setBairroId(e.target.value)}>
                      <option value="">Escolha o bairro</option>
                      {props.bairros.map((b) => <option key={b.id} value={b.id}>{b.nome} · {Number(b.taxa) ? brl(Number(b.taxa)) : 'grátis'}</option>)}
                    </select>
                  </label>
                  <div className="grade" style={{ gridTemplateColumns: '1fr 110px' }}>
                    <label className="campo">Rua<input required value={rua} onChange={(e) => setRua(e.target.value)} autoComplete="address-line1" /></label>
                    <label className="campo">Número<input required value={numero} onChange={(e) => setNumero(e.target.value)} /></label>
                  </div>
                  <div className="grade g2">
                    <label className="campo">Complemento<input value={comp} onChange={(e) => setComp(e.target.value)} placeholder="Apto, bloco" /></label>
                    <label className="campo">Referência<input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Perto de..." /></label>
                  </div>
                </div>
              ) : (
                <p className="peq" style={{ marginTop: 12 }}>Retirada no balcão{loja.endereco ? `: ${loja.endereco}` : ''}.</p>
              )}

              <span className="rot" style={{ display: 'block', marginTop: 20 }}>Pagamento</span>
              <div className="vt-seg" style={{ marginTop: 8 }}>
                {loja.pagamentos.pix && <button type="button" className={pag === 'pix' ? 'on' : ''} onClick={() => setPag('pix')}>Pix</button>}
                {loja.pagamentos.dinheiro && <button type="button" className={pag === 'dinheiro' ? 'on' : ''} onClick={() => setPag('dinheiro')}>Dinheiro</button>}
                {loja.pagamentos.cartao && <button type="button" className={pag === 'cartao' ? 'on' : ''} onClick={() => setPag('cartao')}>Cartão na {tipo === 'entrega' ? 'entrega' : 'retirada'}</button>}
              </div>
              {pag === 'pix' && <p className="peq" style={{ marginTop: 8 }}>O código Pix aparece na próxima tela, com o valor certinho.</p>}
              {pag === 'dinheiro' && <label className="campo" style={{ marginTop: 10 }}>Troco para quanto? (opcional)<input inputMode="decimal" value={troco} onChange={(e) => setTroco(e.target.value)} placeholder="Ex.: 100" /></label>}

              <div className="grade g2" style={{ marginTop: 16 }}>
                <label className="campo">Cupom<input value={cupom} onChange={(e) => setCupom(e.target.value.toUpperCase())} placeholder="Tem cupom?" /></label>
                <label className="campo">Observação do pedido<input value={obs} onChange={(e) => setObs(e.target.value)} maxLength={300} placeholder="Ex.: interfone quebrado" /></label>
              </div>
              {tot.cupomMsg && <p style={{ color: 'var(--aviso)', fontSize: 13, marginTop: 6 }}>{tot.cupomMsg}</p>}
              {podeCashback && <label className="check" style={{ marginTop: 14 }}><input type="checkbox" checked={usarCb} onChange={(e) => setUsarCb(e.target.checked)} />Usar meu crédito de {brl(perfil!.cashback)}</label>}
              {!perfil?.opt_in && <label className="check" style={{ marginTop: 12 }}><input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} />Quero receber promoções da {loja.nome} pelo WhatsApp (dá para sair quando quiser).</label>}

              <div className="vt-totais">
                <div className="entre"><span>Itens</span><span className="num">{brl(tot.subtotal ?? 0)}</span></div>
                {tipo === 'entrega' && <div className="entre"><span>Entrega</span><span className="num">{bairroId ? (tot.taxa ? brl(tot.taxa) : 'Grátis') : '—'}</span></div>}
                {!!tot.desconto && <div className="entre" style={{ color: 'var(--ok)' }}><span>Desconto</span><span className="num">− {brl(tot.desconto)}</span></div>}
                {!!tot.cashback && <div className="entre" style={{ color: 'var(--ok)' }}><span>Seu crédito</span><span className="num">− {brl(tot.cashback)}</span></div>}
                <div className="entre vt-total"><span>Total</span><span className="num">{brl(tot.total ?? 0)}</span></div>
              </div>
            </>
          )}
          {erro && <div className="aviso a-er" style={{ marginTop: 12 }} role="alert"><Ic n="x" /><div>{erro}</div></div>}
        </div>
        <div className="vt-folha-pe">
          <button className="btn btn-acento btn-bloco" disabled={!carrinho.length || enviando || !props.aberta}>
            {!props.aberta ? 'Loja fechada agora' : enviando ? 'Enviando…' : <>Fazer pedido · <span className="num">{brl(tot.total ?? 0)}</span></>}
          </button>
        </div>
      </form>
    </div>
  );
}
