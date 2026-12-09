import { exigirLoja } from '@/lib/auth';
import { db } from '@/lib/db';
import type { Categoria, Produto } from '@/lib/tipos';
import Cardapio from './Cardapio';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { lojaId, sessao } = await exigirLoja();
  const [c, p] = await Promise.all([
    db().from('pd_categorias').select('*').eq('loja_id', lojaId).order('ordem'),
    db().from('pd_produtos').select('*').eq('loja_id', lojaId).order('ordem'),
  ]);
  return <Cardapio categorias={(c.data || []) as Categoria[]} produtos={(p.data || []) as Produto[]} soLeitura={sessao.papel === 'atendente'} />;
}
