-- Verificação: reenvio com a mesma chave não duplica; pedido é salvo. Apaga o que criou.
do $$
declare
  f int; p int; a int; b int; d json;
begin
  select id into f from estoque_fornecedores where nome = 'Cotuba';
  select id into p from estoque_produtos where fornecedor_id = f order by ordem limit 1;
  a := estoque_enviar_contagem(f, json_build_array(json_build_object('produto_id', p, 'contado', 3)), 'smoke-1');
  b := estoque_enviar_contagem(f, json_build_array(json_build_object('produto_id', p, 'contado', 3)), 'smoke-1');
  if a <> b then raise exception 'reenvio duplicou: % e %', a, b; end if;
  perform estoque_salvar_pedido(a, json_build_array(json_build_object('produto_id', p, 'pedido', 7)), true);
  if (select pedido from estoque_itens where contagem_id = a and produto_id = p) <> 7 then
    raise exception 'pedido não salvo'; end if;
  if (select pedido_em from estoque_contagens where id = a) is null then
    raise exception 'pedido_em não marcado'; end if;
  d := estoque_dados();
  if json_array_length(d->'fornecedores') <> 16 then raise exception 'fornecedores: %', json_array_length(d->'fornecedores'); end if;
  delete from estoque_contagens where id = a;
end $$;
select 'smoke ok' as resultado,
  (select count(*) from estoque_produtos) as produtos,
  has_table_privilege('anon', 'estoque_produtos', 'select') as anon_le_tabela;
