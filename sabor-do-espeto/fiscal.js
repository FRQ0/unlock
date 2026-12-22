// =====================================================================
//  NOTA FISCAL (NFC-e) · ponto de emissão já preparado
//  O garçom confirma o pagamento → emitirNota() é chamada com a conta e os itens.
//  Hoje está DESLIGADA (CONFIG.fiscal.ativo = false): não emite nada, só marca
//  a conta como "nota pendente", para o dono ver quantas faltariam.
//
//  Para ligar (plano completo no documento "Nota fiscal (NFC-e) no sistema"):
//   1. Certificado digital A1 do CNPJ do Sabor do Espeto (arquivo .pfx + senha)
//   2. Credenciamento para NFC-e na SEF-MG (SIARE) → CSC (código de segurança) e ID do CSC
//   3. Dados do contador: regime tributário, CFOP, NCM e CST/CSOSN de cada item do cardápio
//   4. Conta numa emissora (ex.: Focus NFe) e o token dela na variável EMISSORA_TOKEN da Vercel
//   5. CONFIG.fiscal = { ativo: true } em sistema.js
//  A chamada à emissora acontece no servidor (api/nfce.js), nunca no celular,
//  para o token e o certificado não ficarem expostos.
// =====================================================================
import { CONFIG, db } from "./sistema.js";

export async function emitirNota(conta) {
  if (!conta?.id) return null;
  if (!CONFIG.fiscal?.ativo) {
    await db.patch(`contas/${conta.id}`, { nfce: "pendente" }).catch(() => {});
    return null;
  }
  try {
    const r = await fetch("api/nfce", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ loja: CONFIG.loja, conta: conta.id, mesa: conta.mesa, total: conta.total, partes: conta.partes,
        itens: (conta.itens || []).filter(i => i.preco > 0).map(i => ({ id: i.id, nome: i.nome, qtd: i.qtd, preco: i.preco })) }),
    });
    const res = await r.json().catch(() => ({}));
    await db.patch(`contas/${conta.id}`, { nfce: res.status || (r.ok ? "enviada" : "erro"), ...(res.chave ? { nfceChave: res.chave } : {}) }).catch(() => {});
    return r.ok ? { aviso: "Nota fiscal emitida" } : { aviso: "A nota fiscal não saiu. Ela fica pendente para emitir de novo" };
  } catch (e) {
    console.warn("NFC-e", e);
    await db.patch(`contas/${conta.id}`, { nfce: "erro" }).catch(() => {});
    return { aviso: "A nota fiscal não saiu. Ela fica pendente para emitir de novo" };
  }
}

// ---------- painel do dono: aba "Notas fiscais" ----------
// Os dados fiscais (CNPJ, IE, CSC...) ficam numa tabela fechada (se_fiscal), só com o PIN do dono.
// O certificado A1 (arquivo e senha) NÃO passa por aqui: vai direto para a emissora.
export const PASSOS_FISCAIS = [
  ["ie", "Inscrição estadual ativa em MG"],
  ["certificado", "Certificado digital A1 do CNPJ cadastrado na emissora"],
  ["siare", "Credenciamento para NFC-e no SIARE (Fazenda de MG)"],
  ["produtos", "Dados fiscais dos produtos vindos do contador (NCM, CFOP, CSOSN ou CST)"],
  ["emissora", "Conta na emissora (Focus NFe) ligada ao sistema"],
];
let pinFiscal = null;
export async function lerFiscal(pin) {
  if (!db.sb) throw new Error("A configuração da nota só funciona com o banco online");
  const { data, error } = await db.sb.rpc("se_fiscal_ler", { p_loja: CONFIG.loja, p_pin: String(pin) });
  if (error) throw new Error(/PIN/.test(error.message) ? "PIN do dono errado" : error.message);
  pinFiscal = String(pin);
  return data || {};
}
export async function gravarFiscal(dados) {
  if (!pinFiscal) throw new Error("Confirme o PIN primeiro");
  const { error } = await db.sb.rpc("se_fiscal_gravar", { p_loja: CONFIG.loja, p_pin: pinFiscal, p_dados: dados });
  if (error) throw new Error(error.message);
}
// o que ainda falta para emitir (os campos e os passos marcados pelo dono)
export function faltando(d = {}) {
  const f = [];
  if (!/^\d{14}$/.test(String(d.cnpj || "").replace(/\D/g, ""))) f.push("CNPJ");
  if (!d.inscricao) f.push("inscrição estadual");
  if (!d.regime) f.push("regime tributário");
  if (!d.cscId || !d.csc) f.push("CSC e ID do CSC");
  PASSOS_FISCAIS.forEach(([k, t]) => { if (!d.passos?.[k]) f.push(t.toLowerCase()); });
  return f;
}
