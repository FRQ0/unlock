// Camada de dados. Mesmo jeito de usar no modo local (navegador) e no Supabase.
// O sistema começa vazio: nenhum paciente de exemplo.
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
  boasvindas: 'Oi, {nome}! Aqui é da {clinica}. Recebemos seu pedido de horário ({motivo}, {quando}). Tenho estes horários: ___. Qual fica melhor para você?',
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
  nome: 'Sua clínica',
  dentista: '',
  whatsapp: '',
  endereco: '',
  cro: '',            // número do CRO do responsável técnico (o CFO pede na divulgação)
  horario: '',        // ex.: Seg a sex, 8h às 18h · Sáb, 8h às 12h
  dias: [1, 2, 3, 4, 5, 6], // dias de atendimento (0 = domingo)
  sobre: '',
  nota_google: '',    // só mostrar se for a nota real do Google
  total_google: '',
  link_google: '',
  pix: '',
  mensalidade: 300,
  premio: 'uma limpeza com 50% de desconto',
  plano: 'Plano mensal',
  plano_valor: 59,
  procedimentos: PROCEDIMENTOS_PADRAO,
  guias: GUIAS_PADRAO,
  mensagens: MENSAGENS_PADRAO
};
const comPadrao = c => ({ ...CONFIG_PADRAO, ...(c||{}),
  procedimentos: { ...((c && c.procedimentos) || PROCEDIMENTOS_PADRAO) },
  guias: { ...GUIAS_PADRAO, ...((c && c.guias) || {}) },
  mensagens: { ...MENSAGENS_PADRAO, ...((c && c.mensagens) || {}) } });

/* ---------- Modo local (fica no navegador) ---------- */
const CHAVE = 'qz_dentista_v2';
try { localStorage.removeItem('qz_dentista_v1'); } catch (e) {} // apaga a versão antiga com dados de exemplo
let memoria = null;
const ler = () => { try { const s = localStorage.getItem(CHAVE); return s ? JSON.parse(s) : null; } catch (e) { return memoria; } };
const gravar = d => { memoria = d; try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch (e) {} };

function dadosVazios() {
  const T = {}; TABELAS.forEach(t => T[t] = []);
  return { config: comPadrao(null), tabelas: T };
}

const LocalDB = {
  modo: 'local',
  async iniciar() { let d = ler(); if (!d || !d.tabelas) { d = dadosVazios(); gravar(d); } TABELAS.forEach(t => d.tabelas[t] = d.tabelas[t] || []); d.config = comPadrao(d.config); return { config: d.config, dados: d.tabelas }; },
  _mexer(fn) { const d = ler() || dadosVazios(); fn(d); gravar(d); },
  async add(t, obj) { this._mexer(d => d.tabelas[t].push(obj)); return obj; },
  async upd(t, id, patch) { this._mexer(d => { const o = d.tabelas[t].find(x => x.id === id); if (o) Object.assign(o, patch); }); },
  async del(t, id) { this._mexer(d => { d.tabelas[t] = d.tabelas[t].filter(x => x.id !== id); }); },
  async salvarConfig(cfg) { this._mexer(d => d.config = cfg); },
  async zerar() { const T = {}; TABELAS.forEach(t => T[t] = []); const d = ler(); gravar({ config: comPadrao(d && d.config), tabelas: T }); },
  precisaLogin: () => false,
  // Páginas públicas
  async clinicaPublica() { const d = ler() || dadosVazios(); if (!ler()) gravar(d); const c = comPadrao(d.config); return { nome: c.nome, whatsapp: c.whatsapp, endereco: c.endereco, link_google: c.link_google, dentista: c.dentista, cro: c.cro, horario: c.horario, dias: c.dias, sobre: c.sobre, nota_google: c.nota_google, total_google: c.total_google, tratamentos: Object.keys(c.procedimentos) }; },
  async preAgendar(p) {
    let resultado;
    this._mexer(d => {
      const num = zapNumero(p.whatsapp);
      let pac = d.tabelas.pacientes.find(x => zapNumero(x.whatsapp) === num);
      const pedido = { motivo: p.motivo, periodo: p.periodo, dia: p.dia || null, urgente: !!p.urgente, em: agoraISO() };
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
  async preAgendar(p) { const sb = await this._cliente(); this._ok(await sb.rpc('pre_agendar', { cid: window.QZ_CONFIG.CLINICA_ID, p_nome: p.nome, p_whatsapp: zapNumero(p.whatsapp), p_motivo: p.motivo, p_periodo: p.periodo, p_saude: p.saude, p_indicado_por: p.indicado_por || null, p_dia: p.dia || null, p_urgente: !!p.urgente })); return { ok: true }; },
  async avaliacaoPublica(token) { const sb = await this._cliente(); return this._ok(await sb.rpc('avaliacao_publica', { p_token: token })); },
  async avaliar(token, estrelas, comentario) { const sb = await this._cliente(); this._ok(await sb.rpc('avaliar', { p_token: token, p_estrelas: estrelas, p_comentario: comentario })); return { ok: true }; }
};

const DB = (window.QZ_CONFIG && window.QZ_CONFIG.MODO === 'supabase') ? SupaDB : LocalDB;
