import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { criarApi, contagemEmAberto, clienteRest } from './api.js';
import { idealDoProduto, sugestao, fornecedoresDoDia, itensDaContagem, textoPedido, novaChave, criarFila, htmlCupom, periodo, totaisPorProduto } from './logica.js';

const api = criarApi(clienteRest(SUPABASE_URL, SUPABASE_KEY));
const fila = criarFila(localStorage);
const tela = document.getElementById('tela');

const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DIAS_CURTOS = [, 'Seg', 'Ter', 'Qua', 'Qui', 'Sex'];

const estado = {
  dados: null,            // { fornecedores, produtos, contagens }
  contando: null,         // id do fornecedor sendo contado
  busca: '',
  pedidos: {},            // { [contagemId]: { [produtoId]: 'valor digitado' } }
  produtosFornecedor: null,
  buscaProdutos: '',
  historico: { periodo: 'semana', fornecedor: '', lista: null, carregando: false },
};

// ---------- utilidades ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const porId = (lista, id) => lista.find(x => x.id === id);
const produtosDe = fid => estado.dados.produtos.filter(p => p.fornecedor_id === fid);
const quando = iso => {
  const d = new Date(iso);
  const hoje = new Date();
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === hoje.toDateString()) return `hoje às ${hora}`;
  return `${DIAS[d.getDay()].split('-')[0]}, ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora}`;
};
const normal = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

let toastTimer;
function avisar(texto, erro = false) {
  const t = document.getElementById('toast');
  t.textContent = texto;
  t.classList.toggle('erro', erro);
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}

function mostrarStatus() {
  const s = document.getElementById('status');
  const n = fila.pendentes().length;
  s.hidden = n === 0 && navigator.onLine;
  s.textContent = !navigator.onLine ? 'Sem internet' : `${n} para enviar`;
  const abertos = estado.dados ? estado.dados.fornecedores.filter(f => contagemEmAberto(estado.dados.contagens, f.id)).length : 0;
  const c = document.getElementById('contador-pedidos');
  c.hidden = abertos === 0;
  c.textContent = abertos;
}

// ---------- rascunho da contagem (fica no aparelho) ----------
const chaveRascunho = fid => `estoque-rascunho-${fid}`;
const lerRascunho = fid => JSON.parse(localStorage.getItem(chaveRascunho(fid)) || '{}');
const gravarRascunho = (fid, r) => localStorage.setItem(chaveRascunho(fid), JSON.stringify(r));

// ---------- dados ----------
let tentativa;
let ultimoTexto = '';
async function carregar({ silencioso = false } = {}) {
  clearTimeout(tentativa);
  try {
    const novos = await api.dados();
    const texto = JSON.stringify(novos);
    const mudou = texto !== ultimoTexto;
    ultimoTexto = texto;
    estado.dados = novos;
    mostrarStatus();
    // Na atualização automática, só redesenha se algo mudou e ninguém está digitando.
    if (!silencioso || (mudou && !editando())) desenhar();
  } catch {
    if (!estado.dados) tela.innerHTML = '<p class="aviso">Sem conexão. Tentando de novo…</p>';
    tentativa = setTimeout(() => carregar({ silencioso }), 10000);
  }
}

const editando = () => {
  const a = document.activeElement;
  return a && tela.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'SELECT');
};

async function enviarFila() {
  if (!fila.pendentes().length) return;
  const antes = fila.pendentes().length;
  await fila.enviarTodos(item => api.enviarContagem(item.fornecedor_id, item.itens, item.chave));
  const depois = fila.pendentes().length;
  mostrarStatus();
  if (depois < antes) { avisar('Contagem enviada'); await carregar({ silencioso: true }); }
}

// ---------- telas ----------
function abaAtual() {
  const h = location.hash.replace('#', '');
  return ['contar', 'pedidos', 'historico', 'produtos'].includes(h) ? h : 'contar';
}

function desenhar() {
  const aba = abaAtual();
  document.querySelectorAll('.abas a').forEach(a => a.classList.toggle('ativa', a.dataset.aba === aba));
  if (!estado.dados) return;
  if (aba === 'contar') estado.contando ? telaContagem() : telaContar();
  if (aba === 'pedidos') telaPedidos();
  if (aba === 'produtos') telaProdutos();
  if (aba === 'historico') telaHistorico();
}

