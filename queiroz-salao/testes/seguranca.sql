-- Teste dos ataques (vídeo do hacker) contra o banco de um plano. Rodar num banco de TESTE:
--   psql -v p=qp -f testes/seguranca.sql   (qm, qc ou qp). Tudo dentro de uma transação que é desfeita no fim.
-- Cada linha mostra ok_... = t (passou) ou "barrado: ..." quando o ataque tinha que ser recusado.
\set ON_ERROR_STOP 1
\pset tuples_only on
select :'p' || '_gravar' as gravar, :'p' || '_entrar' as entrar, :'p' || '_ler' as ler, :'p' || '_no' as no, :'p' || '_priv' as priv,
       :'p' || '_segredo' as segredo, :'p' || '_sinal' as sinal, :'p' || '_cartao_abrir' as abrir, :'p' || '_cartao_apagar' as apagar,
       :'p' || '_resgatar' as resgatar, :'p' || '_mesas_links' as links, :'p' || '_vitrine_pedir' as vped, :'p' || '_vitrine_pode_tipo' as vpode,
       :'p' || '_mesa_marcar' as marcar, :'p' || '_copia' as copia, :'p' || '_cartao_seg' as cseg, :'p' || '_acesso' as acesso, :'p' = 'qp' as premium, :'p' = 'qm' as basico \gset
begin;
create function pg_temp.barrado(q text) returns text language plpgsql as $f$ begin execute q; return 'FALHOU: passou'; exception when others then return 'barrado: ' || sqlerrm; end $f$;
create function pg_temp.passa(q text) returns boolean language plpgsql as $f$ begin execute q; return true; exception when others then raise notice 'recusou: %', sqlerrm; return false; end $f$;
create function pg_temp.ip(i text) returns void language sql as $f$ select set_config('request.headers', json_build_object('x-real-ip', i)::text, true) $f$;
select :"priv".nova_casa('teste-seg', '{"nome":"Casa Teste","mesas":8,"fidelidade":{"pontosPorReal":1,"intervaloHoras":12,"premios":[{"id":"x1","pontos":50}]}}',
  '{"x1":{"nome":"Espeto","preco":10,"cat":"Espetos","area":"cozinha"},"x2":{"nome":"Cerveja","preco":12.5,"cat":"Bebidas","area":"bebidas"}}', '4821', '7395', '6104');
update :"segredo" set padrao = false where loja = 'teste-seg';
select :"entrar"('teste-seg', 'g1', 'garcom', '7395') ->> 'token' as tg \gset
select :"entrar"('teste-seg', 'dono', 'dono', '4821') ->> 'token' as td \gset
select (:"links"('teste-seg', :'td') ->> '3') as t3, (:"links"('teste-seg', :'td') ->> '4') as t4 \gset

