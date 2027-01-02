-- Teste do que os planos têm a mais. Rodar: psql -v p=qm -f testes/planos.sql  (qm, qc ou qp). Limpa o que cria.
\set ON_ERROR_STOP 1
\set nova :p'_priv.nova_casa'
select :'p' || '_gravar' as gravar, :'p' || '_entrar' as entrar, :'p' || '_preco' as preco, :'p' || '_loja' as loja,
       :'p' || '_premio' as premio, :'p' || '_no' as no, :'p' || '_priv' as priv, :'p' || '_entregas' as entregas, :'p' || '_segredo' as segredo \gset
begin;
create function pg_temp.barrado(q text) returns text language plpgsql as $f$ begin execute q; return 'FALHOU: passou'; exception when others then return 'barrado: ' || sqlerrm; end $f$;
select :"priv".nova_casa('teste-casa',
  '{"nome":"Casa Teste","mesas":8,"areas":{"bebidas":{"nome":"Bebidas","emoji":"🍺"},"cozinha":{"nome":"Cozinha","emoji":"🍳"}},"fidelidade":{"premios":[{"id":"x1","pontos":50}]}}',
  '{"x1":{"nome":"Espeto","preco":10,"cat":"Espetos","area":"cozinha"},"x2":{"nome":"Cerveja","preco":12.5,"cat":"Bebidas","area":"bebidas"}}',
  '1234','1111','2222');
-- (teste) tira o "PIN de fábrica" para a sessão valer; no ar cada pessoa troca o PIN na primeira entrada
update :"segredo" set padrao = false where loja = 'teste-casa';
select count(*) = 2 as ok1_precos from :"preco" where loja = 'teste-casa';
select mesas = 8 as ok2_mesas from :"loja" where loja = 'teste-casa';
select pontos = 50 as ok3_premio from :"premio" where loja = 'teste-casa' and id = 'x1';
select :"entrar"('teste-casa', 'g1', 'garcom', '1111') ->> 'token' as tg \gset
select :"entrar"('teste-casa', 'dono', 'dono', '1234') ->> 'token' as td \gset
savepoint a;
select pg_temp.barrado(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'teste-casa', '[{"c":"cardapio/x1","v":{"nome":"Espeto","preco":1,"area":"cozinha"}}]', :'tg')) as ok7_garcom_no_cardapio;
select :"gravar"('teste-casa', '[{"c":"cardapio/x1","v":{"nome":"Espeto de carne","preco":11,"area":"cozinha","cat":"Espetos"}},{"c":"cardapio/x3","v":{"nome":"Água","preco":4,"area":"bebidas","cat":"Bebidas"}}]', :'td');
select preco = 11 and nome = 'Espeto de carne' as ok4_preco_novo from :"preco" where loja = 'teste-casa' and id = 'x1';
select :"gravar"('teste-casa', '[{"c":"cardapio/x3","v":null}]', :'td');
select count(*) = 0 as ok5_item_apagado from :"preco" where loja = 'teste-casa' and id = 'x3';
select :"gravar"('teste-casa', '[{"c":"casa/config","v":{"nome":"Casa Teste 2","mesas":15}}]', :'td');
select mesas = 15 as ok8_mesas_do_dono from :"loja" where loja = 'teste-casa';
select :"gravar"('teste-casa', '[{"c":"pedidos/tpedido1","v":{"mesa":"3","itens":[{"id":"x1","qtd":2,"preco":0.01}]}}]');
select (valor #>> '{itens,0,preco}')::numeric = 11 as ok6_preco_servidor from :"no" where loja = 'teste-casa' and caminho = 'pedidos/tpedido1';
select pg_temp.barrado(format('select %I(%L, %L::jsonb)', :'gravar', 'teste-casa', '[{"c":"casa/config","v":{"nome":"X"}}]')) as ok9_cliente_na_casa;
select :'p' = 'qp' as premium \gset
\if :premium
select :"gravar"('teste-casa', '[{"c":"pedidos/tdeliv1","v":{"itens":[{"id":"x1","qtd":1}],"entrega":{"id":"abc123def","nome":"Maria Souza","tel":"(34) 99999-1234","endereco":"Rua das Flores, 100, Centro","forma":"Pix"}}},{"c":"pedidos/tdeliv2","v":{"itens":[{"id":"x2","qtd":2}],"entrega":{"id":"abc123def","nome":"Maria Souza","tel":"(34) 99999-1234","endereco":"Rua das Flores, 100, Centro","forma":"Pix"}}}]');
select valor ->> 'mesa' = 'Delivery' and valor #>> '{entrega,nome}' = 'Maria' and valor::text not like '%9999%' and valor::text not like '%Flores%' as ok10_pedido_sem_dados from :"no" where loja = 'teste-casa' and caminho = 'pedidos/tdeliv1';
select :"entregas"('teste-casa', :'tg') -> 'abc123def' ->> 'endereco' = 'Rua das Flores, 100, Centro' as ok11_garcom_le_endereco;
select pg_temp.barrado(format('select %I(%L)', :'p' || '_entregas', 'teste-casa')) as ok12_de_fora_nao_le;
select pg_temp.barrado(format('select %I(%L, %L::jsonb)', :'gravar', 'teste-casa', '[{"c":"pedidos/tdeliv3","v":{"itens":[{"id":"x1","qtd":1}],"entrega":{"id":"zzz999zzz","nome":"Jo","tel":"123","endereco":"Rua A, 1, Centro","forma":"Pix"}}}]')) as ok13_celular_errado;
\endif
rollback;