function cartaoFornecedor(f, comDias = false) {
  const ultima = estado.dados.contagens.find(c => c.fornecedor_id === f.id);
  const rascunho = Object.keys(lerRascunho(f.id)).length;
  const pendente = fila.pendentes().some(i => i.fornecedor_id === f.id);
  const hoje = ultima && new Date(ultima.criado_em).toDateString() === new Date().toDateString();
  let info = `${produtosDe(f.id).length} produtos`;
  if (pendente) info = 'Esperando internet para enviar';
  else if (hoje) info = `Contado ${quando(ultima.criado_em)}`;
  else if (rascunho) info = `${rascunho} já contados (não enviado)`;
  return `<button class="cartao ${hoje ? 'feito' : ''}" data-contar="${f.id}">
      <span class="cartao-nome">${esc(f.nome)}${comDias ? ` <span class="etiqueta">${f.dias.map(d => DIAS_CURTOS[d]).join(' · ')}</span>` : ''}</span>
      <span class="cartao-info">${esc(info)}</span>
    </button>`;
}

function telaContar() {
  const hoje = new Date().getDay();
  const { doDia, quandoPrecisar } = fornecedoresDoDia(estado.dados.fornecedores, hoje);
  const outros = estado.dados.fornecedores.filter(f => f.dias.length && !f.dias.includes(hoje));
  tela.innerHTML = `
    <h1>Hoje é ${DIAS[hoje]}</h1>
    <p class="sub">${doDia.length ? 'Toque no fornecedor para contar.' : 'Hoje não tem contagem marcada.'}</p>
    ${doDia.length ? `<div class="grade">${doDia.map(f => cartaoFornecedor(f)).join('')}</div>` : ''}
    <details class="secao" ${doDia.length ? '' : 'open'}>
      <summary>Quando precisar</summary>
      <div class="grade">${quandoPrecisar.map(f => cartaoFornecedor(f)).join('')}</div>
    </details>
    <details class="secao">
      <summary>Outros dias</summary>
      <div class="grade">${outros.map(f => cartaoFornecedor(f, true)).join('')}</div>
    </details>`;
}

function linhaContagem(p, valor) {
  const contada = valor !== undefined && valor !== '';
  return `<div class="linha ${contada ? 'contada' : ''}" data-linha="${p.id}" data-nome="${esc(normal(p.nome))}">
      <span class="linha-nome">${esc(p.nome)}<span class="un">${p.unidade}</span></span>
      <span class="passo">
        <button type="button" data-menos="${p.id}" aria-label="Menos ${esc(p.nome)}">−</button>
        <input type="text" inputmode="numeric" pattern="[0-9]*" data-qtd="${p.id}" value="${esc(valor ?? '')}" aria-label="Quantidade de ${esc(p.nome)}" placeholder="–">
        <button type="button" class="mais" data-mais="${p.id}" aria-label="Mais ${esc(p.nome)}">+</button>
      </span>
    </div>`;
}

function telaContagem() {
  const f = porId(estado.dados.fornecedores, estado.contando);
  const produtos = produtosDe(f.id);
  const r = lerRascunho(f.id);
  tela.innerHTML = `
    <button class="voltar" data-voltar>← Voltar</button>
    <div class="cabeca"><h1>${esc(f.nome)}</h1></div>
    <input class="busca" type="search" placeholder="Procurar produto…" data-busca value="${esc(estado.busca)}">
    <div class="lista">${produtos.map(p => linhaContagem(p, r[p.id])).join('')}</div>
    <div class="rodape-fixo">
      <span class="progresso" id="progresso"></span>
      <button class="botao amarelo" data-enviar>Enviar contagem</button>
    </div>`;
  filtrarLinhas();
  atualizarProgresso();
}

function filtrarLinhas() {
  const b = normal(estado.busca.trim());
  tela.querySelectorAll('[data-linha]').forEach(l => { l.hidden = b && !l.dataset.nome.includes(b); });
}

function atualizarProgresso() {
  const el = document.getElementById('progresso');
  if (!el) return;
  const total = produtosDe(estado.contando).length;
  el.textContent = `${itensDaContagem(lerRascunho(estado.contando)).length} de ${total} contados`;
}

