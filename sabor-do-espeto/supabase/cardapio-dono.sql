-- =====================================================================
--  SABOR DO ESPETO · O DONO MUDA O CARDÁPIO E OS PRÊMIOS PELO PAINEL
--  * se_preco ganha "oculto" (item escondido não pode ser pedido)
--  * se_cardapio_gravar: muda nome, preço, descrição, categoria, área, emoji e esconde/mostra um item,
--    ou cria um item novo (e apaga só os que o dono criou). Guarda o que o cardápio mostra em vitrine/cardapio.
--  * se_premios_gravar: troca a lista de prêmios do clube (se_premio + vitrine/premios para as telas)
--  Tudo pede a sessão do dono E o PIN do dono (igual fotos e promoções). Só tabelas se_*.
-- =====================================================================
alter table public.se_preco add column if not exists oculto boolean not null default false;

-- pedido do cliente: item escondido pelo dono não entra (igual item fora do cardápio)
create or replace function se_priv.itens_ok(p_loja text, p jsonb, OUT itens jsonb, OUT area text)
 RETURNS record LANGUAGE plpgsql STABLE AS $function$
declare i jsonb; pr record; q int; o text;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) < 1 or jsonb_array_length(p) > 40 then raise exception 'itens inválidos'; end if;
  itens := '[]'::jsonb;
  for i in select * from jsonb_array_elements(p) loop
    select * into pr from public.se_preco where loja = p_loja and id = i ->> 'id';
    if not found or pr.oculto then raise exception 'item fora do cardápio: %', left(coalesce(pr.nome, i ->> 'id'), 40); end if;
    if exists (select 1 from public.se_no where loja = p_loja and caminho = 'esgotados/' || pr.id and valor = 'true'::jsonb) then
      raise exception 'item esgotado: %', pr.nome; end if;
    q := case when jsonb_typeof(i -> 'qtd') = 'number' then floor((i ->> 'qtd')::numeric)::int else 0 end;
    if q < 1 or q > 50 then raise exception 'quantidade inválida'; end if;
    if area is null then area := pr.area; elsif area <> pr.area then raise exception 'itens de áreas diferentes'; end if;
    o := se_priv.texto(i -> 'obs', 140);
    itens := itens || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', pr.id, 'nome', pr.nome, 'preco', pr.preco, 'qtd', q,
      'obs', o, 'sug', case when (i -> 'sug') = 'true'::jsonb then true end)));
  end loop;
end $function$;

create or replace function public.se_cardapio_gravar(p_loja text, p_pin text, p_item jsonb, p_token text default null)
 returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_id text := p_item ->> 'id'; atual jsonb; ja record; nm text; pc numeric; ar text; ct text; ds text; em text; oc boolean; novo boolean; linha jsonb;
begin
  if not se_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if jsonb_typeof(p_item) <> 'object' or v_id is null or v_id !~ '^[a-z0-9][a-z0-9-]{1,39}$' then raise exception 'item inválido'; end if;
  select valor into atual from se_no where loja = p_loja and caminho = 'vitrine/cardapio' for update;
  atual := coalesce(atual, '{}'::jsonb);
  select * into ja from se_preco where loja = p_loja and id = v_id;
  novo := ja.id is null or coalesce((atual -> v_id ->> 'novo')::boolean, false);

  if coalesce((p_item ->> 'apagar')::boolean, false) then
    if not novo then raise exception 'Só dá para apagar item que você criou. Os do cardápio original você esconde'; end if;
    delete from se_preco where loja = p_loja and id = v_id;
    delete from se_premio where loja = p_loja and id = v_id;
    atual := atual - v_id;
  else
    nm := left(btrim(coalesce(p_item ->> 'nome', '')), 60);
    if length(nm) < 2 then raise exception 'Digite o nome do item'; end if;
    begin pc := round((p_item ->> 'preco')::numeric, 2); exception when others then pc := null; end;
    if pc is null or pc < 0 or pc > 5000 then raise exception 'Confira o preço'; end if;
    ar := p_item ->> 'area';
    if ar not in ('espetos', 'porcoes', 'bebidas') then raise exception 'Escolha quem prepara (espetos, porções ou bebidas)'; end if;
    ct := left(btrim(coalesce(p_item ->> 'cat', '')), 40);
    if length(ct) < 2 then raise exception 'Escolha a categoria'; end if;
    ds := nullif(left(btrim(coalesce(p_item ->> 'desc', '')), 200), '');
    em := nullif(left(btrim(coalesce(p_item ->> 'emoji', '')), 8), '');
    oc := coalesce((p_item ->> 'oculto')::boolean, false);
    insert into se_preco (loja, id, nome, preco, area, oculto) values (p_loja, v_id, nm, pc, ar, oc)
      on conflict (loja, id) do update set nome = excluded.nome, preco = excluded.preco, area = excluded.area, oculto = excluded.oculto;
    linha := jsonb_strip_nulls(jsonb_build_object('nome', nm, 'preco', pc, 'area', ar, 'cat', ct, 'desc', coalesce(ds, ''), 'emoji', em,
      'oculto', case when oc then true end, 'novo', case when novo then true end));
    atual := jsonb_set(atual, array[v_id], linha);
  end if;
  if length(atual::text) > 60000 then raise exception 'Cardápio grande demais'; end if;
  insert into se_no (loja, caminho, valor) values (p_loja, 'vitrine/cardapio', atual)
    on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = se_priv.agora();
  perform se_priv.log(p_loja, 'dono', 'cardápio', v_id);
  return atual;
end $$;

create or replace function public.se_premios_gravar(p_loja text, p_pin text, p_lista jsonb, p_token text default null)
 returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare x jsonb; lista jsonb := '[]'::jsonb; vistos text[] := '{}'; v_id text; pts int;
begin
  if not se_priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) > 20 then raise exception 'lista inválida'; end if;
  for x in select * from jsonb_array_elements(p_lista) loop
    v_id := x ->> 'id';
    if v_id = any(vistos) then continue; end if;
    if not exists (select 1 from se_preco where loja = p_loja and id = v_id and not oculto) then raise exception 'Prêmio fora do cardápio'; end if;
    begin pts := (x ->> 'pontos')::numeric::int; exception when others then pts := null; end;
    if pts is null or pts < 10 or pts > 100000 then raise exception 'Os pontos de cada prêmio vão de 10 a 100000'; end if;
    vistos := vistos || v_id;
    lista := lista || jsonb_build_array(jsonb_build_object('id', v_id, 'pontos', pts));
  end loop;
  delete from se_premio where loja = p_loja;
  insert into se_premio (loja, id, pontos) select p_loja, e ->> 'id', (e ->> 'pontos')::int from jsonb_array_elements(lista) e;
  insert into se_no (loja, caminho, valor) values (p_loja, 'vitrine/premios', jsonb_build_object('lista', lista))
    on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = se_priv.agora();
  perform se_priv.log(p_loja, 'dono', 'prêmios', jsonb_array_length(lista)::text);
  return lista;
end $$;

revoke all on function public.se_cardapio_gravar(text, text, jsonb, text) from public;
revoke all on function public.se_premios_gravar(text, text, jsonb, text) from public;
grant execute on function public.se_cardapio_gravar(text, text, jsonb, text) to anon, authenticated;
grant execute on function public.se_premios_gravar(text, text, jsonb, text) to anon, authenticated;
