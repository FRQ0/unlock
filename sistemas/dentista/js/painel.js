// Painel do dentista. Tudo gira em volta de uma pergunta: isso traz dinheiro para a clínica?
{
const S = { config: null, d: null, aba: {}, mes: hoje().slice(0, 7) };
const $ = id => document.getElementById(id);
const raiz = $('raiz');

/* ---------- consultas aos dados ---------- */
const pac = id => S.d.pacientes.find(p => p.id === id) || { nome: '(paciente apagado)', whatsapp: '', saude: {} };
const H = () => hoje();
const AMANHA = () => somaDias(H(), 1);
const ORIGEM = { orcamento: 'Orçamento recuperado', retorno: 'Retorno de 6 meses', reativacao: 'Paciente que voltou', encaixe: 'Horário vago preenchido', indicacao: 'Indicação', site: 'Paciente novo pelo site', plano: 'Plano mensal' };
const ORIGEM_CONSULTA = { agenda: '', site: 'Site', retorno: 'Retorno', reativacao: 'Voltou', encaixe: 'Encaixe', indicacao: 'Indicação', orcamento: 'Orçamento' };
const CONTA_GANHO = ['retorno', 'reativacao', 'encaixe', 'indicacao', 'site'];
const valorProc = p => Number(S.config.procedimentos[p] || 0);
const vars = (p, extra) => ({ nome: primeiroNome(p.nome), clinica: S.config.nome, dentista: S.config.dentista, endereco: S.config.endereco, premio: S.config.premio, plano: S.config.plano, pix: S.config.pix || '(chave Pix)', valor: reaisCent(S.config.plano_valor), ...extra });
const msg = (chave, p, extra) => preencher(S.config.mensagens[chave], vars(p, extra));
const temFutura = pid => S.d.consultas.some(c => c.paciente_id === pid && c.data >= H() && ['agendada', 'confirmada'].includes(c.status));
const ultimoContato = (pid, tipo) => S.d.contatos.filter(c => c.paciente_id === pid && (!tipo || c.tipo === tipo)).sort((a, b) => b.em.localeCompare(a.em))[0];
const ETAPAS = [3, 10, 30];
const orcInfo = o => {
  const n = (o.contatos || []).length, criado = o.criado_em.slice(0, 10);
  const ult = n ? o.contatos[n - 1].em.slice(0, 10) : criado;
  if (n >= 3) return { n, fim: true, parado: diasEntre(ult, H()) };
  const prox = somaDias(criado, ETAPAS[n]);
  return { n, etapa: n + 1, prox, devida: prox <= H(), parado: diasEntre(ult, H()), dias: diasEntre(criado, H()) };
};
const orcAbertos = () => S.d.orcamentos.filter(o => o.status === 'aberto');
const retornosVencidos = () => S.d.pacientes.filter(p => p.status !== 'novo' && p.proximo_retorno && p.proximo_retorno <= H() && p.ultima_visita && diasEntre(p.ultima_visita, H()) <= 365 && !temFutura(p.id));
const parados = () => S.d.pacientes.filter(p => p.status !== 'novo' && p.ultima_visita && diasEntre(p.ultima_visita, H()) > 365 && !temFutura(p.id));
const urg = p => !!(p.pedido && p.pedido.urgente);
const novos = () => S.d.pacientes.filter(p => p.status === 'novo').sort((a, b) => (urg(b) - urg(a)) || b.criado_em.localeCompare(a.criado_em));
const pedirEstrela = () => S.d.atendimentos.filter(a => a.data <= somaDias(H(), -2) && a.data >= somaDias(H(), -30) && !S.d.avaliacoes.some(v => v.paciente_id === a.paciente_id && v.pedido_em.slice(0, 10) >= a.data))
  .filter((a, i, arr) => arr.findIndex(b => b.paciente_id === a.paciente_id) === i);
const notasBaixas = () => S.d.avaliacoes.filter(v => v.estrelas && v.estrelas <= 3 && !v.tratada);
const respondidas = () => S.d.avaliacoes.filter(v => v.estrelas);
const mesAtual = () => H().slice(0, 7);
const planoPendente = () => S.d.assinaturas.filter(a => a.status === 'ativa' && !(a.pagamentos || []).includes(mesAtual()));
const ganhosMes = m => S.d.ganhos.filter(g => g.data.slice(0, 7) === m);
const soma = (arr, f) => arr.reduce((s, x) => s + Number(f(x) || 0), 0);
const consultasDia = dia => S.d.consultas.filter(c => c.data === dia && c.status !== 'desmarcou').sort((a, b) => a.hora.localeCompare(b.hora));

/* ---------- gravar ---------- */
async function add(t, o) { S.d[t].push(o); try { await DB.add(t, o); } catch (e) { erro(e); } return o; }
async function upd(t, id, patch) { const o = S.d[t].find(x => x.id === id); if (o) Object.assign(o, patch); try { await DB.upd(t, id, patch); } catch (e) { erro(e); } }
async function del(t, id) { S.d[t] = S.d[t].filter(x => x.id !== id); try { await DB.del(t, id); } catch (e) { erro(e); } }
const erro = e => { console.error(e); toast('Não foi possível salvar. Confira a internet e tente de novo.'); };
const contato = (pid, tipo, ref) => add('contatos', { id: novoId(), paciente_id: pid, tipo, ref_id: ref || null, em: agoraISO() });
const ganho = (pid, origem, descricao, valor, ref) => valor > 0 && add('ganhos', { id: novoId(), paciente_id: pid, origem, descricao, valor: Number(valor), data: H(), ref_id: ref || null, criado_em: agoraISO() });

/* ---------- navegação ---------- */
const SECOES = [
  ['inicio', 'Início', 'casa'], ['agenda', 'Agenda', 'calendario'], ['orcamentos', 'Orçamentos', 'dinheiro'],
  ['retornos', 'Retornos', 'relogio'], ['avaliacoes', 'Avaliações', 'estrela'], ['pacientes', 'Pacientes', 'pessoa'],
  ['crescer', 'Indicação e plano', 'sobe'], ['dinheiro', 'Dinheiro trazido', 'grafico'], ['ajustes', 'Ajustes', 'ajustes']
];
const NAV_M = ['inicio', 'agenda', 'orcamentos', 'dinheiro'];
const contagem = s => ({
  inicio: 0, agenda: S.d.consultas.filter(c => c.data === AMANHA() && c.status === 'agendada' && !c.lembrado_em).length,
  orcamentos: orcAbertos().filter(o => orcInfo(o).devida).length, retornos: retornosVencidos().filter(p => !ultimoContato(p.id, 'retorno') || ultimoContato(p.id, 'retorno').em.slice(0, 10) < p.proximo_retorno).length,
  avaliacoes: notasBaixas().length + pedirEstrela().length, pacientes: novos().length, crescer: planoPendente().filter(a => a.dia_venc <= +H().slice(8)).length
}[s] || 0);
const secao = () => { const h = location.hash.slice(1); return SECOES.some(s => s[0] === h) ? h : 'inicio'; };

function moldura() {
  const s = secao();
  const nav = SECOES.map(([id, t, i]) => { const n = contagem(id); return `<a href="#${id}" class="${s === id ? 'on' : ''}">${ic(i)}${t}${n ? `<span class="cont">${n}</span>` : ''}</a>`; }).join('');
  const navm = NAV_M.map(id => { const [, t, i] = SECOES.find(x => x[0] === id); return `<a href="#${id}" class="${s === id ? 'on' : ''}">${ic(i)}${t.split(' ')[0]}${contagem(id) ? '<span class="cont"></span>' : ''}</a>`; }).join('')
    + `<a href="#" data-a="mais" class="${NAV_M.includes(s) ? '' : 'on'}">${ic('lista')}Mais${SECOES.filter(x => !NAV_M.includes(x[0])).some(x => contagem(x[0])) ? '<span class="cont"></span>' : ''}</a>`;
  raiz.innerHTML = `<div class="app">
    <aside class="lado"><a class="marca" href="#inicio"><img class="selo" src="img/selo.svg" alt=""><span><b>Queiroz</b><small>GESTÃO</small></span></a>${nav}
      <div class="rodape"><span class="av lar">${esc(iniciais(S.config.nome))}</span><div><b>${esc(S.config.nome)}</b><br><span class="mut">${esc(S.config.dentista || 'Painel da clínica')}</span></div></div></aside>
    <main class="corpo" id="corpo"></main></div><nav class="nav-m" aria-label="Menu">${navm}</nav>`;
  render();
}
function render() {
  const s = secao();
  const html = { inicio: telaInicio, agenda: telaAgenda, orcamentos: telaOrcamentos, retornos: telaRetornos, avaliacoes: telaAvaliacoes, pacientes: telaPacientes, crescer: telaCrescer, dinheiro: telaDinheiro, ajustes: telaAjustes }[s]();
  const [, titulo] = SECOES.find(x => x[0] === s);
  $('corpo').innerHTML = `<div class="topo"><div class="m-marca"><a class="marca" href="#inicio"><img class="selo" src="img/selo.svg" alt=""><span><b>Queiroz</b><small>GESTÃO</small></span></a><span class="av lar">${esc(iniciais(S.config.nome))}</span></div>
    <div><h1>${s === 'inicio' ? saudacao() : titulo}</h1><div class="data">${fmtDiaLongo(H())}</div></div>
    <div class="acoes">${s === 'pacientes' ? `<button class="btn btn-con btn-pq" data-a="novo-pac">${ic('mais')}Paciente</button>` : ''}${['inicio', 'agenda', 'pacientes'].includes(s) ? `<button class="btn btn-pri btn-pq" data-a="nova-cons">${ic('mais')}Consulta</button>` : ''}</div></div>
    ${s === 'inicio' && !S.config.whatsapp ? `<div class="aviso a-aviso">${ic('ajustes')}<div><b>Comece pelos Ajustes</b>Coloque o nome, o WhatsApp e o endereço da clínica. <a href="#ajustes" style="color:var(--laranja);font-weight:700">Abrir Ajustes</a></div></div>` : ''}
    ${html}`;
  document.querySelectorAll('.lado a, .nav-m a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + s || (a.dataset.a === 'mais' && !NAV_M.includes(s))));
}
const saudacao = () => { const h = new Date().getHours(); return `${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${S.config.dentista ? ', ' + esc(S.config.dentista) : ''}`; };
const vazio = (icone, titulo, texto) => `<div class="vazio"><div class="bola">${ic(icone)}</div><b>${titulo}</b><p>${texto}</p></div>`;
const tagsSaude = p => alertasSaude(p.saude).map(a => `<span class="tag ${a.c}">${esc(a.t)}</span>`).join('');
const btn = (a, texto, cls = 'btn-con', id = '', icone = '') => `<button class="btn ${cls} btn-pq" data-a="${a}" data-id="${id}">${icone ? ic(icone) : ''}${texto}</button>`;
const zapBtn = (a, texto, id) => btn(a, texto, 'btn-zap', id, 'zap');
const abas = (chave, lista, padrao) => { const at = S.aba[chave] || padrao; return { at, html: `<div class="abas" role="tablist">${lista.map(([k, t, n]) => `<button role="tab" aria-selected="${k === at}" class="${k === at ? 'on' : ''}" data-a="aba" data-k="${chave}" data-id="${k}">${t}${n ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>` }; };

/* ---------- INÍCIO ---------- */
function tarefas() {
  const T = [];
  novos().forEach(p => { const c = ultimoContato(p.id, 'boasvindas'); T.push({ ico: 'pessoa', cor: 'lar', t: `${esc(p.nome)} pediu horário pelo site`, s: `${esc(p.pedido ? p.pedido.motivo : '')} · ${esc(quandoTexto(p.pedido))}${p.indicado_por ? ' · indicado por ' + esc(primeiroNome(pac(p.indicado_por).nome)) : ''}${c ? ' · chamado às ' + fmtHora(c.em) : ''}`, tags: (urg(p) ? '<span class="tag t-erro">Com dor: chamar primeiro</span>' : '') + tagsSaude(p), b: (c ? '' : zapBtn('chamar-novo', 'Chamar', p.id)) + btn('marcar-novo', 'Marcar horário', c ? 'btn-pri' : 'btn-con', p.id) }); });
  const am = S.d.consultas.filter(c => c.data === AMANHA() && c.status === 'agendada' && !c.lembrado_em);
  if (am.length) T.push({ ico: 'sino', cor: 'lar', t: `${am.length} paciente${am.length > 1 ? 's' : ''} de amanhã sem lembrete`, s: 'Lembrar evita falta. Cada falta é um horário perdido.', b: btn('ir', 'Lembrar agora', 'btn-pri', 'agenda:amanha') });
  orcAbertos().map(o => [o, orcInfo(o)]).filter(([, i]) => i.devida).sort((a, b) => b[0].valor - a[0].valor).forEach(([o, i]) => T.push({ ico: 'dinheiro', cor: 'lar', t: `${esc(pac(o.paciente_id).nome)}: ${esc(o.tratamento)} de ${reais(o.valor)}`, s: `Orçamento parado há ${i.parado} dia${i.parado === 1 ? '' : 's'} · ${['tirar dúvida', 'oferecer parcelamento', 'última chamada'][i.n]}`, b: zapBtn('orc-msg', `Mandar mensagem ${i.etapa}`, o.id) }));
  notasBaixas().forEach(v => T.push({ ico: 'estrela', cor: 'erro', t: `${esc(pac(v.paciente_id).nome)} deu ${v.estrelas} estrela${v.estrelas > 1 ? 's' : ''}`, s: v.comentario ? `"${esc(v.comentario)}"` : 'Sem comentário', b: zapBtn('nota-zap', 'Falar com ela(e)', v.id) + btn('nota-ok', 'Resolvido', 'btn-con', v.id) }));
  const rv = retornosVencidos().filter(p => !ultimoContato(p.id, 'retorno') || ultimoContato(p.id, 'retorno').em.slice(0, 10) < p.proximo_retorno);
  if (rv.length) T.push({ ico: 'relogio', cor: '', t: `${rv.length} paciente${rv.length > 1 ? 's' : ''} com retorno vencido`, s: `Cerca de ${reais(rv.length * valorProc('Limpeza'))} em limpezas esperando uma mensagem.`, b: btn('ir', 'Ver lista', 'btn-con', 'retornos') });
  const pe = pedirEstrela();
  if (pe.length) T.push({ ico: 'estrela', cor: '', t: `${pe.length} pedido${pe.length > 1 ? 's' : ''} de avaliação para mandar`, s: 'Mais estrelas no Google = mais gente de Frutal achando a clínica.', b: btn('ir', 'Pedir avaliações', 'btn-con', 'avaliacoes:pedir') });
  const pp = planoPendente().filter(a => a.dia_venc <= +H().slice(8));
  if (pp.length) T.push({ ico: 'presente', cor: '', t: `${pp.length} mensalidade${pp.length > 1 ? 's' : ''} do ${esc(S.config.plano)} em aberto`, s: `${reais(soma(pp, a => a.valor))} para receber este mês.`, b: btn('ir', 'Ver plano', 'btn-con', 'crescer:plano') });
  return T;
}
function telaInicio() {
  const g = soma(ganhosMes(mesAtual()), x => x.valor), mens = Number(S.config.mensalidade) || 300;
  const oa = orcAbertos(), rv = retornosVencidos().length + parados().length, rs = respondidas();
  const media = rs.length ? (soma(rs, v => v.estrelas) / rs.length) : 0;
  const T = tarefas();
  const hojeC = consultasDia(H());
  return `<div class="kpis">
    <a class="kpi forte" href="#dinheiro"><span class="rot">O sistema trouxe em ${MESES[+mesAtual().slice(5) - 1]}</span><strong>${reais(g)}</strong><small>${g >= mens ? `${(g / mens).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}x o valor do sistema` : `faltam ${reais(mens - g)} para se pagar`}</small></a>
    <a class="kpi" href="#orcamentos"><span class="rot">Orçamentos parados</span><strong>${reais(soma(oa, o => o.valor))}</strong><small>${oa.length} esperando resposta</small></a>
    <a class="kpi" href="#retornos"><span class="rot">Pacientes para chamar</span><strong>${rv}</strong><small>retorno vencido ou sumidos</small></a>
    <a class="kpi" href="#avaliacoes"><span class="rot">Nota da clínica</span><strong>${media ? media.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' ★' : '–'}</strong><small>${rs.length} avaliações</small></a>
  </div>
  <div class="duas">
    <section class="painel"><div class="cab"><h2>Para fazer agora</h2><span class="tag t-lar">${T.length}</span></div>
      <p class="expl">Cada item é dinheiro que pode entrar. Um toque e o WhatsApp abre com a mensagem pronta.</p>
      ${T.length ? T.map(x => `<div class="item"><span class="ico ${x.cor}">${ic(x.ico)}</span><div class="txt"><b>${x.t}</b><span>${x.s}</span>${x.tags ? `<div class="tags">${x.tags}</div>` : ''}</div><div class="bts">${x.b}</div></div>`).join('') : vazio('ok', 'Tudo em dia', 'Nada pendente agora. Bom trabalho!')}
    </section>
    <section class="painel"><div class="cab"><h2>Hoje na agenda</h2><a href="#agenda">Ver agenda</a></div>
      ${hojeC.length ? hojeC.map(c => { const p = pac(c.paciente_id); return `<div class="item clic" data-a="ver-pac" data-id="${p.id}"><span class="hora-p ${c.status === 'feita' ? '' : 'lar'}">${esc(c.hora.slice(0, 5))}</span><div class="txt"><b>${esc(p.nome)}</b><span>${esc(c.motivo)}</span>${tagsSaude(p) ? `<div class="tags">${tagsSaude(p)}</div>` : ''}</div>${statusTag(c)}</div>`; }).join('') : vazio('calendario', 'Nenhum horário hoje', 'Mande o link do site para seus pacientes marcarem.')}
    </section>
  </div>`;
}
const statusTag = c => ({ agendada: '<span class="tag t-info">Agendada</span>', confirmada: '<span class="tag t-ok">Confirmada</span>', feita: '<span class="tag t-neu">Atendido</span>', faltou: '<span class="tag t-erro">Faltou</span>', desmarcou: '<span class="tag t-aviso">Desmarcou</span>' }[c.status] || '');

/* ---------- AGENDA ---------- */
function telaAgenda() {
  const am = consultasDia(AMANHA());
  const sem = S.d.consultas.filter(c => c.data > AMANHA() && c.data <= somaDias(H(), 7) && c.status !== 'desmarcou').sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  const A = abas('agenda', [['hoje', 'Hoje', 0], ['amanha', 'Amanhã', am.filter(c => c.status === 'agendada' && !c.lembrado_em).length], ['semana', 'Próximos 7 dias', 0]], 'hoje');
  const lista = A.at === 'hoje' ? consultasDia(H()) : A.at === 'amanha' ? am : sem;
  const cab = A.at === 'amanha' ? `<p class="expl">Toque em "Lembrar": o WhatsApp abre com a mensagem pronta e você só aperta enviar. Custa zero.</p>` : '';
  return `${A.html}<section class="painel">${cab}${lista.length ? lista.map(cardConsulta).join('') : vazio('calendario', 'Nenhum horário', 'Use o botão "Consulta" para marcar.')}</section>`;
}
function cardConsulta(c) {
  const p = pac(c.paciente_id), dia = c.data, o = ORIGEM_CONSULTA[c.origem];
  let b = '';
  if (dia === H() && ['agendada', 'confirmada'].includes(c.status)) b = btn('atender', 'Atender', 'btn-pri', c.id, 'dente') + btn('faltou', 'Faltou', 'btn-con', c.id);
  else if (dia > H() && ['agendada', 'confirmada'].includes(c.status)) {
    if (dia === AMANHA()) b = (c.lembrado_em ? `<span class="tag t-ok">Lembrado às ${fmtHora(c.lembrado_em)}</span>` : zapBtn('lembrar', 'Lembrar', c.id));
    else b = zapBtn('zap-marcado', 'Mandar confirmação', c.id);
    if (c.status === 'agendada') b += btn('confirmou', 'Confirmou', 'btn-con', c.id, 'ok');
    b += btn('desmarcou', 'Desmarcou', 'btn-con', c.id);
  }
  return `<div class="cons ${c.status === 'feita' ? 'feita' : ''}"><div class="hora">${esc(c.hora)}${dia !== H() && dia !== AMANHA() ? `<small>${fmtDia(dia)}</small>` : ''}</div>
    <div><div class="linha"><b class="clic" data-a="ver-pac" data-id="${p.id}" style="cursor:pointer">${esc(p.nome)}</b>${statusTag(c)}${o ? `<span class="tag t-lar">${o}</span>` : ''}</div>
    <div class="mut" style="font-size:14px">${esc(c.motivo)} · ${fmtZap(p.whatsapp)}</div>${tagsSaude(p) ? `<div class="linha" style="margin-top:6px;gap:6px">${tagsSaude(p)}</div>` : ''}
    ${b ? `<div class="bts">${b}</div>` : ''}</div></div>`;
}

/* ---------- ORÇAMENTOS ---------- */
function telaOrcamentos() {
  const ab = orcAbertos().map(o => [o, orcInfo(o)]);
  const devidos = ab.filter(([, i]) => i.devida), espera = ab.filter(([, i]) => !i.devida);
  const fech = S.d.orcamentos.filter(o => o.status === 'fechou').sort((a, b) => (b.fechado_em || '').localeCompare(a.fechado_em || ''));
  const A = abas('orc', [['abertos', 'Em aberto', devidos.length], ['fechados', 'Fechados', 0], ['perdidos', 'Perdidos', 0]], 'abertos');
  const linha = ([o, i]) => { const p = pac(o.paciente_id); return `<div class="item"><span class="ico ${i.devida ? 'lar' : ''}">${ic('dinheiro')}</span>
    <div class="txt"><b>${esc(p.nome)} · ${esc(o.tratamento)}</b><span>Orçado em ${fmtDia(o.criado_em)} · parado há ${i.parado} dia${i.parado === 1 ? '' : 's'} · ${i.n} mensage${i.n === 1 ? 'm' : 'ns'} enviada${i.n === 1 ? '' : 's'}</span>
    <div class="tags">${i.fim ? '<span class="tag t-aviso">3 mensagens enviadas</span>' : i.devida ? `<span class="tag t-lar">Hora da mensagem ${i.etapa}</span>` : `<span class="tag t-neu">Próxima mensagem em ${fmtDia(i.prox)}</span>`}</div></div>
    <span class="val">${reais(o.valor)}</span>
    <div class="bts">${!i.fim ? (i.devida ? zapBtn('orc-msg', `Mensagem ${i.etapa}`, o.id) : btn('orc-msg', 'Adiantar mensagem', 'btn-con', o.id, 'zap')) : ''}${btn('orc-fechou', 'Fechou', 'btn-pri', o.id, 'ok')}${btn('orc-perdeu', 'Perdeu', 'btn-con', o.id)}</div></div>`; };
  if (A.at === 'abertos') return `${A.html}<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
      <div class="kpi forte"><span class="rot">Dinheiro na mesa</span><strong>${reais(soma(ab, x => x[0].valor))}</strong><small>${ab.length} orçamentos sem resposta</small></div>
      <div class="kpi"><span class="rot">Recuperados este mês</span><strong>${reais(soma(ganhosMes(mesAtual()).filter(g => g.origem === 'orcamento'), g => g.valor))}</strong><small>fechados depois da mensagem</small></div></div>
    <section class="painel"><div class="cab"><h2>Hora de mandar mensagem</h2></div><p class="expl">Mensagem 1 no 3º dia (tirar dúvida), 2 no 10º (parcelamento), 3 no 30º (última chamada). Os textos ficam em Ajustes.</p>
      ${devidos.length ? devidos.sort((a, b) => b[0].valor - a[0].valor).map(linha).join('') : vazio('ok', 'Nenhum orçamento esperando mensagem hoje', 'Quando passar o prazo, ele aparece aqui.')}</section>
    <section class="painel"><div class="cab"><h2>Aguardando o prazo</h2></div>${espera.length ? espera.map(linha).join('') : vazio('dinheiro', 'Nada aqui', 'Orçamentos novos são registrados no pós-consulta.')}</section>`;
  const lst = A.at === 'fechados' ? fech : S.d.orcamentos.filter(o => o.status === 'perdido');
  return `${A.html}<section class="painel">${lst.length ? lst.map(o => `<div class="item"><span class="ico ${A.at === 'fechados' ? 'ok' : ''}">${ic(A.at === 'fechados' ? 'ok' : 'x')}</span><div class="txt"><b>${esc(pac(o.paciente_id).nome)} · ${esc(o.tratamento)}</b><span>${o.fechado_em ? (A.at === 'fechados' ? 'Fechou' : 'Encerrado') + ' em ' + fmtDia(o.fechado_em) : ''} · ${(o.contatos || []).length ? 'depois de ' + o.contatos.length + ' mensagem(ns) do sistema' : 'sem mensagem do sistema'}</span></div><span class="val">${reais(o.valor)}</span>${A.at === 'perdidos' ? `<div class="bts">${btn('orc-reabrir', 'Reabrir', 'btn-con', o.id)}</div>` : ''}</div>`).join('') : vazio('dinheiro', 'Nada aqui ainda', '')}</section>`;
}

/* ---------- RETORNOS ---------- */
function telaRetornos() {
  const rv = retornosVencidos().sort((a, b) => a.proximo_retorno.localeCompare(b.proximo_retorno));
  const prox = S.d.pacientes.filter(p => p.proximo_retorno && p.proximo_retorno > H() && p.proximo_retorno <= somaDias(H(), 30) && !temFutura(p.id)).sort((a, b) => a.proximo_retorno.localeCompare(b.proximo_retorno));
  const pa = parados().sort((a, b) => a.ultima_visita.localeCompare(b.ultima_visita));
  const A = abas('ret', [['vencidos', 'Retorno vencido', rv.length], ['proximos', 'Vencem em 30 dias', 0], ['parados', 'Sumidos há +1 ano', pa.length]], 'vencidos');
  const linha = (p, tipo) => { const c = ultimoContato(p.id, tipo), chamado = c && (tipo !== 'retorno' || c.em.slice(0, 10) >= p.proximo_retorno);
    return `<div class="item"><span class="av">${esc(iniciais(p.nome))}</span><div class="txt"><b class="clic" data-a="ver-pac" data-id="${p.id}" style="cursor:pointer">${esc(p.nome)}</b><span>Última visita ${fmtDia(p.ultima_visita)} · ${tipo === 'reativacao' ? Math.floor(diasEntre(p.ultima_visita, H()) / 30) + ' meses sem vir' : 'retorno ' + (p.proximo_retorno <= H() ? 'venceu em ' : 'vence em ') + fmtDia(p.proximo_retorno)}</span>${chamado ? `<div class="tags"><span class="tag t-ok">Chamado em ${fmtDia(c.em)}</span></div>` : ''}</div>
    <div class="bts">${chamado ? btn('marcar-ret', 'Marcar horário', 'btn-pri', p.id + ':' + tipo) : zapBtn(tipo === 'reativacao' ? 'chamar-reat' : 'chamar-ret', 'Chamar', p.id) + btn('marcar-ret', 'Marcar', 'btn-con', p.id + ':' + tipo)}</div></div>`; };
  const lista = A.at === 'vencidos' ? rv : A.at === 'proximos' ? prox : pa;
  const expl = { vencidos: `Cada limpeza de retorno vale ${reais(valorProc('Limpeza'))}. Chame e, quando a pessoa responder, toque em "Marcar horário".`, proximos: 'Já dá para chamar quem vence logo e garantir a agenda do mês que vem.', parados: 'Pacientes que já confiaram na clínica e sumiram. É o cliente mais barato de trazer de volta.' }[A.at];
  return `${A.html}<section class="painel"><p class="expl" style="margin-top:0">${expl}</p>${lista.length ? lista.map(p => linha(p, A.at === 'parados' ? 'reativacao' : 'retorno')).join('') : vazio('ok', 'Ninguém nesta lista', 'Os retornos são gravados no pós-consulta.')}</section>`;
}

/* ---------- AVALIAÇÕES ---------- */
function telaAvaliacoes() {
  const rs = respondidas(), pe = pedirEstrela(), nb = notasBaixas();
  const media = rs.length ? soma(rs, v => v.estrelas) / rs.length : 0, cinco = rs.filter(v => v.estrelas === 5).length;
  const aguard = S.d.avaliacoes.filter(v => !v.estrelas);
  const A = abas('aval', [['pedir', 'Pedir agora', pe.length], ['baixas', 'Notas baixas', nb.length], ['recebidas', 'Recebidas', 0], ['aguardando', 'Sem resposta', 0]], 'pedir');
  const est = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  let corpo;
  if (A.at === 'pedir') corpo = `<p class="expl" style="margin-top:0">Pacientes atendidos há 2 dias ou mais. O link abre uma página de estrelas e depois leva ao Google.${S.config.link_google ? '' : ' <b style="color:var(--aviso)">Coloque o link do Google em Ajustes.</b>'}</p>` + (pe.length ? pe.map(a => { const p = pac(a.paciente_id); return `<div class="item"><span class="av">${esc(iniciais(p.nome))}</span><div class="txt"><b>${esc(p.nome)}</b><span>${esc(a.procedimento)} em ${fmtDia(a.data)}</span></div><div class="bts">${zapBtn('pedir-estrela', 'Pedir avaliação', a.id)}</div></div>`; }).join('') : vazio('ok', 'Nenhum pedido pendente', 'Depois de cada atendimento, o paciente aparece aqui em 2 dias.'));
  else if (A.at === 'baixas') corpo = nb.length ? nb.map(v => { const p = pac(v.paciente_id); return `<div class="item"><span class="ico erro">${ic('estrela')}</span><div class="txt"><b>${esc(p.nome)} · ${est(v.estrelas)}</b><span>${v.comentario ? '"' + esc(v.comentario) + '"' : 'Sem comentário'} · ${fmtDia(v.respondida_em)}</span></div><div class="bts">${zapBtn('nota-zap', 'Chamar', v.id)}${btn('nota-ok', 'Resolvido', 'btn-con', v.id, 'ok')}</div></div>`; }).join('') : vazio('ok', 'Nenhuma nota baixa para tratar', 'Quando alguém der 3 estrelas ou menos, aparece aqui como tarefa.');
  else if (A.at === 'recebidas') corpo = rs.length ? rs.sort((a, b) => b.respondida_em.localeCompare(a.respondida_em)).map(v => `<div class="item"><span class="ico ${v.estrelas >= 4 ? 'lar' : 'erro'}">${ic('estrela')}</span><div class="txt"><b>${esc(pac(v.paciente_id).nome)} <span style="color:var(--laranja)">${est(v.estrelas)}</span></b><span>${v.comentario ? '"' + esc(v.comentario) + '"' : 'Sem comentário'} · ${fmtDia(v.respondida_em)}</span></div></div>`).join('') : vazio('estrela', 'Nenhuma avaliação ainda', '');
  else corpo = aguard.length ? aguard.map(v => `<div class="item"><span class="av">${esc(iniciais(pac(v.paciente_id).nome))}</span><div class="txt"><b>${esc(pac(v.paciente_id).nome)}</b><span>Pedido em ${fmtDia(v.pedido_em)}</span></div><div class="bts">${btn('copiar-link-estrela', 'Copiar link', 'btn-con', v.id, 'copiar')}</div></div>`).join('') : vazio('ok', 'Todos responderam', '');
  return `<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))"><div class="kpi forte"><span class="rot">Nota média</span><strong>${media ? media.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' ★' : '–'}</strong><small>${rs.length} avaliações</small></div>
    <div class="kpi"><span class="rot">Cinco estrelas</span><strong>${rs.length ? Math.round(cinco / rs.length * 100) : 0}%</strong><small>${cinco} pacientes</small></div>
    <div class="kpi"><span class="rot">Para pedir</span><strong>${pe.length}</strong><small>atendidos há 2+ dias</small></div></div>${A.html}<section class="painel">${corpo}</section>`;
}

/* ---------- PACIENTES ---------- */
function telaPacientes() {
  const q = (S.busca || '').toLowerCase();
  const A = abas('pac', [['todos', 'Todos', 0], ['novos', 'Novos do site', novos().length], ['orc', 'Com orçamento', 0], ['plano', 'No plano', 0]], novos().length ? 'novos' : 'todos');
  let l = S.d.pacientes.slice();
  if (A.at === 'novos') l = novos();
  if (A.at === 'orc') l = l.filter(p => orcAbertos().some(o => o.paciente_id === p.id));
  if (A.at === 'plano') l = l.filter(p => S.d.assinaturas.some(a => a.paciente_id === p.id && a.status === 'ativa'));
  if (q) l = l.filter(p => p.nome.toLowerCase().includes(q) || soDigitos(p.whatsapp).includes(soDigitos(q) || '¬'));
  if (A.at !== 'novos') l.sort((a, b) => a.nome.localeCompare(b.nome));
  return `<label class="campo busca-p">${ic('busca')}<input id="buscaPac" placeholder="Buscar por nome ou WhatsApp" value="${esc(S.busca || '')}" aria-label="Buscar paciente"></label>${A.html}
    <section class="painel">${l.length ? l.map(p => `<div class="item clic" data-a="ver-pac" data-id="${p.id}"><span class="av ${p.status === 'novo' ? 'lar' : ''}">${esc(iniciais(p.nome))}</span><div class="txt"><b>${esc(p.nome)}</b><span>${fmtZap(p.whatsapp)}${p.ultima_visita ? ' · última visita ' + fmtDia(p.ultima_visita) : ''}</span><div class="tags">${p.status === 'novo' ? '<span class="tag t-lar">Novo pelo site</span>' : ''}${tagsSaude(p)}</div></div>${ic('seta')}</div>`).join('') : vazio('pessoa', 'Nenhum paciente encontrado', 'Os pacientes entram sozinhos pelo site da clínica.')}</section>`;
}

/* ---------- CRESCER: indicação, encaixe, plano ---------- */
function telaCrescer() {
  const A = abas('cres', [['indicacao', 'Indicação premiada', 0], ['encaixe', 'Lista de encaixe', S.d.encaixes.length], ['plano', S.config.plano, planoPendente().filter(a => a.dia_venc <= +H().slice(8)).length]], 'indicacao');
  if (A.at === 'indicacao') {
    const rank = S.d.pacientes.map(p => ({ p, n: S.d.pacientes.filter(x => x.indicado_por === p.id) })).filter(x => x.n.length).sort((a, b) => b.n.length - a.n.length);
    return `${A.html}<section class="painel"><div class="cab"><h2>Quem mais traz paciente</h2>${btn('ind-enviar', 'Mandar link de indicação', 'btn-pri', '', 'zap')}</div>
      <p class="expl">Cada paciente tem um link só dele. Quem chega por esse link aparece aqui e o prêmio (${esc(S.config.premio)}) vai para quem indicou.</p>
      ${rank.length ? rank.map(({ p, n }) => `<div class="item"><span class="av lar">${n.length}</span><div class="txt"><b>${esc(p.nome)}</b><span>Indicou: ${n.map(x => esc(primeiroNome(x.nome))).join(', ')}</span></div><div class="bts">${zapBtn('ind-agradecer', 'Agradecer', p.id)}</div></div>`).join('') : vazio('presente', 'Nenhuma indicação ainda', 'Mande o link de indicação para seus pacientes mais fiéis.')}</section>`;
  }
  if (A.at === 'encaixe') return `${A.html}<section class="painel"><div class="cab"><h2>Quem quer vir antes</h2>${btn('enc-add', 'Adicionar', 'btn-pri', '', 'mais')}</div>
      <p class="expl">Quando alguém desmarcar, chame o primeiro da fila. Horário vazio é dinheiro que não volta.</p>
      ${S.d.encaixes.length ? S.d.encaixes.sort((a, b) => a.criado_em.localeCompare(b.criado_em)).map((e, i) => { const p = pac(e.paciente_id); return `<div class="item"><span class="av ${i ? '' : 'lar'}">${i + 1}</span><div class="txt"><b>${esc(p.nome)}</b><span>${esc(e.obs || 'Sem observação')} · na fila desde ${fmtDia(e.criado_em)}${e.chamado_em ? ' · chamado às ' + fmtHora(e.chamado_em) : ''}</span></div><div class="bts">${zapBtn('enc-chamar', 'Oferecer horário', e.id)}${btn('enc-marcar', 'Marcou', 'btn-con', e.id, 'ok')}${btn('enc-tirar', 'Tirar', 'btn-con', e.id)}</div></div>`; }).join('') : vazio('lista', 'Lista vazia', 'Adicione quem pediu para vir antes.')}</section>`;
  const ass = S.d.assinaturas.filter(a => a.status === 'ativa'), m = mesAtual();
  return `${A.html}<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))"><div class="kpi forte"><span class="rot">Receita fixa por mês</span><strong>${reais(soma(ass, a => a.valor))}</strong><small>${ass.length} assinantes</small></div>
    <div class="kpi"><span class="rot">Recebido este mês</span><strong>${reais(soma(ass.filter(a => (a.pagamentos || []).includes(m)), a => a.valor))}</strong><small>pelo Pix da clínica</small></div></div>
    <section class="painel"><div class="cab"><h2>Assinantes do ${esc(S.config.plano)}</h2><div class="linha">${btn('plano-oferecer', 'Oferecer plano', 'btn-con', '', 'zap')}${btn('plano-add', 'Novo assinante', 'btn-pri', '', 'mais')}</div></div>
    <p class="expl">${reaisCent(S.config.plano_valor)} por mês: 2 limpezas por ano, avaliação e desconto nos tratamentos. O pagamento é no Pix da própria clínica, sem taxa.</p>
    ${ass.length ? ass.map(a => { const p = pac(a.paciente_id), pago = (a.pagamentos || []).includes(m), atras = !pago && a.dia_venc < +H().slice(8); return `<div class="item"><span class="av">${esc(iniciais(p.nome))}</span><div class="txt"><b>${esc(p.nome)}</b><span>Vence todo dia ${a.dia_venc} · ${reaisCent(a.valor)}</span><div class="tags">${pago ? '<span class="tag t-ok">Pago este mês</span>' : atras ? '<span class="tag t-erro">Atrasado</span>' : '<span class="tag t-aviso">Pendente</span>'}</div></div><div class="bts">${pago ? '' : zapBtn('plano-cobrar', 'Lembrar Pix', a.id) + btn('plano-pago', 'Marcar pago', 'btn-pri', a.id, 'ok')}${btn('plano-cancelar', 'Cancelar', 'btn-con', a.id)}</div></div>`; }).join('') : vazio('presente', 'Nenhum assinante ainda', 'Ofereça o plano no fim da consulta de limpeza.')}</section>`;
}

/* ---------- DINHEIRO ---------- */
function telaDinheiro() {
  const m = S.mes, G = ganhosMes(m), total = soma(G, g => g.valor), mens = Number(S.config.mensalidade) || 300;
  const [a, mm] = m.split('-').map(Number);
  const porOrigem = Object.keys(ORIGEM).map(k => [k, soma(G.filter(g => g.origem === k), g => g.valor)]).filter(x => x[1]).sort((x, y) => y[1] - x[1]);
  const maxO = Math.max(1, ...porOrigem.map(x => x[1]));
  const meses = [5, 4, 3, 2, 1, 0].map(k => { const d = new Date(a, mm - 1 - k, 1); const id = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; return [id, soma(ganhosMes(id), g => g.valor), MESES[d.getMonth()].slice(0, 3)]; });
  const maxM = Math.max(mens, ...meses.map(x => x[1]));
  const naMesa = soma(orcAbertos(), o => o.valor), retEst = (retornosVencidos().length + parados().length) * valorProc('Limpeza');
  return `<section class="painel"><div class="cab"><h2>O sistema trouxe</h2><div class="mesnav"><button class="btn btn-con btn-pq" data-a="mes" data-id="-1" aria-label="Mês anterior">‹</button><b>${MESES[mm - 1]} ${a}</b><button class="btn btn-con btn-pq" data-a="mes" data-id="1" aria-label="Próximo mês" ${m >= mesAtual() ? 'disabled' : ''}>›</button></div></div>
    <div class="grande">${reais(total)}</div>
    <div class="retorno"><span>O sistema custa <b class="num">${reais(mens)}</b> por mês.</span>${total >= mens ? `<span class="tag t-ok">Pagou ${(total / mens).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes o que custa</span>` : `<span class="tag t-aviso">Faltam ${reais(mens - total)} para se pagar</span>`}</div>
    <div class="medidor" aria-hidden="true"><div style="width:${Math.min(100, total / Math.max(total, mens * 2) * 100)}%"></div></div>
    <p class="mut" style="font-size:13px">Só entra aqui dinheiro ligado a uma ação do sistema: orçamento que fechou depois da mensagem, retorno chamado, horário de encaixe, indicação, paciente novo pelo site e mensalidade do plano.</p></section>
  <div class="duas"><section class="painel"><div class="cab"><h2>De onde veio</h2></div>${porOrigem.length ? porOrigem.map(([k, v]) => `<div class="barra-l"><span>${ORIGEM[k]}</span><div class="b"><div style="width:${v / maxO * 100}%"></div></div><b class="num">${reais(v)}</b></div>`).join('') : vazio('grafico', 'Nada neste mês ainda', 'Use os botões de WhatsApp do painel e os resultados aparecem aqui.')}</section>
  <section class="painel"><div class="cab"><h2>Últimos 6 meses</h2></div><div class="colunas">${meses.map(([id, v, n]) => `<div class="c ${id === m ? 'on' : ''}"><b>${v ? reais(v).replace('R$ ', '') : ''}</b><i style="height:${Math.max(2, v / maxM * 100)}%"></i><em>${n}</em></div>`).join('')}</div></section></div>
  <section class="painel"><div class="cab"><h2>Ainda dá para buscar</h2></div><p class="expl">Estimativa do dinheiro parado hoje.</p>
    <div class="item clic" data-a="ir" data-id="orcamentos"><span class="ico lar">${ic('dinheiro')}</span><div class="txt"><b>Orçamentos sem resposta</b><span>${orcAbertos().length} orçamentos</span></div><span class="val">${reais(naMesa)}</span></div>
    <div class="item clic" data-a="ir" data-id="retornos"><span class="ico lar">${ic('relogio')}</span><div class="txt"><b>Retornos vencidos e sumidos</b><span>${retornosVencidos().length + parados().length} pacientes × uma limpeza</span></div><span class="val">${reais(retEst)}</span></div></section>
  <section class="painel"><div class="cab"><h2>Lançamentos de ${MESES[mm - 1]}</h2></div>${G.length ? G.sort((x, y) => y.data.localeCompare(x.data)).map(g => `<div class="item"><span class="ico ok">${ic('sobe')}</span><div class="txt"><b>${esc(pac(g.paciente_id).nome)}</b><span>${esc(g.descricao)} · ${fmtDia(g.data)}</span></div><span class="val" style="color:var(--ok)">+${reais(g.valor)}</span></div>`).join('') : vazio('grafico', 'Sem lançamentos', '')}</section>`;
}

/* ---------- AJUSTES ---------- */
function telaAjustes() {
  const c = S.config;
  const campo = (k, t, extra = '', dica = '') => `<label class="campo">${t}<input data-cfg="${k}" value="${esc(c[k])}" ${extra}>${dica ? `<small>${dica}</small>` : ''}</label>`;
  const NOMES_MSG = { boasvindas: 'Resposta ao pedido do site', marcado: 'Consulta marcada', lembrete: 'Lembrete de véspera', guia: 'Envio do guia de cuidados', orc1: 'Orçamento: mensagem 1 (3º dia)', orc2: 'Orçamento: mensagem 2 (10º dia)', orc3: 'Orçamento: mensagem 3 (30º dia)', retorno: 'Retorno de 6 meses', reativacao: 'Paciente sumido há +1 ano', estrelas: 'Pedido de avaliação', nota_baixa: 'Resposta à nota baixa', indicacao: 'Link de indicação', encaixe: 'Oferta de horário de encaixe', plano_oferta: 'Oferta do plano mensal', plano_cobranca: 'Lembrete do Pix do plano' };
  return `<section class="painel"><div class="cab"><h2>Clínica</h2></div><div class="g2">
    ${campo('nome', 'Nome da clínica')}${campo('dentista', 'Como o dentista assina', '', 'Como aparece nas mensagens.')}
    ${campo('whatsapp', 'WhatsApp da clínica', 'inputmode="tel"')}${campo('endereco', 'Endereço')}
    ${campo('link_google', 'Link para avaliar no Google', 'placeholder="https://g.page/r/..."', 'No Perfil da Empresa no Google: "Pedir avaliações" e copie o link.')}${campo('pix', 'Chave Pix (para o plano)')}
    ${campo('plano', 'Nome do plano mensal')}${campo('plano_valor', 'Valor do plano por mês (R$)', 'inputmode="decimal"')}
    ${campo('premio', 'Prêmio por indicação')}${campo('mensalidade', 'Valor do sistema por mês (R$)', 'inputmode="decimal"', 'Usado na tela "Dinheiro trazido".')}
    </div><button class="btn btn-pri" data-a="salvar-cfg">${ic('ok')}Salvar</button></section>
  <section class="painel"><div class="cab"><h2>Site da clínica</h2><a href="index.html" target="_blank">Ver o site</a></div><p class="expl">O que o paciente vê no site. Campo vazio não aparece.</p><div class="g2">
    ${campo('cro', 'CRO do responsável técnico', 'placeholder="CRO-MG 00000"', 'O Código de Ética do CFO pede nome e CRO na divulgação.')}${campo('horario', 'Horário de atendimento', 'placeholder="Seg a sex, 8h às 18h · Sáb, 8h às 12h"')}
    ${campo('nota_google', 'Nota no Google', 'inputmode="decimal" placeholder="Ex.: 4,9"', 'Só a nota real do perfil no Google.')}${campo('total_google', 'Quantas avaliações no Google', 'inputmode="numeric"')}
    </div><div class="campo">Dias de atendimento<div class="opcoes">${SEMANA.map((d, i) => `<label><input type="checkbox" data-dia="${i}" ${(c.dias || []).includes(i) ? 'checked' : ''}><span>${d[0].toUpperCase() + d.slice(1, 3)}</span></label>`).join('')}</div></div>
    <label class="campo">Sobre a clínica e o dentista<textarea data-cfg="sobre" placeholder="Quem atende, há quanto tempo, o que a clínica faz de melhor.">${esc(c.sobre)}</textarea></label>
    <button class="btn btn-pri" data-a="salvar-cfg">${ic('ok')}Salvar</button></section>
  <section class="painel"><div class="cab"><h2>Procedimentos e valores</h2>${btn('proc-add', 'Adicionar', 'btn-con', '', 'mais')}</div><p class="expl">Valor médio de cada procedimento. Usado para somar o dinheiro trazido. Valores de exemplo: ajuste para os da clínica.</p>
    <div id="procs">${Object.entries(c.procedimentos).map(([n, v]) => `<div class="linha proc" style="margin-bottom:8px"><input class="pn" value="${esc(n)}" aria-label="Procedimento" style="flex:2 1 160px;font:inherit;font-size:16px;padding:10px 12px;border-radius:8px;border:1.5px solid var(--g600);background:var(--grafite);color:var(--creme)"><input class="pv" value="${esc(v)}" inputmode="decimal" aria-label="Valor" style="flex:1 1 90px;font:inherit;font-size:16px;padding:10px 12px;border-radius:8px;border:1.5px solid var(--g600);background:var(--grafite);color:var(--creme)"><button class="btn btn-con btn-pq" data-a="proc-del" aria-label="Remover">${ic('x')}</button></div>`).join('')}</div>
    <button class="btn btn-pri" data-a="salvar-procs">${ic('ok')}Salvar valores</button></section>
  <section class="painel"><div class="cab"><h2>Guias de cuidados</h2></div><p class="expl">Saem pelo WhatsApp depois do atendimento, com o nome do paciente. <b style="color:var(--aviso)">O dentista precisa revisar estes textos antes de usar.</b> Sem guia, o botão não aparece.</p>
    ${Object.keys(c.procedimentos).map(n => `<label class="campo">${esc(n)}<textarea data-guia="${esc(n)}">${esc(c.guias[n] || '')}</textarea></label>`).join('')}
    <button class="btn btn-pri" data-a="salvar-guias">${ic('ok')}Salvar guias</button></section>
  <section class="painel"><div class="cab"><h2>Mensagens do WhatsApp</h2></div><p class="expl">Palavras entre chaves são trocadas sozinhas: {nome}, {clinica}, {dentista}, {data}, {hora}, {tratamento}, {link}, {premio}, {plano}, {valor}, {pix}, {dia}.</p>
    ${Object.keys(NOMES_MSG).map(k => `<label class="campo">${NOMES_MSG[k]}<textarea data-msg="${k}">${esc(c.mensagens[k])}</textarea></label>`).join('')}
    <button class="btn btn-pri" data-a="salvar-msgs">${ic('ok')}Salvar mensagens</button></section>
  <section class="painel"><div class="cab"><h2>Dados</h2></div>
    <p class="expl">Lei Geral de Proteção de Dados: o sistema guarda só nome, WhatsApp e respostas de saúde, com autorização do paciente. Para apagar um paciente, abra a ficha dele e toque em "Apagar dados".</p>
    <div class="linha">${btn('backup', 'Copiar cópia de segurança', 'btn-con', '', 'copiar')}${DB.modo === 'local' ? btn('zerar', 'Apagar todos os dados deste navegador', 'btn-perigo', '', 'lixo') : btn('sair', 'Sair', 'btn-con', '', 'sair')}</div></section>`;
}

/* ---------- MODAIS ---------- */
let aoFechar = null;
function abrirModal(html, depois) { $('modal').innerHTML = `<button class="fechar" data-a="fechar" aria-label="Fechar">${ic('x')}</button>${html}`; $('fundo').classList.add('on'); aoFechar = null; if (depois) depois($('modal')); const f = $('modal').querySelector('input:not([type=checkbox]):not([type=radio]),select,textarea'); if (f && innerWidth > 820) f.focus(); }
function fecharModal() { $('fundo').classList.remove('on'); $('modal').innerHTML = ''; if (aoFechar) { const f = aoFechar; aoFechar = null; f(); } }
function confirmar(titulo, texto, ok, rotulo = 'Confirmar', perigo) { abrirModal(`<h3>${titulo}</h3><p class="sub">${texto}</p><div class="rodape-m">${btn('fechar', 'Voltar')}<button class="btn ${perigo ? 'btn-perigo' : 'btn-pri'}" id="mOk">${rotulo}</button></div>`, m => m.querySelector('#mOk').onclick = () => { fecharModal(); ok(); }); }
const opcoesProc = sel => Object.keys(S.config.procedimentos).map(n => `<option ${n === sel ? 'selected' : ''}>${esc(n)}</option>`).join('');

// Escolher paciente (busca) ou cadastrar na hora
function seletorPaciente(pid) {
  return `<div class="bloco" id="selPac"><span class="rot">Paciente</span>${pid ? `<div class="linha"><span class="av">${esc(iniciais(pac(pid).nome))}</span><b>${esc(pac(pid).nome)}</b></div><input type="hidden" id="mPid" value="${pid}">` :
    `<input type="hidden" id="mPid"><label class="campo busca-p" style="margin:0">${ic('busca')}<input id="mBusca" placeholder="Buscar paciente ou digitar nome novo" aria-label="Paciente" autocomplete="off"></label><div class="res-busca" id="mRes"></div>
     <div id="mNovo" hidden><label class="campo" style="margin-top:12px">WhatsApp do paciente novo<input id="mZap" inputmode="tel" placeholder="(34) 99999-9999"></label></div>`}</div>`;
}
function ligarSeletor(m) {
  const b = m.querySelector('#mBusca'); if (!b) return;
  const mostrar = () => { const q = b.value.trim().toLowerCase(); m.querySelector('#mPid').value = '';
    const l = q ? S.d.pacientes.filter(p => p.nome.toLowerCase().includes(q)).slice(0, 6) : [];
    m.querySelector('#mRes').innerHTML = l.map(p => `<button type="button" data-pid="${p.id}"><span class="av">${esc(iniciais(p.nome))}</span>${esc(p.nome)}<span>${fmtZap(p.whatsapp)}</span></button>`).join('') + (q.length > 2 ? `<button type="button" data-pid="novo">${ic('mais')} Cadastrar "${esc(b.value.trim())}"</button>` : '');
    m.querySelector('#mNovo').hidden = true; };
  b.addEventListener('input', mostrar);
  m.querySelector('#mRes').addEventListener('click', e => { const x = e.target.closest('button'); if (!x) return; m.querySelectorAll('#mRes button').forEach(y => y.classList.toggle('on', y === x));
    if (x.dataset.pid === 'novo') { m.querySelector('#mPid').value = 'novo'; m.querySelector('#mNovo').hidden = false; m.querySelector('#mZap').focus(); }
    else { m.querySelector('#mPid').value = x.dataset.pid; b.value = pac(x.dataset.pid).nome; m.querySelector('#mRes').innerHTML = ''; m.querySelector('#mNovo').hidden = true; } });
}
async function pegarPaciente(m) {
  const v = m.querySelector('#mPid').value;
  if (v && v !== 'novo') return pac(v);
  if (v === 'novo') { const z = m.querySelector('#mZap').value; if (!zapValido(z)) { toast('Confira o WhatsApp, com DDD.'); return null; }
    const ja = S.d.pacientes.find(p => zapNumero(p.whatsapp) === zapNumero(z)); if (ja) return ja;
    return add('pacientes', { id: novoId(), nome: m.querySelector('#mBusca').value.trim(), whatsapp: zapNumero(z), saude: {}, pedido: null, status: 'ativo', origem: 'manual', indicado_por: null, consentimento_em: null, proximo_retorno: null, ultima_visita: null, obs: '', criado_em: agoraISO() }); }
  toast('Escolha o paciente.'); return null;
}

function modalConsulta(pid, origem, motivo) {
  const p = pid ? pac(pid) : null;
  abrirModal(`<h3>Marcar consulta</h3><p class="sub">${origem && ORIGEM_CONSULTA[origem] ? 'Origem: ' + ORIGEM_CONSULTA[origem] + '. Quando o paciente for atendido, o valor entra em "Dinheiro trazido".' : 'Escolha o paciente, o dia e a hora.'}</p>
    ${seletorPaciente(pid)}
    <div class="g2"><label class="campo">Dia<input type="date" id="mDia" value="${p && p.pedido && p.pedido.dia && p.pedido.dia >= H() ? p.pedido.dia : AMANHA()}" min="${H()}"></label><label class="campo">Hora<input type="time" id="mHora" value="09:00" step="900"></label></div>
    <label class="campo">Motivo<select id="mMotivo">${opcoesProc(motivo && S.config.procedimentos[motivo] !== undefined ? motivo : (p && p.pedido && Object.keys(S.config.procedimentos).find(n => n.startsWith(p.pedido.motivo.split(' ')[0]))) || 'Avaliação')}</select></label>
    <label class="chave-l"><input type="checkbox" id="mAvisar" checked>Mandar a confirmação no WhatsApp agora</label>
    <div class="rodape-m">${btn('fechar', 'Cancelar')}<button class="btn btn-pri" id="mOk">${ic('ok')}Marcar</button></div>`, m => {
    ligarSeletor(m);
    m.querySelector('#mOk').onclick = async () => {
      const pa = await pegarPaciente(m); if (!pa) return;
      const dia = m.querySelector('#mDia').value, hora = m.querySelector('#mHora').value;
      if (!dia || !hora) { toast('Escolha dia e hora.'); return; }
      const c = await add('consultas', { id: novoId(), paciente_id: pa.id, data: dia, hora, motivo: m.querySelector('#mMotivo').value, status: 'agendada', origem: origem || (pa.status === 'novo' ? (pa.indicado_por ? 'indicacao' : 'site') : 'agenda'), lembrado_em: null, criado_em: agoraISO() });
      if (pa.status === 'novo') await upd('pacientes', pa.id, { status: 'ativo' });
      if (m.querySelector('#mAvisar').checked) abrirZap(pa.whatsapp, msg('marcado', pa, { data: fmtDiaLongo(dia), hora }));
      fecharModal(); moldura(); toast(`Consulta marcada: ${fmtDia(dia)} às ${hora}`);
    };
  });
}

function modalAtender(c) {
  const p = pac(c.paciente_id), proc = S.config.procedimentos[c.motivo] !== undefined ? c.motivo : 'Avaliação';
  abrirModal(`<h3>Pós-consulta</h3><p class="sub">${esc(p.nome)} · 3 toques e pronto.</p>
    ${tagsSaude(p) ? `<div class="linha" style="gap:6px;margin-bottom:14px">${tagsSaude(p)}</div>` : ''}
    <label class="campo">1. O que foi feito<select id="aProc">${opcoesProc(proc)}</select></label>
    <div class="campo">2. Próximo retorno<div class="opcoes" id="aRet">${[['3', 'Em 3 meses'], ['6', 'Em 6 meses'], ['12', 'Em 1 ano'], ['0', 'Sem retorno']].map(([v, t]) => `<label><input type="radio" name="ret" value="${v}" ${v === '6' ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
    <label class="chave-l"><input type="checkbox" id="aOrc">3. Passei orçamento de outro tratamento</label>
    <div id="aOrcCampos" hidden class="bloco"><div class="g2"><label class="campo">Tratamento<select id="aTrat">${opcoesProc('Implante')}</select></label><label class="campo">Valor (R$)<input id="aValor" inputmode="decimal" value="${valorProc('Implante')}"></label></div><p class="dica">O sistema te lembra de chamar no 3º, 10º e 30º dia.</p></div>
    <label class="campo">Observação (opcional)<input id="aObs" placeholder="Ex.: voltar se doer"></label>
    <label class="chave-l" id="aGuiaL"><input type="checkbox" id="aGuia" checked>Mandar o guia de cuidados no WhatsApp</label>
    <div class="rodape-m">${btn('fechar', 'Cancelar')}<button class="btn btn-pri" id="mOk">${ic('ok')}Salvar atendimento</button></div>`, m => {
    const guiaVis = () => { const g = S.config.guias[m.querySelector('#aProc').value]; m.querySelector('#aGuiaL').hidden = !g; };
    guiaVis(); m.querySelector('#aProc').onchange = guiaVis;
    m.querySelector('#aOrc').onchange = e => m.querySelector('#aOrcCampos').hidden = !e.target.checked;
    m.querySelector('#aTrat').onchange = e => m.querySelector('#aValor').value = valorProc(e.target.value);
    m.querySelector('#mOk').onclick = async () => {
      const procF = m.querySelector('#aProc').value, meses = +m.querySelector('input[name=ret]:checked').value;
      const ret = meses ? somaMeses(H(), meses) : null;
      const a = await add('atendimentos', { id: novoId(), paciente_id: p.id, consulta_id: c.id, data: H(), procedimento: procF, observacao: m.querySelector('#aObs').value.trim(), proximo_retorno: ret, guia_enviada_em: null, criado_em: agoraISO() });
      await upd('consultas', c.id, { status: 'feita' });
      const primeira = !S.d.atendimentos.some(x => x.paciente_id === p.id && x.id !== a.id);
      await upd('pacientes', p.id, { ultima_visita: H(), proximo_retorno: ret, status: 'ativo' });
      let ganhou = 0;
      if (CONTA_GANHO.includes(c.origem)) { ganhou = valorProc(procF); await ganho(p.id, c.origem, `${procF} (${ORIGEM[c.origem].toLowerCase()})`, ganhou, c.id); }
      else if (p.indicado_por && primeira) { ganhou = valorProc(procF); await ganho(p.id, 'indicacao', `${procF} (indicado por ${primeiroNome(pac(p.indicado_por).nome)})`, ganhou, c.id); }
      if (m.querySelector('#aOrc').checked) { const v = Number(String(m.querySelector('#aValor').value).replace(/\./g, '').replace(',', '.')) || 0; await add('orcamentos', { id: novoId(), paciente_id: p.id, tratamento: m.querySelector('#aTrat').value, valor: v, status: 'aberto', contatos: [], fechado_em: null, criado_em: agoraISO() }); }
      const guia = S.config.guias[procF];
      if (guia && m.querySelector('#aGuia').checked) { abrirZap(p.whatsapp, msg('guia', p, { procedimento: procF.toLowerCase(), guia })); await upd('atendimentos', a.id, { guia_enviada_em: agoraISO() }); }
      fecharModal(); moldura(); toast(ganhou ? `Atendimento salvo. +${reais(ganhou)} no dinheiro trazido` : 'Atendimento salvo');
    };
  });
}

function modalPaciente(id) {
  const p = pac(id), at = S.d.atendimentos.filter(a => a.paciente_id === id).sort((a, b) => b.data.localeCompare(a.data));
  const orc = S.d.orcamentos.filter(o => o.paciente_id === id), cons = S.d.consultas.filter(c => c.paciente_id === id && c.data >= H() && ['agendada', 'confirmada'].includes(c.status));
  const ind = S.d.pacientes.filter(x => x.indicado_por === id), assin = S.d.assinaturas.find(a => a.paciente_id === id && a.status === 'ativa');
  const s = p.saude || {};
  abrirModal(`<div class="linha" style="margin-bottom:14px"><span class="av lar" style="width:48px;height:48px;font-size:16px">${esc(iniciais(p.nome))}</span><div><h3 style="margin:0">${esc(p.nome)}</h3><span class="mut">${fmtZap(p.whatsapp)}${p.status === 'novo' ? ' · novo pelo site' : ''}</span></div></div>
    <div class="linha" style="margin-bottom:16px">${zapBtn('zap-livre', 'WhatsApp', id)}${btn('marcar-pac', 'Marcar consulta', 'btn-pri', id, 'calendario')}</div>
    ${p.pedido && p.status === 'novo' ? `<div class="aviso a-info">${ic('pessoa')}<div><b>Pedido pelo site em ${fmtDia(p.pedido.em)}${urg(p) ? ' · com dor' : ''}</b>${esc(p.pedido.motivo)} · ${esc(quandoTexto(p.pedido))}</div></div>` : ''}
    <div class="bloco"><span class="rot">Saúde</span>${PERGUNTAS_SAUDE.map(([k, t]) => `<div class="linha" style="justify-content:space-between;font-size:14px;padding:3px 0"><span class="mut">${t}</span><b style="color:${s[k] ? 'var(--aviso)' : 'var(--g400)'}">${s[k] ? 'Sim' + (s[k + '_qual'] ? ': ' + esc(s[k + '_qual']) : '') : 'Não'}</b></div>`).join('')}</div>
    ${cons.length ? `<div class="bloco"><span class="rot">Próximas consultas</span>${cons.map(c => `<div>${fmtDiaLongo(c.data)} às ${esc(c.hora)} · ${esc(c.motivo)}</div>`).join('')}</div>` : ''}
    <div class="bloco"><span class="rot">Histórico</span>${at.length ? at.map(a => `<div style="font-size:14px;padding:3px 0">${fmtDia(a.data)} · <b>${esc(a.procedimento)}</b>${a.observacao ? ' · ' + esc(a.observacao) : ''}</div>`).join('') : '<span class="mut">Ainda não foi atendido.</span>'}
      ${p.proximo_retorno ? `<div class="mut" style="font-size:13px;margin-top:6px">Próximo retorno: ${fmtDia(p.proximo_retorno)}</div>` : ''}</div>
    ${orc.length ? `<div class="bloco"><span class="rot">Orçamentos</span>${orc.map(o => `<div class="linha" style="justify-content:space-between;font-size:14px"><span>${esc(o.tratamento)} · ${reais(o.valor)}</span><span class="tag ${o.status === 'fechou' ? 't-ok' : o.status === 'perdido' ? 't-neu' : 't-lar'}">${{ aberto: 'Em aberto', fechou: 'Fechou', perdido: 'Perdido' }[o.status]}</span></div>`).join('')}</div>` : ''}
    <div class="bloco"><span class="rot">Crescer com este paciente</span><div class="linha">${btn('ind-um', 'Mandar link de indicação', 'btn-con', id, 'presente')}${assin ? '<span class="tag t-ok">No ' + esc(S.config.plano) + '</span>' : btn('plano-oferecer-um', 'Oferecer plano', 'btn-con', id, 'zap')}${btn('enc-add-um', 'Pôr na lista de encaixe', 'btn-con', id, 'lista')}</div>
      ${ind.length ? `<p class="mut" style="font-size:13px;margin-top:8px">Já indicou: ${ind.map(x => esc(primeiroNome(x.nome))).join(', ')}</p>` : ''}${p.indicado_por ? `<p class="mut" style="font-size:13px;margin-top:8px">Veio indicado por ${esc(pac(p.indicado_por).nome)}</p>` : ''}</div>
    <div class="rodape-m" style="justify-content:space-between">${btn('apagar-pac', 'Apagar dados', 'btn-perigo', id, 'lixo')}${btn('fechar', 'Fechar')}</div>`);
}

function modalNovoPaciente() {
  abrirModal(`<h3>Novo paciente</h3><p class="sub">Normalmente o paciente entra sozinho pelo site. Use aqui para quem ligou ou chegou na recepção.</p>
    <label class="campo">Nome<input id="nNome" autocomplete="off"></label><label class="campo">WhatsApp<input id="nZap" inputmode="tel" placeholder="(34) 99999-9999"></label>
    <div class="campo">Saúde<div class="opcoes">${PERGUNTAS_SAUDE.map(([k, t]) => `<label><input type="checkbox" value="${k}"><span>${t.replace('?', '')}</span></label>`).join('')}</div></div>
    <div class="rodape-m">${btn('fechar', 'Cancelar')}<button class="btn btn-pri" id="mOk">${ic('ok')}Salvar</button></div>`, m => {
    m.querySelector('#mOk').onclick = async () => {
      const nome = m.querySelector('#nNome').value.trim(), z = m.querySelector('#nZap').value;
      if (nome.length < 2 || !zapValido(z)) { toast('Preencha nome e WhatsApp com DDD.'); return; }
      if (S.d.pacientes.some(p => zapNumero(p.whatsapp) === zapNumero(z))) { toast('Já existe paciente com esse WhatsApp.'); return; }
      const saude = {}; m.querySelectorAll('.opcoes input:checked').forEach(i => saude[i.value] = true);
      const p = await add('pacientes', { id: novoId(), nome, whatsapp: zapNumero(z), saude, pedido: null, status: 'ativo', origem: 'manual', indicado_por: null, consentimento_em: agoraISO(), proximo_retorno: null, ultima_visita: null, obs: '', criado_em: agoraISO() });
      fecharModal(); moldura(); toast('Paciente salvo', { texto: 'Marcar consulta', fn: () => modalConsulta(p.id) });
    };
  });
}

function modalEscolherPaciente(titulo, sub, acao) {
  abrirModal(`<h3>${titulo}</h3><p class="sub">${sub}</p>${seletorPaciente(null)}<div class="rodape-m">${btn('fechar', 'Cancelar')}<button class="btn btn-pri" id="mOk">Continuar</button></div>`, m => {
    ligarSeletor(m); m.querySelector('#mOk').onclick = async () => { const p = await pegarPaciente(m); if (!p) return; fecharModal(); acao(p); };
  });
}

/* ---------- AÇÕES (um clique) ---------- */
const linkIndicacao = p => `${baseURL()}index.html?indica=${p.id}`;
const linkEstrela = v => `${baseURL()}avaliar.html?t=${v.token}`;
async function enviarIndicacao(p) { await contato(p.id, 'indicacao'); abrirZap(p.whatsapp, msg('indicacao', p, { link: linkIndicacao(p) })); toast('Link de indicação enviado'); }
function oferecerPlano(p) { contato(p.id, 'plano_oferta'); abrirZap(p.whatsapp, msg('plano_oferta', p)); }
function addEncaixe(p) {
  abrirModal(`<h3>Lista de encaixe</h3><p class="sub">${esc(p.nome)} quer vir antes.</p><label class="campo">Observação<input id="eObs" placeholder="Ex.: só depois das 17h"></label><div class="rodape-m">${btn('fechar', 'Cancelar')}<button class="btn btn-pri" id="mOk">Adicionar</button></div>`, m => {
    m.querySelector('#mOk').onclick = async () => { await add('encaixes', { id: novoId(), paciente_id: p.id, obs: m.querySelector('#eObs').value.trim(), chamado_em: null, criado_em: agoraISO() }); fecharModal(); moldura(); toast('Na lista de encaixe'); };
  });
}
function sugerirEncaixe(c) {
  if (!S.d.encaixes.length) return;
  setTimeout(() => toast(`Horário livre ${fmtDia(c.data)} às ${c.hora}`, { texto: 'Chamar da lista de encaixe', fn: () => { S.aba.cres = 'encaixe'; S.vago = { data: c.data, hora: c.hora }; location.hash = 'crescer'; } }), 300);
}

const ACOES = {
  fechar: () => fecharModal(),
  aba: (id, el) => { S.aba[el.dataset.k] = id; render(); },
  ir: id => { const [s, a] = id.split(':'); if (a) S.aba[{ agenda: 'agenda', avaliacoes: 'aval', crescer: 'cres' }[s]] = a; if (location.hash === '#' + s) render(); else location.hash = s; },
  mais: () => abrirModal(`<h3>Menu</h3><div class="folha">${SECOES.map(([id, t, i]) => `<a href="#${id}" data-a="fechar">${ic(i)}${t}${contagem(id) ? `<span class="tag t-lar" style="margin-left:auto">${contagem(id)}</span>` : ''}</a>`).join('')}</div>`),
  'nova-cons': () => modalConsulta(),
  'novo-pac': () => modalNovoPaciente(),
  'ver-pac': id => modalPaciente(id),
  'marcar-pac': id => modalConsulta(id),
  'zap-livre': id => abrirZap(pac(id).whatsapp, `Oi, ${primeiroNome(pac(id).nome)}! `),
  'chamar-novo': async id => { const p = pac(id); await contato(id, 'boasvindas'); abrirZap(p.whatsapp, msg('boasvindas', p, { motivo: p.pedido ? p.pedido.motivo.toLowerCase() : 'consulta', periodo: p.pedido ? p.pedido.periodo : '', quando: quandoTexto(p.pedido) || 'consulta' })); render(); },
  'marcar-novo': id => modalConsulta(id, pac(id).indicado_por ? 'indicacao' : 'site'),
  lembrar: async id => { const c = S.d.consultas.find(x => x.id === id), p = pac(c.paciente_id); abrirZap(p.whatsapp, msg('lembrete', p, { data: fmtDiaLongo(c.data), hora: c.hora })); await upd('consultas', id, { lembrado_em: agoraISO() }); moldura(); },
  'zap-marcado': id => { const c = S.d.consultas.find(x => x.id === id), p = pac(c.paciente_id); abrirZap(p.whatsapp, msg('marcado', p, { data: fmtDiaLongo(c.data), hora: c.hora })); },
  confirmou: async id => { await upd('consultas', id, { status: 'confirmada' }); render(); toast('Confirmada'); },
  desmarcou: id => confirmar('Paciente desmarcou?', 'O horário fica livre para encaixe.', async () => { const c = S.d.consultas.find(x => x.id === id); await upd('consultas', id, { status: 'desmarcou' }); moldura(); sugerirEncaixe(c); }, 'Desmarcar'),
  faltou: id => confirmar('Marcar falta?', 'Fica registrado na ficha do paciente.', async () => { await upd('consultas', id, { status: 'faltou' }); moldura(); toast('Falta registrada'); }, 'Marcar falta'),
  atender: id => modalAtender(S.d.consultas.find(x => x.id === id)),
  'orc-msg': async id => { const o = S.d.orcamentos.find(x => x.id === id), i = orcInfo(o), p = pac(o.paciente_id); if (i.fim) return; abrirZap(p.whatsapp, msg('orc' + i.etapa, p, { tratamento: o.tratamento.toLowerCase(), valor: reais(o.valor) })); await upd('orcamentos', id, { contatos: [...(o.contatos || []), { etapa: i.etapa, em: agoraISO() }] }); moldura(); },
  'orc-fechou': id => { const o = S.d.orcamentos.find(x => x.id === id), n = (o.contatos || []).length;
    confirmar('Fechou o tratamento?', n ? `${esc(o.tratamento)} de ${reais(o.valor)} entra em "Dinheiro trazido": fechou depois de ${n} mensagem(ns) do sistema.` : 'Fechou antes de qualquer mensagem do sistema, então não conta como dinheiro trazido pelo sistema.', async () => {
      await upd('orcamentos', id, { status: 'fechou', fechado_em: H() }); if (n) await ganho(o.paciente_id, 'orcamento', `${o.tratamento} (orçamento recuperado)`, o.valor, o.id);
      moldura(); toast(n ? `+${reais(o.valor)} no dinheiro trazido` : 'Orçamento fechado', { texto: 'Marcar início', fn: () => modalConsulta(o.paciente_id, 'orcamento', o.tratamento) }); }, 'Fechou'); },
  'orc-perdeu': id => confirmar('Paciente desistiu?', 'O orçamento sai da lista. Dá para reabrir depois.', async () => { await upd('orcamentos', id, { status: 'perdido', fechado_em: H() }); moldura(); }, 'Desistiu'),
  'orc-reabrir': async id => { await upd('orcamentos', id, { status: 'aberto', fechado_em: null }); moldura(); toast('Orçamento reaberto'); },
  'chamar-ret': async id => { const p = pac(id); abrirZap(p.whatsapp, msg('retorno', p)); await contato(id, 'retorno'); moldura(); },
  'chamar-reat': async id => { const p = pac(id); abrirZap(p.whatsapp, msg('reativacao', p)); await contato(id, 'reativacao'); moldura(); },
  'marcar-ret': id => { const [pid, tipo] = id.split(':'); modalConsulta(pid, tipo, 'Limpeza'); },
  'pedir-estrela': async id => { const a = S.d.atendimentos.find(x => x.id === id), p = pac(a.paciente_id);
    const v = await add('avaliacoes', { id: novoId(), paciente_id: p.id, atendimento_id: a.id, token: novoToken(), pedido_em: agoraISO(), estrelas: null, comentario: '', respondida_em: null, tratada: false });
    abrirZap(p.whatsapp, msg('estrelas', p, { link: linkEstrela(v) })); moldura(); },
  'copiar-link-estrela': id => copiar(linkEstrela(S.d.avaliacoes.find(x => x.id === id))),
  'nota-zap': id => { const v = S.d.avaliacoes.find(x => x.id === id), p = pac(v.paciente_id); abrirZap(p.whatsapp, msg('nota_baixa', p)); },
  'nota-ok': async id => { await upd('avaliacoes', id, { tratada: true }); moldura(); toast('Marcado como resolvido'); },
  'ind-enviar': () => modalEscolherPaciente('Mandar link de indicação', 'Escolha um paciente satisfeito. Ele recebe um link só dele.', enviarIndicacao),
  'ind-um': id => enviarIndicacao(pac(id)),
  'ind-agradecer': id => { const p = pac(id); abrirZap(p.whatsapp, `Oi, ${primeiroNome(p.nome)}! Muito obrigado por indicar a ${S.config.nome}. Seu prêmio (${S.config.premio}) está garantido. Quando quiser usar, é só marcar!`); },
  'enc-add': () => modalEscolherPaciente('Lista de encaixe', 'Quem quer vir antes se abrir um horário?', addEncaixe),
  'enc-add-um': id => addEncaixe(pac(id)),
  'enc-chamar': id => { const e = S.d.encaixes.find(x => x.id === id), p = pac(e.paciente_id), vg = S.vago || { data: AMANHA(), hora: '09:00' };
    abrirModal(`<h3>Oferecer horário</h3><p class="sub">Para ${esc(p.nome)}</p><div class="g2"><label class="campo">Dia<input type="date" id="vDia" value="${vg.data}" min="${H()}"></label><label class="campo">Hora<input type="time" id="vHora" value="${vg.hora}"></label></div><div class="rodape-m">${btn('fechar', 'Cancelar')}<button class="btn btn-zap" id="mOk">${ic('zap')}Mandar no WhatsApp</button></div>`, m => {
      m.querySelector('#mOk').onclick = async () => { const d = m.querySelector('#vDia').value, h = m.querySelector('#vHora').value; abrirZap(p.whatsapp, msg('encaixe', p, { data: fmtDiaLongo(d), hora: h })); S.vago = { data: d, hora: h }; await upd('encaixes', id, { chamado_em: agoraISO() }); fecharModal(); render(); }; }); },
  'enc-marcar': async id => { const e = S.d.encaixes.find(x => x.id === id); await del('encaixes', id); modalConsulta(e.paciente_id, 'encaixe'); if (S.vago) setTimeout(() => { const m = $('modal'); if (m.querySelector('#mDia')) { m.querySelector('#mDia').value = S.vago.data; m.querySelector('#mHora').value = S.vago.hora; } }, 0); },
  'enc-tirar': async id => { await del('encaixes', id); moldura(); },
  'plano-oferecer': () => modalEscolherPaciente('Oferecer plano mensal', 'Ótimo para quem acabou de fazer limpeza.', oferecerPlano),
  'plano-oferecer-um': id => oferecerPlano(pac(id)),
  'plano-add': () => modalEscolherPaciente('Novo assinante', `${esc(S.config.plano)} · ${reaisCent(S.config.plano_valor)} por mês`, p => {
    abrirModal(`<h3>Novo assinante</h3><p class="sub">${esc(p.nome)}</p><div class="g2"><label class="campo">Valor por mês (R$)<input id="pVal" inputmode="decimal" value="${S.config.plano_valor}"></label><label class="campo">Dia do vencimento<input id="pDia" type="number" min="1" max="28" value="${Math.min(28, +H().slice(8))}"></label></div><label class="chave-l"><input type="checkbox" id="pPago" checked>Já pagou este mês</label><div class="rodape-m">${btn('fechar', 'Cancelar')}<button class="btn btn-pri" id="mOk">Salvar</button></div>`, m => {
      m.querySelector('#mOk').onclick = async () => { const v = Number(String(m.querySelector('#pVal').value).replace(',', '.')) || 0, pago = m.querySelector('#pPago').checked;
        const a = await add('assinaturas', { id: novoId(), paciente_id: p.id, valor: v, dia_venc: Math.max(1, Math.min(28, +m.querySelector('#pDia').value || 10)), status: 'ativa', pagamentos: pago ? [mesAtual()] : [], inicio: H(), criado_em: agoraISO() });
        if (pago) await ganho(p.id, 'plano', `Mensalidade do ${S.config.plano}`, v, a.id); fecharModal(); moldura(); toast('Assinante cadastrado'); }; }); }),
  'plano-cobrar': id => { const a = S.d.assinaturas.find(x => x.id === id), p = pac(a.paciente_id); abrirZap(p.whatsapp, msg('plano_cobranca', p, { valor: reaisCent(a.valor), dia: a.dia_venc })); },
  'plano-pago': async id => { const a = S.d.assinaturas.find(x => x.id === id); await upd('assinaturas', id, { pagamentos: [...(a.pagamentos || []), mesAtual()] }); await ganho(a.paciente_id, 'plano', `Mensalidade do ${S.config.plano}`, a.valor, a.id); moldura(); toast(`+${reais(a.valor)} no dinheiro trazido`); },
  'plano-cancelar': id => confirmar('Cancelar assinatura?', 'O paciente sai do plano mensal.', async () => { await upd('assinaturas', id, { status: 'cancelada' }); moldura(); }, 'Cancelar assinatura', true),
  'apagar-pac': id => confirmar('Apagar todos os dados deste paciente?', 'Ficha, saúde, consultas, orçamentos e avaliações. Isso não pode ser desfeito.', async () => {
    for (const t of ['consultas', 'atendimentos', 'orcamentos', 'avaliacoes', 'assinaturas', 'encaixes', 'contatos', 'ganhos']) for (const x of S.d[t].filter(x => x.paciente_id === id)) await del(t, x.id);
    for (const x of S.d.pacientes.filter(x => x.indicado_por === id)) await upd('pacientes', x.id, { indicado_por: null });
    await del('pacientes', id); moldura(); toast('Dados apagados'); }, 'Apagar dados', true),
  mes: d => { const [a, m] = S.mes.split('-').map(Number), x = new Date(a, m - 1 + Number(d), 1); S.mes = `${x.getFullYear()}-${pad(x.getMonth() + 1)}`; render(); },
  'salvar-cfg': async () => { document.querySelectorAll('[data-cfg]').forEach(i => { const k = i.dataset.cfg; S.config[k] = ['plano_valor', 'mensalidade'].includes(k) ? Number(String(i.value).replace(',', '.')) || 0 : i.value.trim(); }); if (document.querySelector('[data-dia]')) S.config.dias = [...document.querySelectorAll('[data-dia]:checked')].map(i => +i.dataset.dia); await salvarConfig(); moldura(); },
  'proc-add': () => { $('procs').insertAdjacentHTML('beforeend', document.querySelector('#procs .proc').outerHTML); const l = $('procs').lastElementChild; l.querySelector('.pn').value = ''; l.querySelector('.pv').value = ''; l.querySelector('.pn').focus(); },
  'proc-del': (id, el) => { if (document.querySelectorAll('#procs .proc').length > 1) el.closest('.proc').remove(); },
  'salvar-procs': async () => { const n = {}; document.querySelectorAll('#procs .proc').forEach(r => { const k = r.querySelector('.pn').value.trim(); if (k) n[k] = Number(String(r.querySelector('.pv').value).replace(/\./g, '').replace(',', '.')) || 0; }); S.config.procedimentos = n; await salvarConfig(); render(); },
  'salvar-guias': async () => { document.querySelectorAll('[data-guia]').forEach(t => { const v = t.value.trim(); if (v) S.config.guias[t.dataset.guia] = v; else delete S.config.guias[t.dataset.guia]; }); await salvarConfig(); },
  'salvar-msgs': async () => { document.querySelectorAll('[data-msg]').forEach(t => S.config.mensagens[t.dataset.msg] = t.value); await salvarConfig(); },
  backup: () => copiar(JSON.stringify({ config: S.config, tabelas: S.d })),
  zerar: () => confirmar('Apagar todos os dados?', 'Apaga pacientes, agenda, orçamentos e avaliações deste navegador. Os ajustes ficam. Não pode ser desfeito.', async () => { await DB.zerar(); await iniciar(); toast('Dados apagados'); }, 'Apagar tudo', true),
  sair: async () => { await DB.sair(); location.reload(); }
};
async function salvarConfig() { try { await DB.salvarConfig(S.config); toast('Salvo'); } catch (e) { erro(e); } }
async function copiar(t) { try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch (e) { abrirModal(`<h3>Copie o texto</h3><label class="campo"><textarea readonly style="min-height:160px">${esc(t)}</textarea></label>`, m => m.querySelector('textarea').select()); } }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  if (e.target === $('fundo')) return;
  const f = ACOES[el.dataset.a]; if (!f) return;
  if (el.tagName === 'A' && el.dataset.a !== 'fechar') e.preventDefault();
  if (el.dataset.a === 'fechar' && el.tagName === 'A') { fecharModal(); return; }
  e.stopPropagation(); f(el.dataset.id, el);
});
$('fundo').addEventListener('click', e => { if (e.target === $('fundo')) fecharModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('fundo').classList.contains('on')) fecharModal(); });
document.addEventListener('input', e => { if (e.target.id === 'buscaPac') { S.busca = e.target.value; const pos = e.target.selectionStart; render(); const b = $('buscaPac'); b.focus(); b.setSelectionRange(pos, pos); } });
addEventListener('hashchange', () => { if (S.d) { moldura(); scrollTo(0, 0); } });