function mudarQuantidade(pid, valor) {
  const fid = estado.contando;
  const r = lerRascunho(fid);
  if (valor === '' || valor == null) delete r[pid]; else r[pid] = String(valor);
  gravarRascunho(fid, r);
  const linha = tela.querySelector(`[data-linha="${pid}"]`);
  const input = tela.querySelector(`[data-qtd="${pid}"]`);
  if (input && input.value !== (r[pid] ?? '')) input.value = r[pid] ?? '';
  linha?.classList.toggle('contada', r[pid] !== undefined);
  atualizarProgresso();
}

async function enviarContagem() {
  const fid = estado.contando;
  const itens = itensDaContagem(lerRascunho(fid));
  if (!itens.length) { avisar('Nenhum produto contado ainda', true); return; }
  const total = produtosDe(fid).length;
  if (itens.length < total && !confirm(`Você contou ${itens.length} de ${total} produtos. Os que ficaram em branco vão como "não contado". Enviar assim mesmo?`)) return;
  const item = { chave: novaChave(), fornecedor_id: fid, itens };
  fila.adicionar(item);
  localStorage.removeItem(chaveRascunho(fid));
  estado.contando = null;
  estado.busca = '';
  try {
    await api.enviarContagem(item.fornecedor_id, item.itens, item.chave);
    fila.remover(item.chave);
    avisar('Contagem enviada');
    await carregar();
  } catch {
    avisar('Sem internet: vai ser enviada quando a conexão voltar', true);
    desenhar();
  }
  mostrarStatus();
}

// ----- Pedidos -----
function linhasPedido(contagem) {
  const itens = new Map(contagem.itens.map(i => [i.produto_id, i]));
  const editados = estado.pedidos[contagem.id] || {};
  return produtosDe(contagem.fornecedor_id).map(p => {
    const historico = estado.dados.contagens
      .filter(c => c.id !== contagem.id && c.fornecedor_id === p.fornecedor_id)
      .map(c => c.itens.find(i => i.produto_id === p.id))
      .filter(Boolean);
    const ideal = idealDoProduto(p, historico);
    const item = itens.get(p.id);
    const contado = item?.contado ?? null;
    const salvo = item?.pedido;
    const sug = sugestao(contado, ideal);
    const valor = p.id in editados ? editados[p.id] : (salvo ?? sug ?? '');
    return { p, ideal, aprendido: p.ideal == null && ideal != null, contado, valor: String(valor) };
  });
}

function telaPedidos() {
  const abertos = estado.dados.fornecedores
    .map(f => ({ f, c: contagemEmAberto(estado.dados.contagens, f.id) }))
    .filter(x => x.c);
  if (!abertos.length) {
    tela.innerHTML = `<h1>Pedidos</h1><p class="aviso">Nenhuma contagem esperando pedido.<br>Quando alguém enviar uma contagem, ela aparece aqui.</p>`;
    return;
  }
  const papel = lerPapel();
  tela.innerHTML = `<div class="cabeca"><h1>Pedidos</h1>
      <label class="papel">Impressora
        <select data-papel aria-label="Largura do papel"><option value="80" ${papel === 80 ? 'selected' : ''}>80 mm</option><option value="58" ${papel === 58 ? 'selected' : ''}>58 mm</option></select>
      </label></div>
    <p class="sub">Confira o "Pedir", ajuste se precisar e copie ou imprima para mandar ao fornecedor.</p>` +
    abertos.map(({ f, c }) => `
      <section class="pedido" data-pedido="${c.id}">
        <div class="pedido-topo"><h2>${esc(f.nome)}</h2><span class="pedido-quando">Contado ${quando(c.criado_em)}</span></div>
        <table>
          <thead><tr><th>Produto</th><th class="n">Tem</th><th class="n">Ideal</th><th class="n">Pedir</th></tr></thead>
          <tbody>${linhasPedido(c).map(l => `
            <tr>
              <td>${esc(l.p.nome)}<span class="un">${l.p.unidade}</span></td>
              <td class="n ${l.contado == null ? 'vazio' : (l.ideal != null && l.contado < l.ideal ? 'baixo' : '')}">${l.contado ?? '—'}</td>
              <td class="n">${l.ideal ?? '—'}${l.aprendido ? '<span class="media">média</span>' : ''}</td>
              <td class="n"><input class="num" type="text" inputmode="numeric" pattern="[0-9]*" data-pedir="${l.p.id}" data-contagem="${c.id}" value="${esc(l.valor)}" aria-label="Pedir ${esc(l.p.nome)}"></td>
            </tr>`).join('')}
          </tbody>
        </table>
        <p class="gravado" data-gravado="${c.id}">O "Pedir" é salvo sozinho.</p>
        <div class="pedido-acoes">
          <button class="botao amarelo" data-copiar="${c.id}">Copiar pedido</button>
          <button class="botao claro" data-imprimir="${c.id}">Imprimir</button>
          <button class="botao claro" data-salvar="${c.id}">Salvar</button>
          <button class="botao" data-feito="${c.id}">Marcar como pedido</button>
        </div>
      </section>`).join('');
}

