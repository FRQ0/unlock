'use server';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { criarSessao } from '@/lib/auth';
import { salaoDaLoja } from '@/lib/salao';

/* Entrada do dono no painel com o PIN do salão (o mesmo da equipe).
   4 números são fáceis de chutar, então: 5 erros por aparelho/IP ou 30 erros na loja em 15 min travam. */
const JANELA = 15 * 60e3, POR_IP = 5, POR_LOJA = 30;

type R = { ok: true } | { ok: false; erro: string; tela?: { nome: string; url: string } };

export async function entrarComPin(slug: string, pin: string): Promise<R> {
  if (!/^\d{4}$/.test(pin)) return { ok: false, erro: 'Digite os 4 números.' };
  const { data: loja } = await db().from('pd_lojas').select('id').eq('slug', slug).maybeSingle();
  const salao = loja ? await salaoDaLoja(loja.id) : null;
  if (!loja || !salao) return { ok: false, erro: 'Loja não encontrada.' };

  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'sem-ip';
  const desde = new Date(Date.now() - JANELA).toISOString();
  const [{ count: doIp }, { count: daLoja }] = await Promise.all([
    db().from('hz_tentativa').select('id', { count: 'exact', head: true }).eq('loja', salao.loja).eq('ip', ip).gte('em', desde),
    db().from('hz_tentativa').select('id', { count: 'exact', head: true }).eq('loja', salao.loja).gte('em', desde),
  ]);
  if ((doIp || 0) >= POR_IP || (daLoja || 0) >= POR_LOJA) return { ok: false, erro: 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.' };

  const { data: quem } = await db().from('hz_segredo').select('uid,papel').eq('loja', salao.loja).eq('pin', pin);
  const dono = (quem || []).find((q) => q.papel === 'dono' || q.papel === 'gerente');
  if (!dono) {
    const outro = (quem || [])[0];
    if (outro && salao.site) {
      // PIN certo, mas de quem trabalha no salão: manda para a tela dele (não conta como erro)
      const tela = outro.papel === 'cozinha' ? { nome: 'tela da cozinha', url: `${salao.site}/mesa/cozinha.html` } : { nome: 'tela do garçom', url: `${salao.site}/mesa/garcom.html` };
      return { ok: false, erro: `Esse PIN é da equipe do salão. Ele abre a ${tela.nome}.`, tela };
    }
    await db().from('hz_tentativa').insert({ loja: salao.loja, ip });
    const resta = POR_IP - (doIp || 0) - 1;
    return { ok: false, erro: resta > 0 ? `PIN errado. Mais ${resta} ${resta === 1 ? 'tentativa' : 'tentativas'}.` : 'PIN errado. Espere 15 minutos.' };
  }

  const { data: u } = await db().from('pd_usuarios').select('id').eq('loja_id', loja.id).eq('papel', 'dono').order('criado_em').limit(1).maybeSingle();
  if (!u) return { ok: false, erro: 'Esta loja ainda não tem dono cadastrado no painel.' };
  await criarSessao({ uid: u.id, papel: 'dono', loja_id: loja.id, como: null }, 12);
  return { ok: true };
}