/* ---------- início ---------- */
function telaLogin(msgErro) {
  raiz.innerHTML = `<div class="login"><form class="card" id="fLogin"><div class="marca"><img class="selo" src="img/selo.svg" alt=""><span><b>Queiroz</b><small>GESTÃO</small></span></div>
    <h1 style="font-size:24px;letter-spacing:-.02em;margin-bottom:4px">Entrar no painel</h1><p class="mut" style="margin-bottom:20px">Acesso da clínica.</p>
    ${msgErro ? `<div class="aviso a-erro">${ic('x')}<div>${esc(msgErro)}</div></div>` : ''}
    <label class="campo">E-mail da clínica<input id="lEmail" type="email" autocomplete="username" required></label><label class="campo">Senha<input id="lSenha" type="password" autocomplete="current-password" required></label>
    <button class="btn btn-pri" style="width:100%">Entrar</button></form></div>`;
  $('fLogin').onsubmit = async e => { e.preventDefault(); try { await DB.entrar($('lEmail').value, $('lSenha').value); await iniciar(); } catch (err) { telaLogin('E-mail ou senha não conferem.'); } };
}
async function iniciar() {
  try {
    if (await DB.precisaLogin()) { telaLogin(); return; }
    const r = await DB.iniciar(); S.config = r.config; S.d = r.dados; moldura();
  } catch (e) { console.error(e); raiz.innerHTML = `<div class="login"><div class="card"><div class="aviso a-erro">${ic('x')}<div><b>Não foi possível abrir o painel</b>${esc(e.message)}</div></div><button class="btn btn-pri" onclick="location.reload()">Tentar de novo</button></div></div>`; }
}
iniciar();
}