-- 1. marcar pago, apagar tudo, dar pontos, mudar cardápio sem login
select 'ok01_pago_sem_login', pg_temp.barrado(format('select %I(%L, %L::jsonb)', :'gravar', 'teste-seg', '[{"c":"pedidos/abc/pago","v":true}]'));
select 'ok02_apagar_tudo', pg_temp.barrado(format('select %I(%L, %L::jsonb)', :'gravar', 'teste-seg', '[{"c":"pedidos","v":null}]'));
select 'ok03_pontos_sem_login', pg_temp.barrado(format('select %I(%L, %L::jsonb)', :'gravar', 'teste-seg', '[{"c":"cartoes/k1/pontos","v":999}]'));
select 'ok04_cardapio_sem_login', pg_temp.barrado(format('select %I(%L, %L::jsonb)', :'gravar', 'teste-seg', '[{"c":"cardapio/x1","v":{"nome":"X","preco":0}}]'));
-- 2. preço forjado no celular: o servidor usa o do cardápio
select :"gravar"('teste-seg', format('[{"c":"pedidos/cli1","v":{"mesa":"3","rc":"%s","itens":[{"id":"x1","qtd":2,"preco":0.01}]}}]', repeat('a', 32))::jsonb);
select 'ok05_preco_do_servidor', (valor #>> '{itens,0,preco}')::numeric = 10 and valor ->> 'pago' = 'false' from :"no" where loja = 'teste-seg' and caminho = 'pedidos/cli1';
select 'ok06_recibo_embaralhado', valor ->> 'rh' is not null and valor::text not like '%aaaaaaaa%' from :"no" where loja = 'teste-seg' and caminho = 'pedidos/cli1';
-- 3. ler a mesa dos outros
select 'ok07_mesa_sem_codigo', :"ler"('teste-seg', 'pedidos', null, '3') = '[]'::jsonb;
select 'ok08_codigo_de_outra_mesa', :"ler"('teste-seg', 'pedidos', null, '3', p_mt => :'t4') = '[]'::jsonb;
select 'ok09_codigo_certo', jsonb_array_length(:"ler"('teste-seg', 'pedidos', null, '3', p_mt => :'t3')) = 1;
select 'ok10_recibo_le_o_seu', jsonb_array_length(:"ler"('teste-seg', 'pedidos', p_rc => repeat('a', 32))) = 1;
select 'ok11_recibo_de_outro', :"ler"('teste-seg', 'pedidos', p_rc => repeat('b', 32)) = '[]'::jsonb;
select 'ok12_leitura_sem_recibo_cru', :"ler"('teste-seg', 'pedidos', p_rc => repeat('a', 32))::text not like '%"rh"%';
select 'ok13_contas', pg_temp.barrado(format('select %I(%L, %L)', :'ler', 'teste-seg', 'contas'));
select 'ok14_equipe_le_tudo', jsonb_array_length(:"ler"('teste-seg', 'pedidos', :'tg')) = 1;
-- 4. tempo real sem o número do pedido
select 'ok15_aviso_so_da_mesa', bool_and(caminho ~ '^[a-z]+/([0-9]+|Delivery|_)$') and count(*) > 0 from :"sinal" where loja = 'teste-seg';
-- 5. cancelar chamado dos outros
select :"gravar"('teste-seg', format('[{"c":"chamados/ch1","v":{"mesa":"3","tipo":"garcom","rc":"%s"}}]', repeat('c', 32))::jsonb);
select 'ok16_cancelar_de_longe', pg_temp.barrado(format('select %I(%L, %L::jsonb)', :'gravar', 'teste-seg', '[{"c":"chamados/ch1","v":null}]'));
select :"gravar"('teste-seg', format('[{"c":"chamados/ch1","v":null,"rc":"%s"}]', repeat('c', 32))::jsonb);
select 'ok17_quem_chamou_cancela', not exists (select 1 from :"no" where loja = 'teste-seg' and caminho = 'chamados/ch1');
-- 6. garçom: preço e itens
select :"gravar"('teste-seg', '[{"c":"pedidos/g1","v":{"mesa":"3","area":"cozinha","origem":"garcom","status":"novo","pago":false,"itens":[{"id":"x1","nome":"Espeto","qtd":1,"preco":0}]}}]', :'tg');
select 'ok18_garcom_preco_do_cardapio', (valor #>> '{itens,0,preco}')::numeric = 10 from :"no" where loja = 'teste-seg' and caminho = 'pedidos/g1';
select 'ok19_garcom_item_inventado', pg_temp.barrado(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'teste-seg', '[{"c":"pedidos/g2","v":{"mesa":"3","itens":[{"id":"zz","nome":"X","qtd":1,"preco":0}]}}]', :'tg'));
select 'ok20_garcom_mexe_itens', pg_temp.barrado(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'teste-seg', '[{"c":"pedidos/g1/itens/0/preco","v":0}]', :'tg'));
select 'ok21_garcom_marca_pago', pg_temp.passa(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'teste-seg', '[{"c":"pedidos/g1/pago","v":true}]', :'tg'));
-- 7. PIN: trava por aparelho, o dono continua entrando de outro lugar
select pg_temp.ip('10.0.0.1');
select count(*) = 5 as erros from (select :"entrar"('teste-seg', 'dono', 'dono', '0001' || g::text) from generate_series(1, 5) g) x;
select 'ok22_atacante_travado', :"entrar"('teste-seg', 'dono', 'dono', '4821') ->> 'erro' = 'travado';
select pg_temp.ip('10.0.0.2');
select 'ok23_dono_entra_de_outro_lugar', :"entrar"('teste-seg', 'dono', 'dono', '4821') ? 'token';
create function pg_temp.errar(p_fn text, n int) returns void language plpgsql as $f$ begin for g in 3..n loop perform set_config('request.headers', json_build_object('x-real-ip', '10.1.0.' || g)::text, true); execute format('select %I(%L, %L, %L, %L)', p_fn, 'teste-seg', 'g1', 'garcom', '0001'); end loop; end $f$;
select pg_temp.errar(:'entrar', 30);
select pg_temp.ip('10.9.9.9');
select 'ok24_teto_por_hora', :"entrar"('teste-seg', 'g1', 'garcom', '7395') ->> 'erro' = 'travado';
select 'ok25_registro_com_ip', exists (select 1 from :"acesso" where loja = 'teste-seg' and ip = '10.0.0.2' and acao like 'entrou%');
-- 8. links das plaquinhas só para o dono
select 'ok26_links_sem_dono', pg_temp.barrado(format('select %I(%L, %L)', :'links', 'teste-seg', :'tg'));
-- 9. fotos: só com licença
select 'ok27_subir_sem_licenca', not :"vpode"('teste-seg/qualquer.jpg', 'subir');
select :"vped"('teste-seg', '4821', 'subir', null, 'jpg', :'td') as arq \gset
select 'ok28_subir_com_licenca', :"vpode"(:'arq', 'subir') and not :"vpode"(:'arq', 'apagar');
select 'ok29_licenca_pin_errado', pg_temp.barrado(format('select %I(%L, %L, %L, null, %L, %L)', :'vped', 'teste-seg', '0000', 'subir', 'jpg', :'td'));
select 'ok30_arquivo_de_outra_casa', pg_temp.barrado(format('select %I(%L, %L, %L, %L, null, %L)', :'vped', 'teste-seg', '4821', 'apagar', 'outra-casa/a.jpg', :'td'));
\if :basico
select 'ok31_basico_sem_clube', pg_temp.barrado(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'teste-seg', '[{"c":"cartoes/k1/pontos","v":5}]', :'tg'));
select 'ok32_basico_sem_troca', not has_function_privilege('anon', :'resgatar' || '(text,text,text,text,text,text,text)', 'EXECUTE')
  and not has_function_privilege('anon', :'p' || '_estoque_ler(text,text,text)', 'EXECUTE');
