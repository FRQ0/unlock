// Camada de dados. Mesmo jeito de usar no modo demonstração (navegador) e no Supabase.
const TABELAS = ['pacientes','consultas','atendimentos','orcamentos','avaliacoes','assinaturas','encaixes','ganhos','contatos'];

const PROCEDIMENTOS_PADRAO = {
  'Avaliação': 100, 'Limpeza': 180, 'Restauração': 220, 'Extração': 250, 'Canal': 900,
  'Clareamento': 900, 'Aparelho (instalação)': 1500, 'Manutenção do aparelho': 150,
  'Implante': 2800, 'Prótese': 2200, 'Lente de contato': 1200
};

const GUIAS_PADRAO = {
  'Extração': '• Morda a gaze por 30 minutos.\n• Nas primeiras 24 horas não bocheche, não cuspa e não use canudo.\n• Coma comida fria ou morna e mole hoje.\n• Não fume e não beba álcool por 3 dias.\n• Compressa de gelo por fora, 20 minutos sim, 20 minutos não, no primeiro dia.\n• Tome os remédios no horário que passamos.\n• Sangramento forte ou febre: chame a clínica.',
  'Canal': '• O dente pode ficar sensível por alguns dias. É normal.\n• Evite mastigar do lado tratado até a restauração final.\n• Tome os remédios no horário que passamos.\n• Inchaço ou dor forte que não passa: chame a clínica.',
  'Limpeza': '• A gengiva pode ficar sensível hoje. É normal.\n• Escove 3 vezes por dia com escova macia.\n• Use fio dental todo dia, antes de dormir.\n• Sua próxima revisão é em 6 meses. A gente te lembra.',
  'Restauração': '• Se teve anestesia, espere passar antes de comer para não morder a bochecha.\n• Pode sentir o dente sensível a gelado por alguns dias.\n• Se a mordida ficar "alta", chame a clínica para ajustar.',
  'Clareamento': '• Nas próximas 48 horas evite café, chá preto, refrigerante de cola, vinho, açaí e beterraba.\n• Não fume.\n• Sensibilidade leve é normal e passa.\n• Use a pasta indicada para dentes sensíveis.',
  'Aparelho (instalação)': '• Os primeiros dias incomodam. É normal.\n• Evite comida dura e grudenta (bala, pipoca, amendoim).\n• Escove depois de cada refeição, com cuidado nos braquetes.\n• Use a cera se algum ponto machucar.\n• Soltou alguma peça: chame a clínica.',
  'Implante': '• Siga os remédios no horário certo.\n• Compressa de gelo por fora nas primeiras 48 horas.\n• Comida fria e mole nos primeiros dias, mastigue do outro lado.\n• Não fume. Isso atrapalha o implante a firmar.\n• Inchaço que aumenta, febre ou sangramento: chame a clínica.',
  'Prótese': '• Nos primeiros dias pode machucar um pouco. Anote onde e traga na revisão.\n• Tire para dormir, se o dentista orientou.\n• Limpe todo dia com escova própria.'
};

