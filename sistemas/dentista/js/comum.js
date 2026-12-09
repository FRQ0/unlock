// Utilidades compartilhadas: ícones, datas, dinheiro, WhatsApp e textos.
const ICONES = {
  casa:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  dinheiro:'<rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6 10v4M18 10v4"/>',
  sobe:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  grafico:'<path d="M3 21h18"/><path d="M6 17v-5M11 17V7M16 17v-8M21 17V4"/>',
  calendario:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pessoa:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  estrela:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  zap:'<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2z"/>',
  escudo:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  alvo:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  sino:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  ajustes:'<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  busca:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  seta:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x:'<path d="M7 7l10 10M17 7L7 17"/>',
  mais:'<path d="M12 5v14M5 12h14"/>',
  dente:'<path d="M7 3c-2.5 0-4 2-4 4.5 0 3 1.5 5 2 8 .4 2.6 1 5.5 2.6 5.5 1.8 0 1.6-5 4.4-5s2.6 5 4.4 5c1.6 0 2.2-2.9 2.6-5.5.5-3 2-5 2-8C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3z"/>',
  relogio:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  lista:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  presente:'<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 4s0 4 4 4zm0 0s1.5-5 4-4 0 4-4 4z"/>',
  lixo:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  copiar:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  sair:'<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>'
};
const ic = (n, cls='') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]||''}</svg>`;

// Escapar texto que vem do banco antes de colocar em HTML
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Datas no fuso local (YYYY-MM-DD)
const pad = n => String(n).padStart(2,'0');
const isoDia = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const hoje = () => isoDia(new Date());
const somaDias = (dia, n) => { const d = paraData(dia); d.setDate(d.getDate()+n); return isoDia(d); };
const somaMeses = (dia, n) => { const d = paraData(dia); d.setMonth(d.getMonth()+n); return isoDia(d); };
const paraData = dia => { const [a,m,d] = String(dia).slice(0,10).split('-').map(Number); return new Date(a, m-1, d); };
const diasEntre = (a, b) => Math.round((paraData(b) - paraData(a)) / 864e5);
const SEMANA = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const fmtDia = dia => { const d = paraData(dia); return `${pad(d.getDate())}/${pad(d.getMonth()+1)}`; };
const fmtDiaLongo = dia => { const d = paraData(dia); return `${SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const fmtDiaCurto = dia => { const d = paraData(dia); return `${SEMANA[d.getDay()].slice(0,3)}, ${pad(d.getDate())}/${pad(d.getMonth()+1)}`; };
const nomeDia = dia => dia === hoje() ? 'hoje' : dia === somaDias(hoje(), 1) ? 'amanhã' : fmtDiaCurto(dia);
const quandoTexto = ped => !ped ? '' : `${ped.dia ? nomeDia(ped.dia) : 'qualquer dia'}, de ${ped.periodo || 'qualquer horário'}`;
const agoraISO = () => new Date().toISOString();
const fmtHora = iso => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

const reais = v => 'R$ ' + Number(v||0).toLocaleString('pt-BR', {minimumFractionDigits:0, maximumFractionDigits:0});
const reaisCent = v => Number(v||0).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});

// WhatsApp
const soDigitos = s => String(s||'').replace(/\D/g,'');
const zapNumero = s => { let d = soDigitos(s); if (d.startsWith('55') && d.length >= 12) d = d.slice(2); return d; };
const zapValido = s => { const d = zapNumero(s); return d.length === 11 && d[2] === '9'; };
const fmtZap = s => { const d = zapNumero(s); return d.length === 11 ? `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}` : s; };
const linkZap = (numero, texto) => `https://wa.me/55${zapNumero(numero)}?text=${encodeURIComponent(texto)}`;
const abrirZap = (numero, texto) => { const a = document.createElement('a'); a.href = linkZap(numero, texto); a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); };

// Preenche {nome}, {clinica} etc.
const preencher = (modelo, vars) => String(modelo||'').replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
const primeiroNome = n => String(n||'').trim().split(/\s+/)[0] || '';
const iniciais = n => String(n||'?').trim().split(/\s+/).filter(Boolean).slice(0,2).map(p=>p[0]).join('').toUpperCase();

const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));
const novoToken = () => Math.random().toString(36).slice(2,8) + Math.random().toString(36).slice(2,6);

// Endereço base dos arquivos (para links de estrela e indicação)
const baseURL = () => location.href.replace(/[^/]*([?#].*)?$/, '');

// Pergunta de saúde -> alerta curto
const alertasSaude = s => {
  s = s || {}; const a = [];
  if (s.dor) a.push({t:'Com dor', c:'t-erro'});
  if (s.alergia) a.push({t:'Alergia' + (s.alergia_qual ? ': ' + s.alergia_qual : ''), c:'t-erro'});
  if (s.gestante) a.push({t:'Gestante', c:'t-aviso'});
  if (s.pressao) a.push({t:'Pressão alta', c:'t-aviso'});
  if (s.diabetes) a.push({t:'Diabetes', c:'t-aviso'});
  if (s.remedio) a.push({t:'Remédio' + (s.remedio_qual ? ': ' + s.remedio_qual : ''), c:'t-info'});
  return a;
};
const PERGUNTAS_SAUDE = [
  ['dor','Está com dor agora?'],
  ['alergia','Tem alergia a algum remédio?'],
  ['remedio','Toma remédio todo dia?'],
  ['gestante','Está grávida?'],
  ['pressao','Tem pressão alta?'],
  ['diabetes','Tem diabetes?']
];

let _toastT;
function toast(msg, acao) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role','status'); document.body.appendChild(t); }
  t.innerHTML = `<span class="ico">${ic('ok')}</span><span>${esc(msg)}</span>`;
  if (acao) { const b = document.createElement('button'); b.className = 'btn btn-pri btn-pq'; b.textContent = acao.texto; b.onclick = () => { t.classList.remove('on'); acao.fn(); }; t.appendChild(b); }
  t.classList.add('on'); clearTimeout(_toastT); _toastT = setTimeout(() => t.classList.remove('on'), acao ? 7000 : 3200);
}