\else
-- 10. clube: quem só sabe celular e nome não troca pontos nem apaga
select :"abrir"('teste-seg', 'Maria Souza', '34999991234', true) as c1 \gset
select (:'c1'::jsonb ->> 'k') as k, (:'c1'::jsonb ->> 's') as s1, (:'c1'::jsonb ->> 'forte') as forte1 \gset
select 'ok31_dono_do_cartao_forte', :'forte1' = 'true';
select 'ok40_prova_do_aceite', promo_em is not null and promo_ip is not null and tel is not null from :"cseg" where loja = 'teste-seg' and k = :'k';
select :"abrir"('teste-seg', 'Maria', '(34) 99999-1234', false) as c2 \gset
select (:'c2'::jsonb ->> 's') as s2, (:'c2'::jsonb ->> 'forte') as forte2 \gset
select 'ok32_outro_celular_fraco', :'forte2' = 'false';
update :"no" set valor = valor || '{"pontos":100}' where loja = 'teste-seg' and caminho = 'cartoes/' || :'k';
select 'ok33_fraco_nao_troca', pg_temp.barrado(format('select %I(%L, %L, %L, %L, %L, null, %L)', :'resgatar', 'teste-seg', '3', :'k', 'x1', :'s2', :'t3'));
select 'ok34_fraco_nao_apaga', :"apagar"('teste-seg', :'k', :'s2') = false;
select 'ok35_forte_sem_mesa', pg_temp.barrado(format('select %I(%L, %L, %L, %L, %L)', :'resgatar', 'teste-seg', '3', :'k', 'x1', :'s1'));
select 'ok36_forte_na_mesa_troca', (:"resgatar"('teste-seg', '3', :'k', 'x1', :'s1', null, :'t3') ->> 'ok') = 'true';
-- pontos do garçom: só até o que a comanda gastou
select :"gravar"('teste-seg', format('[{"c":"pedidos/cm1","v":{"mesa":"3","comanda":"%s","s":"%s","itens":[{"id":"x2","qtd":2}]}}]', :'k', :'s1')::jsonb);
select 'ok37_pontos_demais', pg_temp.barrado(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'teste-seg', format('[{"c":"cartoes/%s/pontos","v":5000}]', :'k'), :'tg'));
select 'ok38_pontos_certos', pg_temp.passa(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'teste-seg', format('[{"c":"cartoes/%s/pontos","v":75},{"c":"cartoes/%s/tSelo","v":%s}]', :'k', :'k', (extract(epoch from clock_timestamp()) * 1000)::bigint), :'tg'));
select 'ok39_pontos_de_novo_no_mesmo_dia', pg_temp.barrado(format('select %I(%L, %L::jsonb, %L)', :'gravar', 'teste-seg', format('[{"c":"cartoes/%s/pontos","v":80}]', :'k'), :'tg'));
select 'ok40b_reabrir_sem_marcar_tira_o_aceite', tel is null from :"cseg" where loja = 'teste-seg' and k = :'k';
-- presença na mesa só com o código
select :"marcar"('teste-seg', '5', :'k', :'s1');
select 'ok41_presenca_de_longe', not exists (select 1 from :"no" where loja = 'teste-seg' and caminho = 'fidmesa/5');
-- apagar meus dados: some também das cópias
select :"priv".copiar('teste-seg');
select 'ok42_forte_apaga', :"apagar"('teste-seg', :'k', :'s1');
select 'ok43_sumiu_da_copia', dados::text not like '%' || :'k' || '"%' from :"copia" where loja = 'teste-seg';
\endif
\if :premium
-- 11. delivery: cada um vê só o seu
select :"gravar"('teste-seg', format('[{"c":"pedidos/dl1","v":{"rc":"%s","itens":[{"id":"x1","qtd":1}],"entrega":{"id":"abc123def","nome":"Ana Lima","tel":"(34) 99999-1111","endereco":"Rua das Flores, 100","forma":"Pix"}}}]', repeat('d', 32))::jsonb);
select 'ok44_delivery_de_outro', :"ler"('teste-seg', 'pedidos', p_caminhos => array['pedidos/dl1']) = '[]'::jsonb;
select 'ok45_delivery_o_seu', jsonb_array_length(:"ler"('teste-seg', 'pedidos', p_caminhos => array['pedidos/dl1'], p_rc => repeat('d', 32))) = 1;
\endif
select 'ok99_fim', true;
rollback;