const MENSAGENS_PADRAO = {
  boasvindas: 'Oi, {nome}! Aqui é da {clinica}. Recebemos seu pedido de horário ({motivo}, de {periodo}). Tenho estes horários: ___. Qual fica melhor para você?',
  marcado: 'Oi, {nome}! Sua consulta na {clinica} ficou marcada para {data} às {hora}. Endereço: {endereco}. Qualquer coisa é só chamar aqui.',
  lembrete: 'Oi, {nome}! Passando para lembrar da sua consulta amanhã, {data}, às {hora}, na {clinica}. Responda 1 para confirmar ou 2 se precisar remarcar. Até amanhã!',
  guia: 'Oi, {nome}! Seguem os cuidados depois do seu atendimento de hoje ({procedimento}):\n\n{guia}\n\nQualquer dúvida, chama aqui. {dentista}',
  orc1: 'Oi, {nome}! Tudo bem? Aqui é {dentista}, da {clinica}. Ficou alguma dúvida sobre o tratamento de {tratamento} que conversamos? Posso explicar melhor por aqui.',
  orc2: 'Oi, {nome}! Sobre o seu {tratamento}: consigo parcelar para caber no seu bolso. Quer que eu mande uma simulação?',
  orc3: 'Oi, {nome}! Estou fechando a agenda do mês e consigo reservar um horário para começarmos o seu {tratamento}. Quer que eu segure para você?',
  retorno: 'Oi, {nome}! Já faz um tempo da sua última consulta na {clinica}. Está na hora da revisão e da limpeza. Quer que eu veja um horário para você esta semana?',
  reativacao: 'Oi, {nome}! Aqui é da {clinica}. Faz mais de um ano que você não vem e sentimos sua falta. Que tal marcar uma revisão? Tenho horários esta semana.',
  estrelas: 'Oi, {nome}! Obrigado por vir na {clinica}. Pode dar uma nota rapidinha para o atendimento? Leva 10 segundos: {link}',
  nota_baixa: 'Oi, {nome}, aqui é {dentista}, da {clinica}. Vi sua avaliação e quero entender o que aconteceu para resolver. Posso te ligar?',
  indicacao: 'Oi, {nome}! Você indicaria a {clinica} para alguém? Mande este link para a pessoa marcar: {link}. Quando ela vier, você ganha {premio}.',
  encaixe: 'Oi, {nome}! Abriu um horário {data} às {hora} na {clinica}. Quer ficar com ele? Me responde que eu já reservo.',
  plano_oferta: 'Oi, {nome}! Temos o {plano}: por {valor} por mês você tem 2 limpezas por ano, avaliação e desconto nos tratamentos. Quer saber mais?',
  plano_cobranca: 'Oi, {nome}! A mensalidade do {plano} ({valor}) vence dia {dia}. Pix: {pix}. Obrigado!'
};

const CONFIG_PADRAO = {
  nome: 'Clínica Sorriso Frutal',
  dentista: 'Dra. Ana',
  whatsapp: '34999999999',
  endereco: 'Rua Exemplo, 100, Centro, Frutal-MG',
  link_google: '',
  pix: '',
  mensalidade: 300,
  premio: 'uma limpeza com 50% de desconto',
  plano: 'Plano Sorriso',
  plano_valor: 59,
  procedimentos: PROCEDIMENTOS_PADRAO,
  guias: GUIAS_PADRAO,
  mensagens: MENSAGENS_PADRAO
};
const comPadrao = c => ({ ...CONFIG_PADRAO, ...(c||{}),
  procedimentos: { ...((c && c.procedimentos) || PROCEDIMENTOS_PADRAO) },
  guias: { ...GUIAS_PADRAO, ...((c && c.guias) || {}) },
  mensagens: { ...MENSAGENS_PADRAO, ...((c && c.mensagens) || {}) } });

/* ---------- Modo demonstração (fica no navegador) ---------- */
const CHAVE = 'qz_dentista_v1';
let memoria = null;
const ler = () => { try { const s = localStorage.getItem(CHAVE); return s ? JSON.parse(s) : null; } catch (e) { return memoria; } };
const gravar = d => { memoria = d; try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch (e) {} };

