// Puxar a janela (folha) para baixo fecha, como nos apps do celular.
// Vale ao arrastar pela alça/título ou por qualquer parte quando a janela já está rolada no topo.
export function arrastarParaFechar(fechar) {
  let s = null;
  document.addEventListener("touchstart", e => {
    const sh = e.target.closest(".sheet.on");
    if (!sh || e.touches.length > 1 || e.target.closest("input,textarea,select")) return;
    const sc = e.target.closest(".sh-body") || sh;            // quem rola dentro da janela
    const alca = !!e.target.closest(".grab,.sh-top,.sh");
    s = { sh, sc, alca, y0: e.touches[0].clientY, t0: Date.now(), dy: 0, ativo: false };
  }, { passive: true });

  document.addEventListener("touchmove", e => {
    if (!s) return;
    const dy = e.touches[0].clientY - s.y0;
    if (!s.ativo) {
      if (dy > 8 && (s.alca || s.sc.scrollTop <= 0)) { s.ativo = true; s.sh.style.transition = "none"; s.y0 += 8; }
      else if (dy < -8 || (dy > 8 && s.sc.scrollTop > 0)) { s = null; return; }
      else return;
    }
    e.preventDefault();
    s.dy = Math.max(0, e.touches[0].clientY - s.y0);
    s.sh.style.transform = `translateY(${s.dy}px)`;
  }, { passive: false });

  const soltar = () => {
    if (!s) return;
    const { sh, dy, t0, ativo } = s; s = null;
    if (!ativo) return;
    const rapido = dy / Math.max(1, Date.now() - t0) > 0.5;
    sh.style.transition = "";
    sh.style.transform = "";
    if (dy > Math.min(140, sh.offsetHeight * 0.25) || (rapido && dy > 40)) { fechar(); navigator.vibrate?.(6); }
  };
  document.addEventListener("touchend", soltar);
  document.addEventListener("touchcancel", soltar);

  // tocar na alça também fecha
  document.addEventListener("click", e => { if (e.target.closest(".sheet.on .grab")) fechar(); });
}
