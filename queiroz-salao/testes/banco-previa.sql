-- =====================================================================
--  TESTE DO BANCO NAS LOJAS DE PRÉVIA (roda no Supabase, só em previa-*; limpa o que cria)
--  Rodado em 1/1/2027: 9 de 9 passaram.
--  Troque 'previa-bardogato' / 'previa-saborespeto' para testar outras casas.
-- =====================================================================
create temp table if not exists r (n serial, passo text, ok boolean, det text);
truncate r;
do $t$
declare c jsonb; vk text; vs text; tok jsonb; tk text; tokc jsonb; n int; agora bigint := (extract(epoch from clock_timestamp())*1000)::bigint;
begin
  c := qs_cartao_abrir('previa-bardogato', 'Teste Automatico', '34999990001', false);
  vk := c->>'k'; vs := c->>'s';
  insert into r (passo, ok, det) values ('1 cliente abre a comanda com nome e celular', vk is not null and vs is not null, 'chaves recebidas');
  perform qs_gravar('previa-bardogato', jsonb_build_array(jsonb_build_object('c','pedidos/teste-a1','v',
    jsonb_build_object('mesa','5','comanda',vk,'s',vs,'itens', jsonb_build_array(jsonb_build_object('id','e-carne','qtd',2,'preco',0.01))))), null);
  select valor into c from qs_no where loja='previa-bardogato' and caminho='pedidos/teste-a1';
  insert into r (passo, ok, det) values ('2 pedido do cliente vai com o preço do servidor', (c->'itens'->0->>'preco')::numeric = 11, c->'itens'->0->>'preco');
  begin
    perform qs_gravar('previa-bardogato', '[{"c":"pedidos/teste-a1/pago","v":true}]', null);
    insert into r (passo, ok, det) values ('3 cliente não consegue marcar a conta como paga', false, 'deixou');
  exception when others then insert into r (passo, ok, det) values ('3 cliente não consegue marcar a conta como paga', true, sqlerrm); end;
  tok := qs_entrar('previa-bardogato', 'g1', 'garcom', '1111'); tk := tok->>'token';
  insert into r (passo, ok, det) values ('4 garçom entra com o PIN', tk is not null, 'padrao=' || coalesce(tok->>'padrao',''));
  perform qs_gravar('previa-bardogato', jsonb_build_array(
    jsonb_build_object('c','pedidos/teste-a1/pago','v',true),
    jsonb_build_object('c','contas/teste-c1','v', jsonb_build_object('mesa','5','total',22,'pagoEm',agora))), tk);
  perform qs_gravar('previa-bardogato', jsonb_build_array(jsonb_build_object('c','pedidos/teste-a2','v',
    jsonb_build_object('mesa','5','comanda',vk,'s',vs,'itens', jsonb_build_array(jsonb_build_object('id','e-queijo','qtd',1))))), null);
  select count(*) into n from qs_no where loja='previa-bardogato' and colecao='pedidos' and valor->>'mesa'='5' and not coalesce((valor->>'pago')::boolean, false);
  insert into r (passo, ok, det) values ('5 depois de pagar, a comanda nova da mesa 5 só tem o pedido novo', n = 1, n || ' pedido(s) em aberto');
  begin
    perform qs_gravar('previa-saborespeto', '[{"c":"contas/teste-x","v":{"mesa":"1"}}]', tk);
    insert into r (passo, ok, det) values ('6 a sessão do garçom do Gato não vale no Sabor', false, 'deixou');
  exception when others then insert into r (passo, ok, det) values ('6 a sessão do garçom do Gato não vale no Sabor', true, sqlerrm); end;
  select count(*) into n from qs_no where loja='previa-saborespeto' and caminho like '%teste%';
  insert into r (passo, ok, det) values ('7 nada do teste do Gato apareceu no Sabor', n = 0, n::text);
  tokc := qs_entrar('previa-bardogato', 'c1', 'cozinha', '9999');
  insert into r (passo, ok, det) values ('8 PIN errado não entra', tokc->>'token' is null, tokc::text);
  begin
    perform qs_gravar('previa-bardogato', jsonb_build_array(jsonb_build_object('c','pedidos/teste-a1','v',
      jsonb_build_object('mesa','5','comanda',vk,'s',vs,'itens', jsonb_build_array(jsonb_build_object('id','e-carne','qtd',1))))), null);
    insert into r (passo, ok, det) values ('9 cliente não troca pedido que já existe', false, 'deixou');
  exception when others then insert into r (passo, ok, det) values ('9 cliente não troca pedido que já existe', true, sqlerrm); end;
  delete from qs_no where loja='previa-bardogato' and (caminho like 'pedidos/teste-%' or caminho like 'contas/teste-%' or caminho = 'cartoes/' || vk);
  delete from qs_cartao_seg where loja='previa-bardogato' and qs_cartao_seg.k = vk;
  delete from qs_sessao where loja='previa-bardogato';
  delete from qs_trava where loja='previa-bardogato';
  delete from qs_limite where loja='previa-bardogato';
end $t$;
select passo, ok, det from r order by n;