function dadosDemo() {
  const h = hoje(), d = n => somaDias(h, n);
  const T = {}; TABELAS.forEach(t => T[t] = []);
  const nomes = ['Maria Aparecida Silva','João Pedro Oliveira','Ana Luíza Costa','Carlos Henrique Souza','Fernanda Lima','Rafael Melo','Bianca Ribeiro','Lucas Andrade','Juliana Martins','Pedro Henrique Alves','Camila Rocha','Marcos Vinícius Dias','Patrícia Gomes','Gabriel Freitas','Larissa Teixeira','Rodrigo Barbosa','Aline Cardoso','Diego Nunes','Vanessa Pereira','Thiago Moreira','Renata Castro','Bruno Fernandes','Letícia Araújo','Felipe Campos','Sônia Vieira','Antônio Carlos Reis','Beatriz Lopes','Eduardo Pinto','Tatiane Ramos','Gustavo Correia'];
  const P = nomes.map((nome, i) => ({ id: novoId(), nome, whatsapp: '3499' + String(1000000 + i * 37217).slice(0,7), saude: {}, pedido: null, status: 'ativo', origem: 'manual', indicado_por: null, consentimento_em: agoraISO(), proximo_retorno: null, ultima_visita: null, obs: '', criado_em: d(-400 + i * 7) + 'T10:00:00' }));
  P[2].saude = { alergia: true, alergia_qual: 'dipirona' }; P[6].saude = { gestante: true }; P[9].saude = { pressao: true, remedio: true, remedio_qual: 'losartana' }; P[13].saude = { diabetes: true };
  T.pacientes = P;
  const atend = (p, dia, proc, ret) => { const a = { id: novoId(), paciente_id: p.id, consulta_id: null, data: dia, procedimento: proc, observacao: '', proximo_retorno: ret, guia_enviada_em: dia + 'T12:00:00', criado_em: dia + 'T12:00:00' }; T.atendimentos.push(a); p.ultima_visita = dia; p.proximo_retorno = ret; return a; };
  const cons = (p, dia, hora, motivo, status, origem, lembrado) => { const c = { id: novoId(), paciente_id: p.id, data: dia, hora, motivo, status, origem: origem || 'agenda', lembrado_em: lembrado ? somaDias(dia,-1) + 'T17:10:00' : null, criado_em: somaDias(dia,-7) + 'T09:00:00' }; T.consultas.push(c); return c; };
  const ganho = (p, origem, descricao, valor, dia) => T.ganhos.push({ id: novoId(), paciente_id: p.id, origem, descricao, valor, data: dia, ref_id: null, criado_em: dia + 'T12:00:00' });

  // Histórico antigo
  [0,1,3,4,5,7,8,10,11,12,14,15,16,17,18,19,20].forEach((i, k) => atend(P[i], d(-150 - k * 9), 'Limpeza', somaDias(d(-150 - k * 9), 180)));
  // Parados há mais de um ano
  [21,22,23].forEach((i, k) => atend(P[i], d(-420 - k * 40), 'Limpeza', somaDias(d(-420 - k * 40), 180)));
  // Retornos vencidos (contatados ou não)
  T.contatos.push({ id: novoId(), paciente_id: P[4].id, tipo: 'retorno', ref_id: null, em: d(-2) + 'T15:00:00' });
  T.contatos.push({ id: novoId(), paciente_id: P[8].id, tipo: 'retorno', ref_id: null, em: d(-1) + 'T10:00:00' });

  // Hoje
  const c1 = cons(P[1], h, '08:30', 'Limpeza', 'feita', 'retorno', true);
  const a1 = atend(P[1], h, 'Limpeza', somaDias(h, 180)); a1.consulta_id = c1.id; ganho(P[1], 'retorno', 'Limpeza (retorno de 6 meses)', 180, h);
  cons(P[2], h, '10:00', 'Restauração', 'confirmada', 'agenda', true);
  cons(P[9], h, '14:00', 'Canal', 'confirmada', 'agenda', true);
  cons(P[24], h, '15:30', 'Avaliação', 'agendada', 'site', false);
  cons(P[11], h, '17:00', 'Manutenção do aparelho', 'agendada', 'agenda', false);
  // Amanhã
  cons(P[6], d(1), '08:00', 'Limpeza', 'confirmada', 'retorno', true);
  cons(P[13], d(1), '09:30', 'Avaliação', 'agendada', 'agenda', false);
  cons(P[25], d(1), '11:00', 'Extração', 'agendada', 'agenda', false);
  cons(P[26], d(1), '14:30', 'Clareamento', 'agendada', 'orcamento', false);
  cons(P[27], d(1), '16:00', 'Limpeza', 'agendada', 'encaixe', false);
  // Depois
  cons(P[28], d(3), '10:00', 'Avaliação', 'agendada', 'indicacao', false);

  // Atendimentos recentes sem pedido de estrela
  atend(P[12], d(-3), 'Restauração', somaDias(d(-3), 180));
  atend(P[16], d(-4), 'Limpeza', somaDias(d(-4), 180));
  atend(P[17], d(-2), 'Extração', null);

  // Orçamentos em aberto
  const orc = (p, trat, valor, dias, contatos, status, fechado) => T.orcamentos.push({ id: novoId(), paciente_id: p.id, tratamento: trat, valor, status: status || 'aberto', contatos: contatos.map((c, j) => ({ etapa: j + 1, em: d(c) + 'T11:00:00' })), fechado_em: fechado || null, criado_em: d(-dias) + 'T11:00:00' });
  orc(P[3], 'Implante', 2800, 4, []);
  orc(P[5], 'Aparelho (instalação)', 1500, 12, [-8]);
  orc(P[10], 'Clareamento', 900, 11, [-7]);
  orc(P[14], 'Prótese', 2200, 33, [-29, -21]);
  orc(P[18], 'Lente de contato', 4800, 1, []);
  // Fechados com ajuda do sistema (este mês)
  orc(P[15], 'Implante', 2800, 20, [-16], 'fechou', d(-6)); ganho(P[15], 'orcamento', 'Implante (orçamento recuperado)', 2800, d(-6));
  orc(P[26], 'Clareamento', 900, 15, [-11], 'fechou', d(-2)); ganho(P[26], 'orcamento', 'Clareamento (orçamento recuperado)', 900, d(-2));

  // Outras origens deste mês
  ganho(P[19], 'retorno', 'Limpeza (retorno de 6 meses)', 180, d(-5));
  ganho(P[20], 'site', 'Avaliação (paciente novo pelo site)', 100, d(-4));
  ganho(P[29], 'indicacao', 'Limpeza (indicado por Maria Aparecida)', 180, d(-3));
  ganho(P[7], 'encaixe', 'Restauração (horário vago preenchido)', 220, d(-1));
  P[29].indicado_por = P[0].id; P[28].indicado_por = P[0].id;
  // Meses anteriores (para o gráfico)
  [[1, 1780],[2, 2460],[3, 3120],[4, 1340]].forEach(([m, v]) => {
    const dia = somaMeses(h, -m).slice(0,8) + '15';
    ganho(P[m], 'orcamento', 'Tratamento (orçamento recuperado)', Math.round(v * .6), dia);
    ganho(P[m+5], 'retorno', 'Limpezas de retorno', Math.round(v * .4), dia);
  });

  // Avaliações
  const av = (p, est, com, dias, tratada) => T.avaliacoes.push({ id: novoId(), paciente_id: p.id, atendimento_id: null, token: novoToken(), pedido_em: d(-dias - 1) + 'T18:00:00', estrelas: est, comentario: com, respondida_em: d(-dias) + 'T19:00:00', tratada: !!tratada });
  av(P[0], 5, 'Atendimento excelente, nem senti a anestesia.', 9); av(P[4], 5, '', 12); av(P[7], 4, 'Muito bom, só atrasou um pouco.', 14);
  av(P[8], 5, 'A Dra. explica tudo com calma.', 20); av(P[10], 2, 'Esperei 40 minutos na recepção.', 3, false); av(P[11], 5, '', 25);
  // Pedido feito e ainda sem resposta
  T.avaliacoes.push({ id: novoId(), paciente_id: P[19].id, atendimento_id: null, token: novoToken(), pedido_em: d(-1) + 'T18:00:00', estrelas: null, comentario: '', respondida_em: null, tratada: false });

  // Pré-agendamentos novos pelo site
  const novo = (nome, zap, motivo, periodo, saude, indicado, horas) => T.pacientes.push({ id: novoId(), nome, whatsapp: zap, saude, pedido: { motivo, periodo, em: new Date(Date.now() - horas * 36e5).toISOString() }, status: 'novo', origem: 'site', indicado_por: indicado, consentimento_em: agoraISO(), proximo_retorno: null, ultima_visita: null, obs: '', criado_em: new Date(Date.now() - horas * 36e5).toISOString() });
  novo('Helena Duarte', '34991234567', 'Dor de dente', 'manhã', { dor: true }, null, 2);
  novo('Otávio Mendes', '34992345678', 'Clareamento', 'noite', {}, P[0].id, 5);
  novo('Cláudia Prado', '34993456789', 'Limpeza', 'tarde', { pressao: true, remedio: true, remedio_qual: 'enalapril' }, null, 20);

  // Plano mensal
  const mes = h.slice(0,7);
  const ass = (p, dia, pago) => T.assinaturas.push({ id: novoId(), paciente_id: p.id, valor: 59, dia_venc: dia, status: 'ativa', pagamentos: pago ? [mes] : [], inicio: d(-90), criado_em: d(-90) + 'T10:00:00' });
  ass(P[0], 5, true); ass(P[4], 10, true); ass(P[8], 15, false); ass(P[12], 25, false);
  ganho(P[0], 'plano', 'Mensalidade do Plano Sorriso', 59, mes + '-05');
  ganho(P[4], 'plano', 'Mensalidade do Plano Sorriso', 59, mes + '-10');
  T.ganhos = T.ganhos.filter(g => g.data <= h);

  // Lista de encaixe
  T.encaixes.push({ id: novoId(), paciente_id: P[16].id, obs: 'Quer limpeza antes do casamento', chamado_em: null, criado_em: d(-3) + 'T10:00:00' });
  T.encaixes.push({ id: novoId(), paciente_id: P[22].id, obs: 'Só depois das 17h', chamado_em: null, criado_em: d(-1) + 'T10:00:00' });
  return { config: comPadrao(null), tabelas: T, demo: true };
}

