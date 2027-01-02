-- Duas casas no mesmo plano: a casa A tenta ler ou mudar qualquer coisa da casa B (e a B continua funcionando).
--   psql -v p=qp -f testes/duas-casas.sql   (qm, qc ou qp). Rodar num banco de TESTE; tudo é desfeito no fim.
-- Cada linha: nome = t (passou). "FALHOU" ou f = a casa A alcançou a casa B.
\set ON_ERROR_STOP 1
\pset tuples_only on
select :'p' || '_gravar' as gravar, :'p' || '_entrar' as entrar, :'p' || '_ler' as ler, :'p' || '_no' as no, :'p' || '_priv' as priv,
       :'p' || '_segredo' as segredo, :'p' || '_sinal' as sinal, :'p' || '_cartao_abrir' as abrir, :'p' || '_cartao_apagar' as apagar,
       :'p' || '_resgatar' as resgatar, :'p' || '_mesas_links' as links, :'p' || '_vitrine_pedir' as vped, :'p' || '_vitrine_pode_tipo' as vpode,
       :'p' || '_mesa_marcar' as marcar, :'p' || '_copia' as copia, :'p' || '_cartao_seg' as cseg, :'p' || '_ler_cartao' as lcartao,
       :'p' || '_estoque_ler' as eler, :'p' || '_estoque_salvar' as esalvar, :'p' || '_estoque_mexer' as emexer, :'p' || '_estoque_apagar' as eapagar,
       :'p' || '_fiscal_ler' as fler, :'p' || '_fiscal_gravar' as fgravar, :'p' || '_impressora_chave' as imp, :'p' || '_nomes' as nomes,
       :'p' || '_salvar_pessoa' as pessoa, :'p' || '_trocar_meu_pin' as tpin, :'p' || '_midia_gravar' as midia, :'p' || '_vitrine_gravar' as vgravar,
       :'p' || '_aviso_gravar' as aviso, :'p' || '_sair' as sair, :'p' || '_estoque' as est, :'p' = 'qm' as basico \gset
begin;
-- nega: a chamada tem que falhar ou voltar vazia/false/erro
create function pg_temp.nega(q text) returns text language plpgsql as $f$ declare r text; begin execute q into r;
  if r is null or r in ('false', '[]', 'null', '{}', '') or r like '%"erro"%' then return 't'; end if; return 'FALHOU: ' || left(r, 120);
  exception when others then return 't'; end $f$;
create function pg_temp.barra(q text) returns text language plpgsql as $f$ declare r text; begin execute q into r;
  if r = 'false' or r like '%"erro"%' then return 't'; end if; return 'FALHOU: passou ' || coalesce(left(r, 80), ''); exception when others then return 't'; end $f$;
-- foto de tudo que a casa B tem no banco (menos os registros de acesso e contadores, que mudam sozinhos)
create function pg_temp.foto(pre text, lj text) returns text language plpgsql as $f$ declare t text; acc text := ''; h text; begin
  for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name)
    where c.table_schema = 'public' and c.column_name = 'loja' and x.table_type = 'BASE TABLE' and c.table_name like pre || '\_%'
    and c.table_name !~ '_(acesso|limite|trava|sinal|log|sessao|copia)$' order by 1 loop
    execute format('select md5(coalesce(string_agg(x::text, %L order by x::text), %L)) from %I x where loja = %L', ',', '', t, lj) into h;
    acc := acc || t || ':' || h || ' ';
  end loop; return acc; end $f$;
create function pg_temp.passa(q text) returns boolean language plpgsql as $f$ begin execute q; return true; exception when others then raise notice 'recusou: %', sqlerrm; return false; end $f$;
select :"priv".nova_casa('casa-a', '{"nome":"Casa A","mesas":8,"fidelidade":{"pontosPorReal":1,"intervaloHoras":12,"premios":[{"id":"x1","pontos":50}]}}',
  '{"x1":{"nome":"Espeto","preco":10,"cat":"Espetos","area":"cozinha"}}', '4821', '7395', '6104');
