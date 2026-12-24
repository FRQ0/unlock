// Faixa "Acabando no estoque" para a cozinha, o garçom e o dono.
// O banco guarda a lista sempre que um item chega no mínimo escolhido pelo dono.
// Leve: uma consulta pequena depois de cada pedido e a cada 2 minutos.
import { CONFIG, db, esc } from "./sistema.js";

const fmt = n => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
let css = false;

export function avisoEstoque(antesDe, aviso, aoMudar) {
  if (!css) {
    css = true;
    const s = document.createElement("style");
    s.textContent = `.estq{display:none;align-items:flex-start;gap:10px;margin:0 0 12px;padding:11px 14px;border-radius:14px;border:1px solid rgba(255,181,71,.35);background:rgba(255,181,71,.08);font-size:13.5px;line-height:1.4}
.estq.on{display:flex}.estq b{color:var(--amber)}.estq .z{color:var(--red)}.estq .e{font-size:18px;line-height:1.1}`;
    document.head.appendChild(s);
  }
  const el = document.createElement("div"); el.className = "estq"; el.setAttribute("role", "status");
  const alvo = typeof antesDe === "string" ? document.querySelector(antesDe) : antesDe;
  if (alvo) alvo.parentNode.insertBefore(el, alvo); else return () => {};
  let vistos = null, t = 0;
  const mostrar = v => {
    const baixo = Object.entries(v || {}).sort((a, b) => a[1].s - b[1].s);
    el.classList.toggle("on", baixo.length > 0);
    el.innerHTML = baixo.length ? `<span class="e">📦</span><span><b>Acabando no estoque:</b> ${baixo.map(([, x]) =>
      `${esc(x.n)} <span class="${x.s <= 0 ? "z" : ""}">(${x.s <= 0 ? "acabou" : `${fmt(x.s)} ${esc(x.u || "un")}`})</span>`).join(" · ")}</span>` : "";
    const ids = new Set(baixo.map(([id]) => id));
    if (vistos && aviso) baixo.filter(([id]) => !vistos.has(id)).forEach(([, x]) => aviso(x.s <= 0 ? `Acabou no estoque: ${x.n}` : `Acabando: ${x.n}, restam ${fmt(x.s)}`));
    vistos = ids;
    aoMudar?.(baixo.length);
  };
  // o estoque não fica na leitura pública: só a equipe (com sessão) pega pelo banco
  if (!db.sb) { db.on("estoque", v => mostrar(v && v.baixo)); return el; }
  const puxar = async () => { const { data, error } = await db.sb.rpc("bg_estoque_baixo", { p_loja: CONFIG.loja }); if (!error) mostrar(data); };
  // muda quando entra pedido ou alguém mexe no estoque: confere logo depois de cada pedido e a cada 2 minutos
  db.on("pedidos", () => { clearTimeout(t); t = setTimeout(puxar, 2500); });
  setInterval(() => { if (!document.hidden) puxar(); }, 120000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) puxar(); });
  window.addEventListener("estoque-mudou", () => puxar());
  puxar();
  return el;
}