const DemoDB = {
  modo: 'demo',
  async iniciar() { let d = ler(); if (!d || !d.tabelas) { d = dadosDemo(); gravar(d); } TABELAS.forEach(t => d.tabelas[t] = d.tabelas[t] || []); d.config = comPadrao(d.config); return { config: d.config, dados: d.tabelas }; },
  _mexer(fn) { const d = ler() || dadosDemo(); fn(d); gravar(d); },
  async add(t, obj) { this._mexer(d => d.tabelas[t].push(obj)); return obj; },
  async upd(t, id, patch) { this._mexer(d => { const o = d.tabelas[t].find(x => x.id === id); if (o) Object.assign(o, patch); }); },
  async del(t, id) { this._mexer(d => { d.tabelas[t] = d.tabelas[t].filter(x => x.id !== id); }); },
  async salvarConfig(cfg) { this._mexer(d => d.config = cfg); },
  async recomecar() { gravar(dadosDemo()); },
  async zerar() { const T = {}; TABELAS.forEach(t => T[t] = []); const d = ler(); gravar({ config: comPadrao(d && d.config), tabelas: T, demo: false }); },
  precisaLogin: () => false,
  // Páginas públicas
  async clinicaPublica() { const d = ler() || dadosDemo(); if (!ler()) gravar(d); const c = comPadrao(d.config); return { nome: c.nome, whatsapp: c.whatsapp, endereco: c.endereco, link_google: c.link_google, dentista: c.dentista }; },
  async preAgendar(p) {
    let resultado;
    this._mexer(d => {
      const num = zapNumero(p.whatsapp);
      let pac = d.tabelas.pacientes.find(x => zapNumero(x.whatsapp) === num);
      const pedido = { motivo: p.motivo, periodo: p.periodo, em: agoraISO() };
      if (pac) { Object.assign(pac, { nome: p.nome, saude: p.saude, pedido, status: 'novo', consentimento_em: agoraISO() }); }
      else { pac = { id: novoId(), nome: p.nome, whatsapp: num, saude: p.saude, pedido, status: 'novo', origem: 'site', indicado_por: d.tabelas.pacientes.some(x => x.id === p.indicado_por) ? p.indicado_por : null, consentimento_em: agoraISO(), proximo_retorno: null, ultima_visita: null, obs: '', criado_em: agoraISO() }; d.tabelas.pacientes.push(pac); }
      resultado = { ok: true };
    });
    return resultado;
  },
  async avaliacaoPublica(token) { const d = ler(); if (!d) return null; const a = d.tabelas.avaliacoes.find(x => x.token === token); if (!a) return null; const p = d.tabelas.pacientes.find(x => x.id === a.paciente_id); const c = comPadrao(d.config); return { nome: primeiroNome(p && p.nome), clinica: c.nome, link_google: c.link_google, respondida: !!a.respondida_em }; },
  async avaliar(token, estrelas, comentario) { this._mexer(d => { const a = d.tabelas.avaliacoes.find(x => x.token === token); if (a && !a.respondida_em) Object.assign(a, { estrelas, comentario, respondida_em: agoraISO(), tratada: estrelas >= 4 }); }); return { ok: true }; }
};