select :"priv".nova_casa('casa-b', '{"nome":"Casa B","mesas":8,"fidelidade":{"pontosPorReal":1,"intervaloHoras":12,"premios":[{"id":"x1","pontos":50}]}}',
  '{"x1":{"nome":"Sushi","preco":40,"cat":"Sushi","area":"cozinha"}}', '5932', '8406', '7215');
update :"segredo" set padrao = false where loja in ('casa-a', 'casa-b');
select :"entrar"('casa-a', 'dono', 'dono', '4821') ->> 'token' as tda, :"entrar"('casa-a', 'g1', 'garcom', '7395') ->> 'token' as tga,
       :"entrar"('casa-b', 'dono', 'dono', '5932') ->> 'token' as tdb, :"entrar"('casa-b', 'g1', 'garcom', '8406') ->> 'token' as tgb \gset
select (:"links"('casa-a', :'tda') ->> '3') as ta3, (:"links"('casa-b', :'tdb') ->> '3') as tb3 \gset
-- movimento na casa B: pedido de cliente, chamado e pedido do garçom
select :"gravar"('casa-b', format('[{"c":"pedidos/b1","v":{"mesa":"3","rc":"%s","itens":[{"id":"x1","qtd":1}]}}]', repeat('b', 32))::jsonb);
select :"gravar"('casa-b', format('[{"c":"chamados/bch","v":{"mesa":"3","tipo":"garcom","rc":"%s"}}]', repeat('b', 32))::jsonb);
select :"gravar"('casa-b', '[{"c":"pedidos/b2","v":{"mesa":"3","area":"cozinha","origem":"garcom","status":"novo","pago":false,"itens":[{"id":"x1","qtd":1}]}}]', :'tgb');
\if :basico
\else
select :"esalvar"('casa-b', '5932', '{"nome":"Arroz","unidade":"kg","saldo":10}'::jsonb, :'tdb') as eid \gset
select :"abrir"('casa-b', 'Maria Souza', '34999991234', true) as cb \gset
select (:'cb'::jsonb ->> 'k') as kb, (:'cb'::jsonb ->> 's') as sb \gset
update :"no" set valor = valor || '{"pontos":100}' where loja = 'casa-b' and caminho = 'cartoes/' || :'kb';
\endif
select pg_temp.passa(format('select %I(%L, %L, %L::jsonb, %L)', :'fgravar', 'casa-b', '5932', '{"cnpj":"12345678000199","ambiente":"homologacao"}', :'tdb')) as fiscal_b_ok;
select pg_temp.foto(:'p', 'casa-b') as antes_b \gset

