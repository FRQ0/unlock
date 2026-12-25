-- =====================================================================
--  SABOR DO ESPETO · CELULAR EM UM FORMATO SÓ (25/12/2026)
--  Roda depois de seguranca.sql (ou aplicar-tudo.sql). Só troca funções se_* / se_priv.
--  Não toca em nenhuma tabela, função ou dado da padaria.
--   * 997772264, 34 99777-2264, +55 34 99777-2264, 034..., com ou sem o 9: tudo é o mesmo número.
--   * Cartão antigo do mesmo número (digitado sem o 9, ou de antes de 22/12) junta os pontos
--     no cartão de agora na próxima vez que a pessoa abrir a comanda.
--   * A comanda abre com ou sem aceite de promoções.
-- =====================================================================

-- celular num formato só: DDD + número, com o 9 na frente do celular (11 dígitos).
-- Aceita com ou sem +55, com ou sem DDD (sem DDD = 34, Frutal), com ou sem o 9, com 0 na frente,
-- com espaço, traço e parênteses. Assim o mesmo número sempre acha o mesmo cartão.
create or replace function se_priv.cel_normal(p_tel text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
begin
  d := regexp_replace(d, '^0+', '');                                         -- 0 de interurbano (034...)
  if length(d) in (12, 13) and left(d, 2) = '55' then d := substr(d, 3); end if; -- +55
  if length(d) in (8, 9) then d := '34' || d; end if;                       -- sem DDD: 34
  if length(d) = 10 and substr(d, 3, 1) between '6' and '9' then             -- celular sem o 9
    d := left(d, 2) || '9' || substr(d, 3);
  end if;
  if d ~ '^[1-9][1-9]9\d{8}$' or d ~ '^[1-9][1-9][2-5]\d{7}$' then return d; end if; -- celular ou fixo
  return null;
end $$;

-- chaves que o mesmo número pode ter ganhado antes desta correção: digitado sem o 9,
-- ou cartão de antes da troca da chave (22/12, chave sem o segredo do servidor)
create or replace function se_priv.chaves_antigas(p_loja text, p_dig text) returns text[] language sql stable as $$
  with f(d) as (select p_dig union select left(p_dig, 2) || substr(p_dig, 4) where length(p_dig) = 11),
  k(x) as (select se_priv.chave_cel(p_loja, d) from f
    union select left(encode(extensions.digest(convert_to(p_loja || ':' || d, 'utf8'), 'sha256'), 'hex'), 32) from f)
  select coalesce(array_agg(x), '{}') from k where x <> se_priv.chave_cel(p_loja, p_dig) $$;

-- abrir a comanda / entrar no clube com nome e celular. Devolve a chave e o segredo deste celular.
-- A comanda abre com ou sem aceite de promoções: a caixa só decide se o número fica guardado para promoções.
create or replace function public.se_cartao_abrir(p_loja text, p_nome text, p_tel text, p_promo boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare dig text := se_priv.cel_normal(p_tel); nm text := se_priv.nome_limpo(p_nome);
  v_k text; c jsonb; s text; agora bigint := se_priv.agora(); ant record; dono text;
begin
  if not exists (select 1 from se_loja where loja = p_loja) then return jsonb_build_object('erro', 'loja'); end if;
  if dig is null then return jsonb_build_object('erro', 'Confira o celular. Pode ser com ou sem DDD'); end if;
  if nm is null or length(nm) < 2 then return jsonb_build_object('erro', 'Digite o seu nome'); end if;
  if not se_priv.limite(p_loja, 'abrir', 60, 60000) then return jsonb_build_object('erro', 'Muita gente entrando agora. Tente de novo em 1 minuto'); end if;
  v_k := se_priv.chave_cel(p_loja, dig);
  if not se_priv.limite(p_loja, 'abrir:' || v_k, 8, 3600000) then return jsonb_build_object('erro', 'Muitas tentativas com este celular. Chame o garçom'); end if;
  select valor into c from se_no where loja = p_loja and caminho = 'cartoes/' || v_k;
  -- dono do número: o nome do cartão atual ou, se ainda não tem, o do cartão antigo
  dono := coalesce(c ->> 'nome', (select valor ->> 'nome' from se_no where loja = p_loja
    and caminho = any(select 'cartoes/' || x from unnest(se_priv.chaves_antigas(p_loja, dig)) x) order by atualizado desc limit 1));
  if dono is not null and se_priv.comparavel(dono) <> se_priv.comparavel(nm) then
    -- não mostra o nome de quem já tem cartão neste celular
    return jsonb_build_object('erro', 'Este celular já tem cartão com outro nome. Use o mesmo primeiro nome ou chame o garçom');
  end if;
  -- cartões antigos do mesmo número: os pontos e as visitas vêm para o cartão de agora
  for ant in select caminho, valor from se_no where loja = p_loja
      and caminho = any(select 'cartoes/' || x from unnest(se_priv.chaves_antigas(p_loja, dig)) x) for update loop
    if se_priv.comparavel(ant.valor ->> 'nome') <> se_priv.comparavel(dono) then continue; end if;
    if c is null then
      c := (ant.valor - 'promo' - 'promoEm') || jsonb_build_object('final', right(dig, 4));
    else
      c := c || jsonb_build_object(
        'pontos', coalesce((c ->> 'pontos')::numeric, 0) + coalesce((ant.valor ->> 'pontos')::numeric, 0),
        'visitas', coalesce((c ->> 'visitas')::int, 0) + coalesce((ant.valor ->> 'visitas')::int, 0),
        'tSelo', greatest(coalesce((c ->> 'tSelo')::bigint, 0), coalesce((ant.valor ->> 'tSelo')::bigint, 0)),
        'criado', least(coalesce((c ->> 'criado')::bigint, agora), coalesce((ant.valor ->> 'criado')::bigint, agora)));
    end if;
    delete from se_no where loja = p_loja and caminho = ant.caminho;
    delete from se_cartao_seg where loja = p_loja and k = substr(ant.caminho, 9);
  end loop;
  if c is null then
    c := jsonb_build_object('nome', nm, 'final', right(dig, 4), 'pontos', 0, 'visitas', 0, 'tSelo', 0, 'criado', agora, 'avisoEm', agora);
  end if;
  insert into se_no (loja, caminho, valor) values (p_loja, 'cartoes/' || v_k, c) on conflict (loja, caminho) do nothing;
  -- promoções: só com o aceite (caixa desmarcada por padrão). Sem aceite, o celular não fica guardado.
  if p_promo then c := c || jsonb_build_object('promo', true, 'promoEm', agora);
  elsif (c ->> 'promo') = 'true' then c := c || jsonb_build_object('promo', false, 'promoEm', agora);
  end if;
  update se_no set valor = c, atualizado = agora where loja = p_loja and caminho = 'cartoes/' || v_k;
  s := encode(extensions.gen_random_bytes(24), 'hex');
  insert into se_cartao_seg as cs (loja, k, segredos, tel) values (p_loja, v_k, array[se_priv.sha(s)], case when p_promo then dig end)
  on conflict (loja, k) do update set segredos = (array[se_priv.sha(s)] || cs.segredos)[1:5],
    tel = case when p_promo then dig else null end;
  return jsonb_build_object('k', v_k, 's', s, 'nome', c ->> 'nome', 'final', c ->> 'final', 'promo', coalesce((c ->> 'promo')::boolean, false));
end $$;