/* ---------- Modo Supabase ---------- */
const carregarScript = src => new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); });
const SupaDB = {
  modo: 'supabase', sb: null, clinicaId: null,
  async _cliente() {
    if (this.sb) return this.sb;
    const C = window.QZ_CONFIG;
    if (!window.supabase) await carregarScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js');
    this.sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    return this.sb;
  },
  _ok(r) { if (r.error) throw new Error(r.error.message); return r.data; },
  async precisaLogin() { const sb = await this._cliente(); const { data } = await sb.auth.getSession(); return !data.session; },
  async entrar(email, senha) { const sb = await this._cliente(); this._ok(await sb.auth.signInWithPassword({ email, password: senha })); },
  async sair() { const sb = await this._cliente(); await sb.auth.signOut(); },
  async iniciar() {
    const sb = await this._cliente();
    const clin = this._ok(await sb.from('clinicas').select('id, dados').limit(1).maybeSingle());
    if (!clin) throw new Error('Este login não tem clínica cadastrada. Veja o LEIA-ME.');
    this.clinicaId = clin.id;
    const dados = {};
    await Promise.all(TABELAS.map(async t => { dados[t] = this._ok(await sb.from(t).select('*')); }));
    return { config: comPadrao(clin.dados), dados };
  },
  async add(t, obj) { const sb = await this._cliente(); this._ok(await sb.from(t).insert({ ...obj, clinica_id: this.clinicaId })); obj.clinica_id = this.clinicaId; return obj; },
  async upd(t, id, patch) { const sb = await this._cliente(); this._ok(await sb.from(t).update(patch).eq('id', id)); },
  async del(t, id) { const sb = await this._cliente(); this._ok(await sb.from(t).delete().eq('id', id)); },
  async salvarConfig(cfg) { const sb = await this._cliente(); this._ok(await sb.from('clinicas').update({ dados: cfg }).eq('id', this.clinicaId)); },
  async clinicaPublica() { const sb = await this._cliente(); const r = this._ok(await sb.rpc('clinica_publica', { cid: window.QZ_CONFIG.CLINICA_ID })); return r && { ...r }; },
  async preAgendar(p) { const sb = await this._cliente(); this._ok(await sb.rpc('pre_agendar', { cid: window.QZ_CONFIG.CLINICA_ID, p_nome: p.nome, p_whatsapp: zapNumero(p.whatsapp), p_motivo: p.motivo, p_periodo: p.periodo, p_saude: p.saude, p_indicado_por: p.indicado_por || null })); return { ok: true }; },
  async avaliacaoPublica(token) { const sb = await this._cliente(); return this._ok(await sb.rpc('avaliacao_publica', { p_token: token })); },
  async avaliar(token, estrelas, comentario) { const sb = await this._cliente(); this._ok(await sb.rpc('avaliar', { p_token: token, p_estrelas: estrelas, p_comentario: comentario })); return { ok: true }; }
};

const DB = (window.QZ_CONFIG && window.QZ_CONFIG.MODO === 'supabase') ? SupaDB : DemoDB;