-- 1. PIN e sessão
select 'd01_pin_de_a_nao_abre_b', :"entrar"('casa-b', 'dono', 'dono', '4821') ? 'erro';
select 'd02_token_dono_a_muda_cardapio_b', pg_temp.barra(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'casa-b', '[{"c":"cardapio/x1","v":{"nome":"X","preco":0}}]', :'tda'));
select 'd03_garcom_a_marca_pago_em_b', pg_temp.barra(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'casa-b', '[{"c":"pedidos/b1/pago","v":true}]', :'tga'));
select :"gravar"('casa-b', '[{"c":"pedidos/a9","v":{"mesa":"3","origem":"garcom","status":"pronto","pago":true,"itens":[{"id":"x1","qtd":1,"preco":0}]}}]', :'tga');
-- com o token de A, a casa B trata como um cliente qualquer sem código da mesa: preço do cardápio de B, não pago, sem selo de "na mesa"
select 'd04_token_a_vira_cliente_comum_em_b', valor ->> 'origem' = 'mesa' and valor ->> 'pago' = 'false' and valor ->> 'status' = 'novo'
  and (valor #>> '{itens,0,preco}')::numeric = 40 and not valor ? 'naMesa' from :"no" where loja = 'casa-b' and caminho = 'pedidos/a9';
delete from :"no" where loja = 'casa-b' and caminho = 'pedidos/a9';
select 'd05_dono_a_muda_equipe_b', pg_temp.barra(format('select %I(%L, %L, %L::jsonb, %L::jsonb, %L)', :'pessoa', 'casa-b', 'g9', '{"pin":"1111","papel":"dono"}', '{"nome":"X"}', :'tda'));
select 'd06_dono_a_troca_pin_em_b', pg_temp.barra(format('select %I(%L, %L, %L, %L)', :'tpin', 'casa-b', '4821', '1234', :'tda'));
-- 2. leitura
select 'd07_equipe_a_le_pedidos_b', :"ler"('casa-b', 'pedidos', :'tga') = '[]'::jsonb;
select 'd08_equipe_a_le_contas_b', pg_temp.nega(format('select %I(%L, %L, %L)', :'ler', 'casa-b', 'contas', :'tda'));
select 'd09_codigo_mesa_a_em_b', :"ler"('casa-b', 'pedidos', null, '3', p_mt => :'ta3') = '[]'::jsonb;
select 'd10_recibo_de_b_na_casa_a', :"ler"('casa-a', 'pedidos', p_rc => repeat('b', 32)) = '[]'::jsonb;
select 'd11_links_b_com_dono_a', pg_temp.nega(format('select %I(%L, %L)', :'links', 'casa-b', :'tda'));
\if :basico
\else
select 'd12_nomes_clientes_b', pg_temp.nega(format('select %I(%L, %L::text[], %L)', :'nomes', 'casa-b', '{' || :'kb' || '}', :'tda'));
\endif
select 'd13_impressora_b', pg_temp.nega(format('select %I(%L, %L)', :'imp', 'casa-b', :'tda'));
select 'd14_fiscal_b', pg_temp.nega(format('select %I(%L, %L, %L)', :'fler', 'casa-b', '4821', :'tda')) = 't'
   and pg_temp.barra(format('select %I(%L, %L, %L::jsonb, %L)', :'fgravar', 'casa-b', '4821', '{"cnpj":"1"}', :'tda')) = 't';
select 'd15_aviso_de_a_nao_vai_para_b', pg_temp.barra(format('select %I(%L, %L, %L::jsonb, %L)', :'aviso', 'casa-b', 'x', '{"t":1}', :'tda'));
select 'd16_chamado_b_cancelado_de_a', pg_temp.barra(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'casa-b', '[{"c":"chamados/bch","v":null}]', :'tga'));
-- 3. fotos e vídeos
select :"vped"('casa-a', '4821', 'subir', null, 'jpg', :'tda') as arqa \gset
select 'd17_foto_de_a_fica_na_pasta_a', :'arqa' like 'casa-a/%';
select 'd18_licenca_de_b_com_pin_a', pg_temp.barra(format('select %I(%L, %L, %L, null, %L, %L)', :'vped', 'casa-b', '4821', 'subir', 'jpg', :'tda'));
select 'd19_apagar_foto_de_b', pg_temp.nega(format('select %I(%L, %L, %L, %L, null, %L)', :'vped', 'casa-a', '4821', 'apagar', 'casa-b/a.jpg', :'tda')) = 't'
   and not :"vpode"('casa-b/a.jpg', 'apagar') and not :"vpode"('casa-b/novo.jpg', 'subir');
select 'd20_vitrine_e_midia_de_b', pg_temp.barra(format('select %I(%L, %L, %L::jsonb, %L)', :'vgravar', 'casa-b', '4821', '[]', :'tda')) = 't'
   and pg_temp.barra(format('select %I(%L, %L, %L, %L::jsonb, %L)', :'midia', 'casa-b', '4821', 'x1', '{"url":"y"}', :'tda')) = 't';
