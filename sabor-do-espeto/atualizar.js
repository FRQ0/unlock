// Atualiza sozinho: quando sai uma versão nova deste sistema, a página percebe e se recarrega
// com a tela livre (ninguém digitando, sem janela aberta e sem tocar na tela há uns segundos).
(function () {
  var eu = document.currentScript;
  var MINHA = eu && eu.getAttribute('data-versao');
  if (!MINHA || MINHA === '__VERSAO__') return; // sem versão gravada (aberto direto do computador): não faz nada
  var BASE = (eu.getAttribute('data-base') || '');
  // telas que seguram a atualização além de campo com foco e janela aberta (ex.: contagem em andamento)
  var SEGURA = eu.getAttribute('data-segura') || '';
  // opcional: de tanto em tanto, avisa a página para buscar dados novos (ela já busca quando a tela volta a aparecer)
  var DADOS_MS = Number(eu.getAttribute('data-dados-a-cada') || 0);
  var CHAVE = 'recarregou-para';
  var ultimo = 0, nova = null, espera = null;
  ['pointerdown', 'keydown', 'touchstart', 'input', 'wheel'].forEach(function (e) {
    window.addEventListener(e, function () { ultimo = Date.now(); }, { passive: true, capture: true });
  });
  function ocupada(quieto) {
    var a = document.activeElement;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
    if (document.querySelector('[data-segura-atualizacao], dialog[open], [role="dialog"], [aria-modal="true"]' + (SEGURA ? ', ' + SEGURA : ''))) return true;
    return Date.now() - ultimo < quieto;
  }
  function aviso() {
    var d = document.createElement('div');
    d.setAttribute('role', 'status');
    d.textContent = 'Sistema atualizado. Carregando a versão nova…';
    d.style.cssText = 'position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;background:#0E1116;color:#fff;padding:10px 16px;border-radius:999px;font:600 14px/1.3 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25);pointer-events:none;white-space:nowrap';
    document.body.appendChild(d);
    return d;
  }
  var botao = null;
  function pedirToque() {
    if (botao) return;
    botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = 'Sistema atualizado. Toque aqui para usar a versão nova';
    botao.style.cssText = 'position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;background:#F5C400;color:#111;padding:14px 20px;border:0;border-radius:999px;font:700 16px/1.3 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3);cursor:pointer;max-width:92vw';
    botao.onclick = function () {
      try {
        sessionStorage.setItem(CHAVE, JSON.stringify({ v: nova, t: Date.now() }));
        sessionStorage.setItem('atualizou-com-toque', '1');
      } catch (e) {}
      location.reload();
    };
    document.body.appendChild(botao);
  }
  function tentar() {
    if (!nova) return;
    // tela com aviso sonoro ligado (garçom, cozinha): recarregar sozinho desligaria o som, então pede um toque
    if (document.querySelector('[data-atualizar-com-toque]')) { pedirToque(); espera = setTimeout(tentar, 5000); return; }
    if (botao) { botao.remove(); botao = null; }
    if (ocupada(15000)) { espera = setTimeout(tentar, 5000); return; }
    var d = aviso();
    espera = setTimeout(function () {
      if (ocupada(2500)) { d.remove(); espera = setTimeout(tentar, 5000); return; }
      try { sessionStorage.setItem(CHAVE, JSON.stringify({ v: nova, t: Date.now() })); } catch (e) {}
      location.reload();
    }, 2500);
  }
  function checar() {
    if (nova || !navigator.onLine) return;
    fetch(BASE + 'versao.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var v = j && j.v;
        if (typeof v !== 'string' || !v || v === MINHA) return;
        try {
          var s = JSON.parse(sessionStorage.getItem(CHAVE) || 'null');
          if (s && s.v === v && Date.now() - s.t < 600000) return; // evita recarregar em loop
        } catch (e) {}
        nova = v;
        tentar();
      })
      .catch(function () {});
  }
  if (DADOS_MS > 0) {
    setInterval(function () {
      if (document.visibilityState === 'visible' && navigator.onLine && !ocupada(3000)) document.dispatchEvent(new Event('visibilitychange'));
    }, DADOS_MS);
  }
  setTimeout(checar, 4000);
  setInterval(function () { if (document.visibilityState === 'visible') checar(); }, 60000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') checar(); });
  window.addEventListener('online', checar);
  window.addEventListener('pageshow', function (e) { if (e.persisted) checar(); });
})();
