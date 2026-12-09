import QRCode from 'qrcode';
import { exigirDono } from '@/lib/auth';
import { siteUrl } from '@/lib/site';
import { corValida, textoSobre } from '@/lib/cor';
import BotaoImprimir from './BotaoImprimir';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Panfleto da sacola' };

export default async function Pagina() {
  const { loja } = await exigirDono();
  const url = `${await siteUrl()}/${loja.slug}?origem=sacola-ifood${loja.cupom_sacola ? `&cupom=${loja.cupom_sacola}` : ''}`;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 500 });
  const cor = corValida(loja.cor), txt = textoSobre(cor);
  const f = loja.fidelidade;
  const Folheto = () => (
    <div className="fl" style={{ ['--c' as string]: cor, ['--t' as string]: txt }}>
      <div className="fl-topo">
        {loja.logo_url ? <img src={loja.logo_url} alt="" /> : null}
        <b>{loja.nome}</b>
      </div>
      <div className="fl-oferta">{loja.oferta_sacola || 'Na próxima, peça direto com a gente'}</div>
      <img className="fl-qr" src={qr} alt="QR Code" />
      <div className="fl-passo">Aponte a câmera e peça direto{loja.cupom_sacola ? <> com o cupom <b>{loja.cupom_sacola}</b></> : null}</div>
      {f?.tipo === 'selos' && <div className="fl-fid">Cartão fidelidade: {f.meta} pedidos diretos = {f.premio}</div>}
      {f?.tipo === 'cashback' && <div className="fl-fid">{f.cashback_pct}% de volta em todo pedido direto</div>}
      {loja.whatsapp && <div className="fl-zap">WhatsApp ({loja.whatsapp.slice(0, 2)}) {loja.whatsapp.slice(2, -4)}-{loja.whatsapp.slice(-4)}</div>}
    </div>
  );
  return (
    <div className="fl-pagina">
      <style>{`
        .pn-lado,.pn-cel{display:none!important}.pn{display:block}.pn-corpo{padding:20px}
        .fl-pagina{color:#0E1116}
        .fl-folha{width:210mm;height:297mm;background:#fff;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;margin:0 auto;box-shadow:0 20px 50px rgba(0,0,0,.4)}
        .fl{border:1px dashed #C9C3B8;padding:9mm 8mm;display:flex;flex-direction:column;align-items:center;text-align:center;gap:3.5mm;font-family:var(--f)}
        .fl-topo{display:flex;align-items:center;gap:3mm;font-size:17pt;font-weight:800;letter-spacing:-.02em}
        .fl-topo img{width:13mm;height:13mm;border-radius:3.5mm;object-fit:cover}
        .fl-oferta{background:var(--c);color:var(--t);font-weight:800;font-size:14pt;line-height:1.15;padding:3mm 4mm;border-radius:3mm;letter-spacing:-.01em}
        .fl-qr{width:46mm;height:46mm}
        .fl-passo{font-size:11pt;font-weight:600}
        .fl-fid{font-size:10pt;border:1.5px solid var(--c);border-radius:99px;padding:1.5mm 4mm;font-weight:700}
        .fl-zap{font-size:9.5pt;color:#5B6372;margin-top:auto}
        @media print{@page{size:A4;margin:0}.nao-imprime{display:none!important}.fl-folha{box-shadow:none;margin:0}.pn-corpo{padding:0!important}body{background:#fff}}
      `}</style>
      <div className="nao-imprime entre" style={{ maxWidth: '210mm', margin: '0 auto 16px', color: 'var(--creme)' }}>
        <a href="/painel/desmame" className="btn btn-con btn-pq">← Voltar</a>
        <span className="peq">4 panfletos por folha A4. Corte nas linhas.</span>
        <BotaoImprimir />
      </div>
      <div className="fl-folha"><Folheto /><Folheto /><Folheto /><Folheto /></div>
    </div>
  );
}
