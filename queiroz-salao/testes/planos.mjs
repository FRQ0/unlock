// Testes dos três planos: monta cada um numa pasta de teste e confere. A publicação só acontece se todos passarem.
//   node testes/planos.mjs
import { readFileSync, writeFileSync, existsSync, rmSync, mkdtempSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { montar, PLANOS, vercelJson } from "../montar.mjs";
import { sqlDoPlano } from "../supabase/gerar-plano.mjs";

let ok = 0, falhas = 0;
const t = (nome, cond) => { if (cond) ok++; else { falhas++; console.log("FALHOU:", nome); } };
const arquivos = dir => readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? arquivos(p) : [p]; });
const sintaxe = (arq, cod) => { const f = join(tmpdir(), "qz-sintaxe-" + Math.random().toString(36).slice(2) + ".mjs"); writeFileSync(f, cod);
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); return true; }
  catch (e) { console.log(arq, String(e.stderr).split("\n").slice(0, 4).join("\n")); return false; } finally { rmSync(f, { force: true }); } };

for (const [plano, P] of Object.entries(PLANOS)) {
  const d = mkdtempSync(join(tmpdir(), `qz-${plano}-`));
  montar(plano, d);
  const ler = f => readFileSync(join(d, f), "utf8");
  for (const f of ["index.html", "garcom.html", "cozinha.html", "dono.html", "equipe.html", "delivery.html", "privacidade.html", "sistema.js", "plano.js", "impressoras.js", "impressoras-modelo.txt", "img/qz-192.png", "versao.json"])
    t(`${plano}: tem ${f}`, existsSync(join(d, f)));
  const plano_js = ler("plano.js");
  t(`${plano}: plano.js com o prefixo ${P.prefixo}`, plano_js.includes(`"prefixo": "${P.prefixo}"`));
  t(`${plano}: delivery só no Premium`, plano_js.includes(`"delivery": ${plano === "premium"}`));
  t(`${plano}: nota fiscal em todos`, plano_js.includes(`"notaFiscal": true`));
  t(`${plano}: dono troca a abertura por foto ou vídeo`, ler("dono.html").includes('id="cxAbreFoto"') && ler("dono.html").includes('id="cxAbreVideo"') && ler("dono.html").includes("videoFachada: tipo === \"video\""));
  t(`${plano}: sem clube, Promoções ocupa a linha inteira`, ler("index.html").includes(".semFid .bar{grid-template-columns:1fr}"));
  t(`${plano}: caixinha das promoções em frase simples`, ler("index.html").includes("Quero receber promoções da casa pelo WhatsApp (é opcional)") && !ler("index.html").includes("Não precisa marcar para abrir"));
  for (const f of ["index.html", "garcom.html", "cozinha.html", "dono.html", "equipe.html", "delivery.html", "privacidade.html"])
    t(`${plano}: ${f} já pede a casa no começo`, ler(f).includes("window.QZ_CASA=fetch") && ler(f).includes(`${P.prefixo}_no?select=caminho,valor&loja=eq.`) && ler(f).includes('rel="modulepreload" href="plano.js"'));
  t(`${plano}: abre com a casa guardada e confere o banco por trás`, ler("sistema.js").includes("const linhas = guardada ||") && ler("sistema.js").includes("if (guardada) fresca.then"));
  t(`${plano}: erro em inglês vira português`, ler("sistema.js").includes("export function emPortugues") && !/e\?\.message \|\| "sem conexão"/.test(ler("sistema.js")));
  t(`${plano}: delivery espera o garçom aprovar antes da cozinha`, ler("garcom.html").includes("data-delok") && ler("cozinha.html").includes('p.status !== "aguardando"') && ler("impressoras-modelo.txt").includes("-ne 'aguardando'"));
  t(`${plano}: impressora lê com chave própria, não com a leitura pública`, ler("impressoras-modelo.txt").includes(`/rest/v1/rpc/${P.prefixo}_ler`) && !ler("impressoras-modelo.txt").includes(`${P.prefixo}_no?select`) && ler("impressoras.js").includes(`${P.prefixo}_impressora_chave`));
  t(`${plano}: delivery acompanha pelo ${P.prefixo}_ler`, ler("delivery.html").includes(`rpc("${P.prefixo}_ler"`) && !ler("delivery.html").includes("caminho=in.("));
  t(`${plano}: PIN de fábrica obriga a criar o PIN na primeira entrada`, ler("equipe.js").includes("function criarPin") && ler("equipe.js").includes(`${P.prefixo}_trocar_meu_pin`));
  t(`${plano}: promoções prontas sem cara de espetaria`, !/espet|brasa|pão de alho/i.test(ler("promos.js").replace(/ARTE_ANTIGA = \{[^}]*\}/, "")));
  t(`${plano}: prêmios do clube mudam no painel`, ler("dono.html").includes('id="fcSalvar"') && ler("dono.html").includes("premios: premiosEd"));
  t(`${plano}: mudança da casa vale na hora, sem recarregar`, ler("sistema.js").includes('db.on("casa/config"') && ler("sistema.js").includes("export function aplicarCasa")
    && ["index.html", "garcom.html", "cozinha.html", "delivery.html", "dono.html", "fidelidade.js", "promos.js"].every(f => ler(f).includes("aoTrocarCasa")));
  t(`${plano}: foto ou vídeo da abertura troca com a tela aberta`, ler("index.html").includes("function abertura()") && /aoTrocarCasa\.add\(\(\) => \{\s*abertura\(\)/.test(ler("index.html")));
  t(`${plano}: dono grava a casa sem trocar os objetos que as telas usam`, ler("dono.html").includes("aplicarCasa(nova)") && !ler("dono.html").includes("Object.assign(CONFIG, nova)"));
  t(`${plano}: cliente vê a foto da abertura`, ler("index.html").includes("CONFIG.fachada") && ler("index.html").includes('id="bgFoto"'));
  t(`${plano}: sem casa de cliente dentro do programa`, !existsSync(join(d, "_casas")) || readdirSync(join(d, "_casas")).every(c => c === "queiroz-gestao"));
  t(`${plano}: estoque e pontos só do Completo para cima`, plano_js.includes(`"estoque": ${plano !== "basico"}`) && plano_js.includes(`"fidelidade": ${plano !== "basico"}`));
  for (const f of arquivos(d).filter(f => /\.(html|js|txt|json)$/.test(f) && !f.includes("/vendor/"))) {
    const s = readFileSync(f, "utf8"), rel = f.slice(d.length + 1);
    t(`${plano}: ${rel} sem tabela do modelo (qs_)`, !/\bqs_|qs-vitrine|\bse_no\b|se-vitrine/.test(s));
    t(`${plano}: ${rel} sem versão por trocar`, !s.includes("__VERSAO__"));
    t(`${plano}: ${rel} sem marca de casa fixa`, !/__(LOGO|LOGO_CLARO|CIDADE|SUBTITULO|RESPONSAVEL|LOJA|NOME_MAIUSC)__/.test(s) || ["impressoras-modelo.txt", "impressoras.js"].includes(rel));
    t(`${plano}: ${rel} sem o Sabor escrito dentro`, !/saborespeto|sabor-do-espeto\.vercel|Sabor do Espeto/.test(s));
    if (rel.endsWith(".js")) t(`${plano}: ${rel} sem erro de sintaxe`, sintaxe(rel, s));
    if (rel.endsWith(".html")) [...s.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].forEach((m, i) => t(`${plano}: ${rel} script ${i} sem erro de sintaxe`, sintaxe(rel, m[1])));
  }
  const sis = ler("sistema.js");
  t(`${plano}: o sistema lê a casa pelo endereço`, sis.includes("location.pathname.split(\"/\")[1]"));
  t(`${plano}: realtime na tabela ${P.prefixo}_no e no aviso ${P.prefixo}_sinal`, sis.includes(`tabela: "${P.prefixo}_no"`) && sis.includes(`tabela: "${P.prefixo}_sinal"`));
  t(`${plano}: pedidos e contas só pela função ${P.prefixo}_ler`, sis.includes(`sb.rpc("${P.prefixo}_ler"`));
  t(`${plano}: balde de fotos ${P.prefixo}-vitrine`, ler("midia.js").includes(`"${P.prefixo}-vitrine"`));
  t(`${plano}: a equipe usa as cores da Queiroz`, sis.includes("aplicarCores(EQUIPE ? CORES_QUEIROZ : CORES_CASA)") && ler("painel.css").includes("--p-acento:#FF6A3D"));
  const sql = sqlDoPlano(plano);
  t(`${plano}: SQL só com o prefixo do plano`, !/\bqs_/.test(sql.replace(/regexp_replace\(d, '\\mse_'/g, "")) && sql.includes(`${P.prefixo}_entrega`) === (plano === "premium"));
  t(`${plano}: SQL não deixa qualquer um ler pedidos e contas`, /CREATE POLICY \w+_no_ler[^\n]*/.exec(sql.slice(sql.lastIndexOf("CREATE POLICY " + P.prefixo + "_no_ler")))?.[0].includes("'pedidos'") === false);
  t(`${plano}: SQL tem a leitura protegida, a chave da impressora e a troca do PIN`, [`${P.prefixo}_ler(`, `${P.prefixo}_impressora_chave(`, `${P.prefixo}_trocar_meu_pin(`, `${P.prefixo}_sinal`].every(x => sql.includes(x)));
  t(`${plano}: SQL deixa o cliente ler cardápio e cara da casa`, sql.includes(`'casa'::text, 'cardapio'::text`));
  // reforço de segurança e LGPD (2/1/2027)
  t(`${plano}: SQL com o reforço de segurança`, [`${P.prefixo}_vitrine_pedir(`, `${P.prefixo}_mesas_links(`, `${P.prefixo}_acesso`, `${P.prefixo}-limpeza-diaria`, `${P.prefixo}_priv.dono_forte(`].every(x => sql.includes(x)) && !sql.includes("__P__") && !/^--@/m.test(sql));
  t(`${plano}: Básico fecha troca de pontos e estoque no banco`, sql.includes(`revoke execute on function public.${P.prefixo}_resgatar(`) === (plano === "basico"));
  t(`${plano}: fotos sobem só com licença do servidor`, ler("midia.js").includes(`${P.prefixo}_vitrine_pedir`) && !ler("midia.js").includes(`${P.prefixo}_vitrine_chave`));
  t(`${plano}: plaquinha com o código da mesa`, ler("dono.html").includes(`${P.prefixo}_mesas_links`) && ler("sistema.js").includes("export const MESA_T") && ler("fidelidade.js").includes("p_mt"));
  t(`${plano}: celular manda o recibo e lê só o que é dele`, ler("sistema.js").includes("export const RECIBO") && ler("sistema.js").includes("...DE_FORA()") && ler("delivery.html").includes("p_rc: RECIBO"));
  t(`${plano}: tempo real sem o número do pedido`, ler("sistema.js").includes("grupo !== MESA_DO_LINK") && !ler("sistema.js").includes("buscarPendentes"));
  t(`${plano}: frase da casa não roda código`, ler("sistema.js").includes("htmlSimples(CONFIG[e.dataset.casaHtml])"));
  t(`${plano}: privacidade sem contato de outra casa e com o contato da casa`, !/sabor\.do\.espeto/i.test(ler("privacidade.html")) && ler("privacidade.html").includes('data-casa="contatoPrivacidade"') && ler("dono.html").includes("contatoPrivacidade:"));
  t(`${plano}: delivery com link de privacidade`, ler("delivery.html").includes('href="privacidade.html"'));
  t(`${plano}: cozinha só avisa estoque no plano com estoque`, ler("cozinha.html").includes('if (RECURSO.estoque) avisoEstoque('));
  rmSync(d, { recursive: true, force: true });
}
t("avisos no celular: Básico usa as tabelas do Básico", readFileSync(new URL("../api/avisar.js", import.meta.url), "utf8").includes('basico: "qm"'));
t("teste dos ataques existe para o banco", existsSync(new URL("./seguranca.sql", import.meta.url)));
const vj = vercelJson();
t("vercel: /<casa>/ abre o cardápio", vj.rewrites.some(r => r.destination === "/index.html"));
t("vercel: /<casa>/delivery abre o delivery", vj.rewrites.some(r => r.destination === "/delivery.html"));
t("vercel: os testes rodam antes de publicar", vj.buildCommand.startsWith("node testes/planos.mjs"));
t("vercel.json em dia", existsSync(new URL("../vercel.json", import.meta.url)) && JSON.stringify(JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"))) === JSON.stringify(vj));

// cores: o dono escolhe 3 e o resto sai delas
globalThis.document = undefined;
const { paleta } = await import("data:text/javascript," + encodeURIComponent(readFileSync(new URL("../base/sistema.js", import.meta.url), "utf8").split("// ---------- CADASTRO DA CASA")[0].split("// ---------- CORES ----------")[1].replace(/^/, "")));
const p = paleta({ fundo: "#000000", acento: "#00BF00", tinta: "#FFFFFF" });
t("cores: fundo e destaque do dono", p.fundo === "#000000" && p.acento === "#00BF00" && p.fogo === "#00BF00");
t("cores: tons do meio saem sozinhos", /^#[0-9A-F]{6}$/.test(p.fundo3) && p.fundo3 !== p.fundo && p.apagado !== p.tinta);
t("cores: paleta completa gravada continua igual", paleta({ fundo: "#16110D", fundo2: "#201812", acento: "#CC9338", tinta: "#F7EFE2" }).fundo2 === "#201812");

console.log(`${ok} testes ok, ${falhas} falharam`);
process.exit(falhas ? 1 : 0);