function itensDoPedido(contagemId) {
  const c = estado.dados.contagens.find(x => x.id === contagemId);
  return linhasPedido(c).map(l => ({ l, pedido: /^\d+$/.test(l.valor.trim()) ? Number(l.valor) : null }));
}

// Grava sozinho o que foi digitado no "Pedir" (sem marcar como pedido).
const timersPedido = {};
function agendarGravacao(contagemId) {
  clearTimeout(timersPedido[contagemId]);
  timersPedido[contagemId] = setTimeout(() => gravarPedido(contagemId), 800);
}
async function gravarPedido(contagemId) {
  clearTimeout(timersPedido[contagemId]);
  const c = estado.dados.contagens.find(x => x.id === contagemId);
  if (!c) return false;
  const itens = itensDoPedido(contagemId).filter(x => x.pedido != null || x.l.contado != null)
    .map(({ l, pedido }) => ({ produto_id: l.p.id, pedido }));
  const aviso = tela.querySelector(`[data-gravado="${contagemId}"]`);
  try {
    await api.salvarPedido(contagemId, itens, false);
    for (const { produto_id, pedido } of itens) {
      const item = c.itens.find(i => i.produto_id === produto_id);
      if (item) item.pedido = pedido; else c.itens.push({ produto_id, contado: null, pedido });
    }
    if (aviso) aviso.textContent = 'Salvo ✓';
    return true;
  } catch {
    if (aviso) aviso.textContent = 'Não salvou (sem internet?)';
    return false;
  }
}

async function copiarPedido(contagemId) {
  const c = estado.dados.contagens.find(x => x.id === contagemId);
  const f = porId(estado.dados.fornecedores, c.fornecedor_id);
  gravarPedido(contagemId);
  const texto = textoPedido(f.nome, itensDoPedido(contagemId).map(({ l, pedido }) => ({ nome: l.p.nome, unidade: l.p.unidade, pedido })));
  try { await navigator.clipboard.writeText(texto); avisar('Pedido copiado. É só colar no WhatsApp'); }
  catch { prompt('Copie o pedido:', texto); }
}

// ----- Impressão (impressora térmica de 80 mm ou 58 mm) -----
const lerPapel = () => (localStorage.getItem('estoque-papel') === '58' ? 58 : 80);

function imprimirPedido(contagemId) {
  const c = estado.dados.contagens.find(x => x.id === contagemId);
  gravarPedido(contagemId);
  const linhas = itensDoPedido(contagemId).map(({ l, pedido }) => ({ nome: l.p.nome, unidade: l.p.unidade, pedido }));
  imprimirCupom(porId(estado.dados.fornecedores, c.fornecedor_id).nome, new Date(), linhas);
}

function imprimirCupom(fornecedor, data, linhas) {
  const papel = lerPapel();
  const quando = data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  document.getElementById('impressao').innerHTML = htmlCupom({ fornecedor, quando, linhas, papel });
  document.getElementById('pagina-impressao').textContent = `@page { size: ${papel}mm auto; margin: 0; }`;
  window.print();
}

async function salvarPedido(contagemId, feito) {
  if (feito && !confirm('Marcar como pedido? Ele sai desta lista.')) return;
  const itens = itensDoPedido(contagemId).filter(x => x.pedido != null || x.l.contado != null)
    .map(({ l, pedido }) => ({ produto_id: l.p.id, pedido }));
  try {
    await api.salvarPedido(contagemId, itens, feito);
    delete estado.pedidos[contagemId];
    avisar(feito ? 'Pedido marcado como feito' : 'Pedido salvo');
    await carregar();
  } catch { avisar('Não deu para salvar. Verifique a internet', true); }
}

