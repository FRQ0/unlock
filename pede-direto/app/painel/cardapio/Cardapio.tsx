'use client';
import { useState } from 'react';
import { Ic } from '@/lib/icones';
import { brl } from '@/lib/formato';
import type { Categoria, Grupo, Produto } from '@/lib/tipos';
import { alternarProduto, excluirCategoria, excluirProduto, moverCategoria, salvarCategoria, salvarProduto } from '../acoes';
import { BotaoAcao, Chave, FormAcao } from '../ui';

export default function Cardapio({ categorias, produtos, soLeitura }: { categorias: Categoria[]; produtos: Produto[]; soLeitura: boolean }) {
  const [editar, setEditar] = useState<Produto | 'novo' | null>(null);
  const [catNova, setCatNova] = useState<string | null>(null);
  const destaques = produtos.filter((p) => p.destaque).length;
  const grupos = [...categorias.map((c) => ({ c, lista: produtos.filter((p) => p.categoria_id === c.id) })), { c: null as Categoria | null, lista: produtos.filter((p) => !p.categoria_id || !categorias.some((c) => c.id === p.categoria_id)) }];

  return (
    <>
      <div className="pn-topo">
        <h1>Cardápio</h1>
        {!soLeitura && <><button className="btn btn-con" onClick={() => setCatNova('')}><Ic n="mais" />Categoria</button><button className="btn btn-pri" onClick={() => setEditar('novo')}><Ic n="mais" />Produto</button></>}
      </div>
      <p className="peq" style={{ marginTop: -12, marginBottom: 18 }}>Liga e desliga em 1 toque. <b>Esgotado</b> mostra o item apagado; <b>No ar</b> desligado esconde. Destaques ({destaques}/5) aparecem animados no topo da loja.</p>

      {catNova !== null && (
        <FormAcao acao={salvarCategoria} className="card linha" style={{ marginBottom: 14, flexWrap: 'wrap' }} onOk={() => setCatNova(null)}>
          <input className="inp" name="nome" placeholder="Nome da categoria (ex.: Pizzas doces)" autoFocus style={{ flex: 1, minWidth: 200 }} />
          <button className="btn btn-pri">Criar</button><button type="button" className="btn btn-txt" onClick={() => setCatNova(null)}>Cancelar</button>
        </FormAcao>
      )}

      {produtos.length === 0 && <div className="card vazio"><b>Seu cardápio está vazio</b>Crie uma categoria e o primeiro produto. Leva 2 minutos.</div>}

      {grupos.map(({ c, lista }, gi) => (c || lista.length) ? (
        <section key={c?.id || 'sem'} className="card" style={{ marginBottom: 14 }}>
          <div className="entre" style={{ marginBottom: 6 }}>
            <h2 className="h3">{c?.nome || 'Sem categoria'} <span className="peq">· {lista.length}</span></h2>
            {c && !soLeitura && (
              <div className="linha" style={{ gap: 4 }}>
                <BotaoAcao acao={() => moverCategoria(c.id, -1)} title="Subir" className="btn btn-con btn-pq">↑</BotaoAcao>
                <BotaoAcao acao={() => moverCategoria(c.id, 1)} title="Descer" className="btn btn-con btn-pq">↓</BotaoAcao>
                <RenomearCat c={c} />
                <BotaoAcao acao={() => excluirCategoria(c.id)} confirmar={`Excluir a categoria "${c.nome}"? Os produtos ficam em "Sem categoria".`} title="Excluir categoria" className="btn btn-perigo btn-pq"><Ic n="lixo" /></BotaoAcao>
              </div>
            )}
          </div>
          {lista.length === 0 && <p className="peq">Nenhum produto aqui ainda.</p>}
          {lista.map((p) => (
            <div key={p.id} className="prod-linha" style={{ opacity: p.ativo ? 1 : 0.5 }}>
              {p.foto_url ? <img src={p.foto_url} alt="" /> : <div className="ph" />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{p.nome}</b> {p.destaque && <span className="tag t-la">Destaque</span>} {p.modelo_url && <span className="tag t-in">3D</span>} {!!p.sugestoes?.length && <span className="tag t-ne">{p.sugestoes.length} sugestão(ões)</span>}
                <div className="peq num">{brl(Number(p.preco))}{p.grupos?.length ? ` · ${p.grupos.length} grupo(s) de opções` : ''}</div>
              </div>
              <label className="linha peq esconde-cel" style={{ gap: 6 }}>Esgotado<Chave marcado={p.esgotado} rotulo="Esgotado" acao={(v) => alternarProduto(p.id, 'esgotado', v)} /></label>
              <label className="linha peq" style={{ gap: 6 }}><span className="esconde-cel">No ar</span><Chave marcado={p.ativo} rotulo="No ar" acao={(v) => alternarProduto(p.id, 'ativo', v)} /></label>
              {!soLeitura && <button className="btn btn-con btn-pq" onClick={() => setEditar(p)} aria-label="Editar"><Ic n="editar" /></button>}
            </div>
          ))}
          {gi === -1 && null}
        </section>
      ) : null)}

      {editar && <Editor p={editar === 'novo' ? null : editar} categorias={categorias} produtos={produtos} onFechar={() => setEditar(null)} />}
    </>
  );
}

function RenomearCat({ c }: { c: Categoria }) {
  const [ab, setAb] = useState(false);
  if (!ab) return <button className="btn btn-con btn-pq" onClick={() => setAb(true)} aria-label="Renomear"><Ic n="editar" /></button>;
  return (
    <FormAcao acao={salvarCategoria} className="linha" style={{ gap: 4 }} onOk={() => setAb(false)}>
      <input type="hidden" name="id" value={c.id} /><input className="inp" name="nome" defaultValue={c.nome} style={{ minHeight: 36, padding: '6px 10px', width: 160 }} autoFocus />
      <button className="btn btn-pri btn-pq">OK</button>
    </FormAcao>
  );
}

function Editor({ p, categorias, produtos, onFechar }: { p: Produto | null; categorias: Categoria[]; produtos: Produto[]; onFechar: () => void }) {
  const [grupos, setGrupos] = useState<Grupo[]>(p?.grupos || []);
  const [sugs, setSugs] = useState<string[]>(p?.sugestoes || []);
  const outros = produtos.filter((x) => x.id !== p?.id);
  const alternarSug = (id: string) => setSugs((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= 3 ? l : [...l, id]));
  const mud = (i: number, g: Partial<Grupo>) => setGrupos((l) => l.map((x, k) => (k === i ? { ...x, ...g } : x)));
  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div className="modal entra" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="entre" style={{ marginBottom: 16 }}><h2 className="h3">{p ? 'Editar produto' : 'Novo produto'}</h2><button className="btn btn-con btn-pq" onClick={onFechar} aria-label="Fechar"><Ic n="x" /></button></div>
        <FormAcao acao={salvarProduto} className="pilha" onOk={onFechar}>
          {p && <input type="hidden" name="id" value={p.id} />}
          <input type="hidden" name="grupos" value={JSON.stringify(grupos)} />
          <input type="hidden" name="sugestoes" value={JSON.stringify(sugs)} />
          <div className="grade" style={{ gridTemplateColumns: '1fr 140px' }}>
            <label className="campo">Nome<input name="nome" required defaultValue={p?.nome} /></label>
            <label className="campo">Preço base (R$)<input name="preco" inputMode="decimal" required defaultValue={p ? String(p.preco).replace('.', ',') : ''} /></label>
          </div>
          <label className="campo">Descrição<textarea name="descricao" rows={2} defaultValue={p?.descricao || ''} placeholder="Ingredientes, tamanho, o que vem" /></label>
          <label className="campo">Categoria
            <select name="categoria_id" defaultValue={p?.categoria_id || categorias[0]?.id || ''}>
              <option value="">Sem categoria</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <div className="grade g2">
            <label className="campo">Foto (JPG, PNG, WebP até 5 MB)<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" capture="environment" />
              {p?.foto_url && <span className="check" style={{ fontWeight: 500 }}><input type="checkbox" name="tirar_foto" />Remover foto atual</span>}</label>
            <label className="check" style={{ alignSelf: 'center' }}><input type="checkbox" name="destaque" defaultChecked={p?.destaque} />Destaque no topo da loja (até 5)</label>
          </div>
          <div className="card" style={{ padding: 14, background: 'var(--grafite)' }}>
            <span className="rot">Combina com (sugestão de acompanhamento)</span>
            <p className="peq" style={{ margin: '6px 0 10px' }}>Até 3 itens que aparecem para o cliente junto com este, para adicionar com um toque. Ex.: pizza → refrigerante, borda, sobremesa. Sem escolher, a loja sugere bebidas e sobremesas sozinha.</p>
            <div className="linha" style={{ flexWrap: 'wrap', gap: 6 }}>
              {outros.map((x) => (
                <button type="button" key={x.id} onClick={() => alternarSug(x.id)} className={`btn btn-pq ${sugs.includes(x.id) ? 'btn-pri' : 'btn-con'}`} aria-pressed={sugs.includes(x.id)}>
                  {sugs.includes(x.id) && <Ic n="ok" />}{x.nome}
                </button>
              ))}
              {outros.length === 0 && <span className="peq">Cadastre outros itens para poder sugerir.</span>}
            </div>
          </div>
          <div className="card" style={{ padding: 14, background: 'var(--grafite)' }}>
            <span className="rot">Ver em 3D (opcional)</span>
            <p className="peq" style={{ margin: '6px 0 10px' }}>Arquivo .glb até 4 MB. O cliente toca em “Ver em 3D”, gira o prato com o dedo e pode colocar na mesa dele, pela câmera, em tamanho real. Use nos carros-chefe.</p>
            <div className="grade" style={{ gridTemplateColumns: '1fr 170px' }}>
              <label className="campo">Modelo 3D (.glb)<input type="file" name="modelo" accept=".glb,model/gltf-binary" />{p?.modelo_url && <span className="check" style={{ fontWeight: 500 }}><input type="checkbox" name="tirar_modelo" />Remover 3D</span>}</label>
              <label className="campo">Tamanho real (cm)<input name="tamanho_cm" inputMode="decimal" defaultValue={p?.tamanho_cm ? String(p.tamanho_cm).replace('.', ',') : ''} placeholder="Ex.: 30" /><small>Maior medida: diâmetro da pizza, largura do lanche. Se a opção de tamanho tiver “cm” no nome (ex.: Grande 35 cm), vale ela.</small></label>
            </div>
          </div>

          <div>
            <div className="entre"><span className="rot">Opções (tamanho, borda, adicionais)</span>
              <button type="button" className="btn btn-txt btn-pq" onClick={() => setGrupos((g) => [...g, { nome: '', min: 0, max: 1, opcoes: [{ nome: '', preco: 0 }] }])}><Ic n="mais" />Grupo</button></div>
            {grupos.length === 0 && <p className="peq">Sem opções. Use para "Tamanho" (obrigatório, escolhe 1) ou "Adicionais" (opcional, até 3).</p>}
            {grupos.map((g, i) => (
              <div key={i} className="card" style={{ padding: 14, marginTop: 10, background: 'var(--grafite)' }}>
                <div className="grade" style={{ gridTemplateColumns: '1fr 90px 90px auto', alignItems: 'end' }}>
                  <label className="campo">Nome do grupo<input value={g.nome} onChange={(e) => mud(i, { nome: e.target.value })} placeholder="Ex.: Tamanho" /></label>
                  <label className="campo">Mínimo<input type="number" min={0} value={g.min} onChange={(e) => mud(i, { min: Number(e.target.value) })} /></label>
                  <label className="campo">Máximo<input type="number" min={1} value={g.max} onChange={(e) => mud(i, { max: Number(e.target.value) })} /></label>
                  <button type="button" className="btn btn-perigo btn-pq" onClick={() => setGrupos((l) => l.filter((_, k) => k !== i))} aria-label="Remover grupo"><Ic n="lixo" /></button>
                </div>
                <p className="peq" style={{ margin: '6px 0' }}>Mínimo 1 = obrigatório. Máximo 1 = escolhe só uma.</p>
                {g.opcoes.map((o, k) => (
                  <div key={k} className="grade" style={{ gridTemplateColumns: '1fr 110px auto', marginTop: 6 }}>
                    <input className="inp" value={o.nome} placeholder="Opção (ex.: Grande)" onChange={(e) => mud(i, { opcoes: g.opcoes.map((x, j) => (j === k ? { ...x, nome: e.target.value } : x)) })} />
                    <input className="inp" inputMode="decimal" value={String(o.preco)} placeholder="+ R$" onChange={(e) => mud(i, { opcoes: g.opcoes.map((x, j) => (j === k ? { ...x, preco: Number(e.target.value.replace(',', '.')) || 0 } : x)) })} />
                    <button type="button" className="btn btn-con btn-pq" onClick={() => mud(i, { opcoes: g.opcoes.filter((_, j) => j !== k) })} aria-label="Remover opção"><Ic n="x" /></button>
                  </div>
                ))}
                <button type="button" className="btn btn-txt btn-pq" onClick={() => mud(i, { opcoes: [...g.opcoes, { nome: '', preco: 0 }] })}><Ic n="mais" />Opção</button>
              </div>
            ))}
          </div>
          <div className="entre" style={{ marginTop: 6 }}>
            {p ? <BotaoAcao acao={async () => { const r = await excluirProduto(p.id); onFechar(); return r; }} confirmar={`Excluir "${p.nome}" de vez?`} className="btn btn-perigo"><Ic n="lixo" />Excluir</BotaoAcao> : <span />}
            <button className="btn btn-pri">Salvar produto</button>
          </div>
        </FormAcao>
      </div>
    </div>
  );
}