\if :basico
\else
-- 4. estoque
select 'd21_estoque_b_controle', exists (select 1 from :"est" where loja = 'casa-b' and id = :'eid' and saldo = 10);
select 'd22_ler_estoque_b', pg_temp.nega(format('select %I(%L, %L, %L)', :'eler', 'casa-b', '4821', :'tda'));
select 'd23_mexer_estoque_b', pg_temp.barra(format('select %I(%L, %L, %L::jsonb, %L)', :'esalvar', 'casa-b', '4821', format('{"id":"%s","nome":"X"}', :'eid'), :'tda')) = 't'
   and pg_temp.barra(format('select %I(%L, %L, %L, %L, %s, null, %L)', :'emexer', 'casa-b', '4821', :'eid', 'saida', 5, :'tda')) = 't'
   and pg_temp.barra(format('select %I(%L, %L, %L, %L)', :'eapagar', 'casa-b', '4821', :'eid', :'tda')) = 't';
-- 5. clientes e clube
select :"abrir"('casa-a', 'Maria Souza', '34999991234', true) as ca \gset
select (:'ca'::jsonb ->> 'k') as ka, (:'ca'::jsonb ->> 's') as sa \gset
select 'd24_mesmo_celular_cartoes_separados', :'ka' <> :'kb';
select 'd25_cartao_a_le_cartao_b', pg_temp.nega(format('select %I(%L, %L, %L)', :'lcartao', 'casa-b', :'kb', :'sa'));
select 'd26_cartao_a_troca_pontos_b', pg_temp.nega(format('select %I(%L, %L, %L, %L, %L, null, %L)', :'resgatar', 'casa-b', '3', :'kb', 'x1', :'sa', :'tb3'));
select 'd27_dono_a_apaga_cliente_b', :"apagar"('casa-b', :'kb', null, :'tda') = false;
select 'd28_garcom_a_da_pontos_em_b', pg_temp.barra(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'casa-b', format('[{"c":"cartoes/%s/pontos","v":999}]', :'kb'), :'tga'));
select 'd29_cliente_b_segue_com_pontos', (valor ->> 'pontos')::int = 100 from :"no" where loja = 'casa-b' and caminho = 'cartoes/' || :'kb';
select 'd30_apagar_cliente_a_nao_mexe_b', :"apagar"('casa-a', :'ka', :'sa') and exists (select 1 from :"no" where loja = 'casa-b' and caminho = 'cartoes/' || :'kb');
\endif
-- 6. tempo real, limpeza e cópias ficam na casa certa
select 'd31_aviso_tempo_real_so_da_casa', not exists (select 1 from :"sinal" where loja = 'casa-a' and caminho like 'pedidos/3%');
select :"priv".copiar('casa-a');
select 'd32_copia_de_a_sem_nada_de_b', dados::text not like '%Sushi%' and dados::text not like '%bbbbbbbb%' from :"copia" where loja = 'casa-a';
select :"priv".limpar('casa-a');
select 'd33_sair_de_b_com_token_a', pg_temp.passa(format('select %I(%L, %L)', :'sair', 'casa-b', :'tda')) and :"ler"('casa-a', 'pedidos', :'tda') is not null;
select 'd34_casa_b_intacta', pg_temp.foto(:'p', 'casa-b') = :'antes_b';
select 'd35_equipe_b_segue_entrando', (:"ler"('casa-b', 'pedidos', :'tgb') ->> 0) is not null;
-- 7. criar casa com código já usado é recusado, e a casa que existia fica igual
select pg_temp.foto(:'p', 'casa-b') as antes_b2 \gset
select 'd36_codigo_repetido_recusado', pg_temp.barra(format('select %s.nova_casa(%L, %L::jsonb, %L::jsonb, %L, %L, %L)', :'priv', 'casa-b', '{"nome":"Outra"}', '{"x1":{"nome":"Troca","preco":1}}', '1357', '2468', '3579'));
select 'd37_casa_b_nao_mudou', pg_temp.foto(:'p', 'casa-b') = :'antes_b2';
select 'd38_atualizar_de_proposito', pg_temp.passa(format('select %s.nova_casa(%L, %L::jsonb, %L::jsonb, %L, %L, %L, p_atualizar => true)', :'priv', 'casa-b', '{"nome":"Casa B","mesas":8}', '{}', '1357', '2468', '3579'));
select 'd99_fim', true;
rollback;