// ----- Histórico -----
const PERIODOS = [['semana', 'Esta semana'], ['mes', 'Este mês'], ['mes-passado', 'Mês passado'], ['tudo', 'Tudo']];
const dataCurta = iso => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });

let pedidoHistorico = 0;
async function carregarHistorico() {
  const h = estado.historico;
  const meu = ++pedidoHistorico; // só a resposta do último pedido vale
  h.carregando = true;
  const { desde, ate } = periodo(h.periodo);
  const ateFim = h.periodo === 'mes-passado' ? ate : new Date(Date.now() + 60000);
  let lista = null, erro = false;
  try { lista = await api.historico(desde, ateFim); } catch { erro = true; }
  if (meu !== pedidoHistorico) return;
  Object.assign(h, { lista, erro, carregando: false });
  if (abaAtual() === 'historico') telaHistorico();
}

function telaHistorico() {
  const h = estado.historico;
  const fs = estado.dados.fornecedores;
  if (h.lista == null && !h.carregando && !h.erro) carregarHistorico();
  const lista = (h.lista || []).filter(p => !h.fornecedor || p.fornecedor_id === Number(h.fornecedor));
  const totais = totaisPorProduto(lista);
  const nomeF = id => porId(fs, id)?.nome ?? '';
  let corpo;
  if (h.erro) corpo = '<p class="aviso">Sem conexão. Tente de novo.</p>';
  else if (h.lista == null) corpo = '<p class="aviso">Carregando…</p>';
  else if (!lista.length) corpo = '<p class="aviso">Nenhum pedido neste período.</p>';
  else corpo = `
    <p class="resumo"><strong>${lista.length}</strong> ${lista.length === 1 ? 'pedido' : 'pedidos'} · <strong>${totais.reduce((t, x) => t + x.total, 0)}</strong> unidades/caixas no total</p>
    <details class="secao" open>
      <summary>Total por produto</summary>
      <div class="lista"><table>
        <thead><tr><th>Produto</th>${h.fornecedor ? '' : '<th>Fornecedor</th>'}<th class="n">Total</th></tr></thead>
        <tbody>${totais.sort((a, b) => nomeF(a.fornecedor_id).localeCompare(nomeF(b.fornecedor_id)) || b.total - a.total).map(t => `
          <tr><td>${esc(t.nome)}<span class="un">${t.unidade}</span></td>${h.fornecedor ? '' : `<td class="vazio">${esc(nomeF(t.fornecedor_id))}</td>`}<td class="n"><strong>${t.total}</strong></td></tr>`).join('')}
        </tbody></table></div>
    </details>
    <details class="secao" open>
      <summary>Pedidos</summary>
      ${lista.map(p => `
        <section class="pedido">
          <div class="pedido-topo"><h2>${esc(nomeF(p.fornecedor_id))}</h2>
            <span class="pedido-quando">${dataCurta(p.data)}${p.pedido_em ? ' · pedido feito' : ' · em aberto'}</span></div>
          <table><tbody>${p.itens.map(i => `<tr><td class="n"><strong>${i.pedido}</strong> ${i.unidade}</td><td>${esc(i.nome)}</td></tr>`).join('')}</tbody></table>
          <div class="pedido-acoes"><button class="botao claro" data-reimprimir="${p.id}">Imprimir de novo</button></div>
        </section>`).join('')}
    </details>`;
  tela.innerHTML = `
    <h1>Histórico</h1>
    <p class="sub">Tudo o que foi pedido, para conferir a semana ou o mês.</p>
    <div class="filtros">
      <div class="chips">${PERIODOS.map(([v, t]) => `<button class="chip ${h.periodo === v ? 'ativo' : ''}" data-periodo="${v}">${t}</button>`).join('')}</div>
      <select data-hist-fornecedor aria-label="Fornecedor"><option value="">Todos os fornecedores</option>${fs.map(f => `<option value="${f.id}" ${String(f.id) === h.fornecedor ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}</select>
    </div>
    ${corpo}`;
}

// ----- Produtos -----
function telaProdutos() {
  const fs = estado.dados.fornecedores;
  if (!estado.produtosFornecedor || !porId(fs, estado.produtosFornecedor)) estado.produtosFornecedor = fs[0]?.id;
  const f = porId(fs, estado.produtosFornecedor);
  const b = normal(estado.buscaProdutos.trim());
  const lista = b ? estado.dados.produtos.filter(p => normal(p.nome).includes(b)) : produtosDe(f.id);
  tela.innerHTML = `
    <h1>Produtos</h1>
    <p class="sub">Mude nome, unidade e estoque ideal. Salva sozinho.</p>
    <div class="filtros">
      <select data-fornecedor aria-label="Fornecedor">${fs.map(x => `<option value="${x.id}" ${x.id === f.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
      <button class="botao" data-novo>+ Produto</button>
    </div>
    <input class="busca" type="search" placeholder="Procurar em todos os fornecedores…" data-busca-produtos value="${esc(estado.buscaProdutos)}">
    ${b ? '' : `<strong>Dias de contar ${esc(f.nome)}:</strong>
    <div class="dias">${[1, 2, 3, 4, 5].map(d => `<label class="${f.dias.includes(d) ? 'marcado' : ''}"><input type="checkbox" data-dia="${d}" ${f.dias.includes(d) ? 'checked' : ''}>${DIAS_CURTOS[d]}</label>`).join('')}</div>`}
    <div class="lista">
      <table class="tabela-produtos">
        <thead><tr><th>Nome</th><th>Unid.</th><th class="n">Ideal</th><th></th></tr></thead>
        <tbody>${lista.map(p => `
          <tr data-produto="${p.id}">
            <td><input class="campo" data-campo="nome" value="${esc(p.nome)}" aria-label="Nome">${b ? `<span class="un">${esc(porId(fs, p.fornecedor_id).nome)}</span>` : ''}</td>
            <td><select class="campo" data-campo="unidade" aria-label="Unidade"><option value="un" ${p.unidade === 'un' ? 'selected' : ''}>un</option><option value="cx" ${p.unidade === 'cx' ? 'selected' : ''}>cx</option></select></td>
            <td class="n"><input class="campo ideal" data-campo="ideal" inputmode="numeric" pattern="[0-9]*" value="${p.ideal ?? ''}" placeholder="—" aria-label="Estoque ideal"></td>
            <td><button class="remover" data-remover="${p.id}" aria-label="Remover ${esc(p.nome)}">✕</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    ${lista.length ? '' : '<p class="aviso">Nenhum produto encontrado.</p>'}`;
}

async function salvarCampoProduto(tr) {
  const p = porId(estado.dados.produtos, Number(tr.dataset.produto));
  const nome = tr.querySelector('[data-campo="nome"]').value.trim();
  const unidade = tr.querySelector('[data-campo="unidade"]').value;
  const idealTxt = tr.querySelector('[data-campo="ideal"]').value.trim();
  if (!nome) { avisar('O nome não pode ficar vazio', true); return; }
  if (idealTxt && !/^\d+$/.test(idealTxt)) { avisar('O ideal precisa ser um número', true); return; }
  const ideal = idealTxt === '' ? null : Number(idealTxt);
  if (nome === p.nome && unidade === p.unidade && ideal === p.ideal) return;
  try {
    await api.salvarProduto({ id: p.id, fornecedor_id: p.fornecedor_id, nome, unidade, ideal });
    Object.assign(p, { nome, unidade, ideal });
    avisar('Salvo');
  } catch { avisar('Não deu para salvar. Verifique a internet', true); }
}

// ---------- eventos ----------
tela.addEventListener('click', async e => {
  const el = e.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  if (d.contar) { estado.contando = Number(d.contar); estado.busca = ''; desenhar(); scrollTo(0, 0); }
  else if ('voltar' in d) { estado.contando = null; desenhar(); }
  else if (d.mais) {
    const v = lerRascunho(estado.contando)[d.mais];
    mudarQuantidade(d.mais, v === undefined ? 1 : Number(v) + 1);
  } else if (d.menos) {
    const v = lerRascunho(estado.contando)[d.menos];
    if (v !== undefined) mudarQuantidade(d.menos, Math.max(0, Number(v) - 1));
  } else if ('enviar' in d) enviarContagem();
  else if (d.copiar) copiarPedido(Number(d.copiar));
  else if (d.imprimir) imprimirPedido(Number(d.imprimir));
  else if (d.periodo) { Object.assign(estado.historico, { periodo: d.periodo, lista: null, erro: false }); carregarHistorico(); telaHistorico(); }
  else if (d.reimprimir) {
    const p = estado.historico.lista.find(x => x.id === Number(d.reimprimir));
    imprimirCupom(porId(estado.dados.fornecedores, p.fornecedor_id).nome, new Date(p.data), p.itens);
  }
  else if (d.salvar) salvarPedido(Number(d.salvar), false);
  else if (d.feito) salvarPedido(Number(d.feito), true);
  else if ('novo' in d) {
    const nome = prompt('Nome do novo produto:');
    if (!nome?.trim()) return;
    try {
      await api.salvarProduto({ fornecedor_id: estado.produtosFornecedor, nome: nome.trim(), unidade: 'un', ideal: null });
      estado.buscaProdutos = '';
      avisar('Produto adicionado');
      await carregar();
    } catch { avisar('Não deu para salvar. Verifique a internet', true); }
  } else if (d.remover) {
    const p = porId(estado.dados.produtos, Number(d.remover));
    if (!confirm(`Remover "${p.nome}"? Ele some das contagens.`)) return;
    try { await api.removerProduto(p.id); avisar('Removido'); await carregar(); }
    catch { avisar('Não deu para remover. Verifique a internet', true); }
  }
});

let buscaTimer;
tela.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.qtd) {
    const limpo = t.value.replace(/\D/g, '');
    if (limpo !== t.value) t.value = limpo;
    mudarQuantidade(t.dataset.qtd, limpo);
  } else if ('busca' in t.dataset) { estado.busca = t.value; filtrarLinhas(); }
  else if (t.dataset.pedir) {
    const c = t.dataset.contagem;
    const limpo = t.value.replace(/\D/g, '');
    if (limpo !== t.value) t.value = limpo;
    (estado.pedidos[c] ||= {})[t.dataset.pedir] = limpo;
    const aviso = tela.querySelector(`[data-gravado="${c}"]`);
    if (aviso) aviso.textContent = 'Salvando…';
    agendarGravacao(Number(c));
  } else if ('buscaProdutos' in t.dataset) {
    estado.buscaProdutos = t.value;
    clearTimeout(buscaTimer);
    buscaTimer = setTimeout(() => {
      const pos = t.selectionStart;
      telaProdutos();
      const novo = tela.querySelector('[data-busca-produtos]');
      novo.focus(); novo.setSelectionRange(pos, pos);
    }, 250);
  }
});

tela.addEventListener('change', async e => {
  const t = e.target;
  if ('histFornecedor' in t.dataset) { estado.historico.fornecedor = t.value; telaHistorico(); }
  else if ('papel' in t.dataset) { localStorage.setItem('estoque-papel', t.value); avisar(`Papel de ${t.value} mm`); }
  else if ('fornecedor' in t.dataset) { estado.produtosFornecedor = Number(t.value); telaProdutos(); }
  else if (t.dataset.dia) {
    const f = porId(estado.dados.fornecedores, estado.produtosFornecedor);
    const dias = [...tela.querySelectorAll('[data-dia]:checked')].map(x => Number(x.dataset.dia));
    t.parentElement.classList.toggle('marcado', t.checked);
    try { await api.salvarFornecedor(f.id, dias); f.dias = dias; avisar('Dias salvos'); }
    catch { avisar('Não deu para salvar. Verifique a internet', true); t.checked = !t.checked; t.parentElement.classList.toggle('marcado', t.checked); }
  } else if (t.dataset.campo) salvarCampoProduto(t.closest('tr'));
});

// Com o teclado aberto no celular, a barra de baixo some para não cobrir os campos.
const digitavel = el => el && (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(el.type)));
document.addEventListener('focusin', e => { if (digitavel(e.target)) document.body.classList.add('teclado'); });
document.addEventListener('focusout', () => setTimeout(() => {
  if (!digitavel(document.activeElement)) document.body.classList.remove('teclado');
}, 50));

window.addEventListener('hashchange', () => {
  estado.contando = null;
  if (abaAtual() === 'historico') estado.historico.lista = null; // sempre busca o mais novo
  desenhar(); scrollTo(0, 0);
});
window.addEventListener('online', () => { mostrarStatus(); enviarFila(); });
window.addEventListener('offline', mostrarStatus);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { enviarFila(); carregar({ silencioso: true }); }
});
setInterval(() => { if (abaAtual() === 'pedidos' && document.visibilityState === 'visible') carregar({ silencioso: true }); }, 30000);

desenhar();
await carregar();
enviarFila();
