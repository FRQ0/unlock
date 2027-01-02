-- =====================================================================
--  QUEIROZ GESTÃO · REFORÇO DE SEGURANÇA E LGPD (prefixo __P___)  ·  2/1/2027
--  Vem depois de 40-leitura.sql. Pode rodar de novo sem estragar nada (tudo "create or replace").
--  Linhas que começam com "--@premium ", "--@clube " ou "--@basico " só valem nesses planos
--  (o gerar-plano.mjs tira o marcador no plano certo e apaga a linha nos outros).
--
--  O que muda:
--   1. fotos e vídeos: só sobe ou apaga quem pediu uma licença de 10 minutos com o PIN do dono
--      (antes a chave da pasta ia no próprio link público da foto);
--   2. mesa: cada plaquinha tem um código (t) que só o dono vê no painel; sem ele ninguém de fora lê
--      os pedidos, chamados e quem está na mesa. O celular sempre vê o que ele mesmo mandou (recibo);
--   3. tempo real: o aviso diz só "mudou algo na mesa 5" (antes mostrava o número de cada pedido);
--   4. cancelar chamado: só o celular que chamou ou quem está na mesa (com o código da plaquinha);
--   5. PIN: a trava conta por aparelho (IP) e, no total, no máximo 20 erros por hora para cada pessoa;
--      ninguém de fora consegue mais travar o dono errando o PIN de um lugar só;
--   6. clube: celular + nome abre a comanda, mas só o celular que criou o cartão (ou o garçom) troca
--      pontos e apaga o cartão. Promoções guardam a prova do aceite (hora, IP e versão do texto);
--   7. garçom e cozinha: preço do pedido sai sempre do cardápio; pontos só até o que a comanda gastou;
--   8. Básico: troca de pontos e estoque fechados no banco (antes só escondidos na tela);
--   9. registro de acesso (Marco Civil, art. 15): quem fez o quê, quando e de que IP, por 6 meses;
--  10. limpeza diária automática (nome nos pedidos, cartões parados, registros antigos, entregas) e
--      "apagar meus dados" também tira a pessoa das cópias de segurança.
-- =====================================================================

-- ---------- ajudantes ----------
-- IP de quem chamou (o Supabase passa os cabeçalhos da requisição; fora dele fica "sem-ip")
create or replace function __P___priv.ip() returns text language sql stable as $$
  select left(coalesce(nullif(h ->> 'cf-connecting-ip', ''), nullif(h ->> 'x-real-ip', ''),
    nullif(btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''), 'sem-ip'), 60)
  from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json h) x $$;

-- registro de acesso (Marco Civil): guardado 6 meses, ninguém de fora lê
create table if not exists public.__P___acesso (
  id bigint generated always as identity primary key,
  loja text not null, quando timestamptz not null default now(), ip text not null, acao text not null
);
create index if not exists __P___acesso_loja on public.__P___acesso (loja, quando desc);
alter table public.__P___acesso enable row level security;
revoke all on public.__P___acesso from anon, authenticated;
create or replace function __P___priv.acesso(p_loja text, p_acao text) returns void language sql as $$
  insert into public.__P___acesso (loja, ip, acao) values (p_loja, __P___priv.ip(), left(p_acao, 120)) $$;

-- código da plaquinha de cada mesa (não dá para adivinhar: sai do segredo da casa)
create or replace function __P___priv.mesa_t(p_loja text, p_mesa text) returns text language sql stable as $$
  select left(encode(extensions.hmac('mesa:' || p_loja || ':' || p_mesa, (select segredo from public.__P___pimenta where loja = p_loja), 'sha256'), 'hex'), 16) $$;
create or replace function __P___priv.mesa_t_ok(p_loja text, p_mesa text, p_t text) returns boolean language sql stable as $$
  select p_t is not null and p_t ~ '^[a-f0-9]{16}$' and p_mesa is not null and p_t = __P___priv.mesa_t(p_loja, p_mesa) $$;
-- recibo do celular: o aparelho guarda um código aleatório e manda junto; o banco guarda só o embaralhado
create or replace function __P___priv.rh(p_rc text) returns text language sql immutable as $$
  select case when p_rc ~ '^[a-f0-9]{32,64}$' then __P___priv.sha(p_rc) end $$;

-- ---------- 2. links das plaquinhas (só o dono ou gerente) ----------
create or replace function public.__P___mesas_links(p_loja text, p_token text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ses record;
begin
  select * into ses from __P___priv.sessao(p_loja, p_token);
  if ses.papel is distinct from 'dono' and ses.papel is distinct from 'gerente' then raise exception 'entre de novo no painel do dono'; end if;
  return (select jsonb_object_agg(m::text, __P___priv.mesa_t(p_loja, m::text)) from generate_series(1, (select mesas from __P___loja where loja = p_loja)) m);
end $$;
revoke all on function public.__P___mesas_links(text, text) from public, anon, authenticated;
grant execute on function public.__P___mesas_links(text, text) to anon, authenticated;

-- ---------- pedido, chamado e solicitação do cliente: leva o recibo do celular ----------
create or replace function __P___priv.novo_do_cliente(p_loja text, p_col text, v jsonb) returns jsonb language plpgsql as $$
declare m text; it record; cm record; r jsonb; tipo text; pg text; fp jsonb; x jsonb; rh text := __P___priv.rh(v ->> 'rc');
begin
  if jsonb_typeof(v) <> 'object' then raise exception 'valor inválido'; end if;
--@premium   if p_col = 'pedidos' and v ? 'entrega' then r := __P___priv.novo_delivery(p_loja, v) || jsonb_strip_nulls(jsonb_build_object('rh', rh)); perform __P___priv.acesso(p_loja, 'delivery novo'); return r; end if;
  m := __P___priv.mesa_ok(p_loja, v -> 'mesa');
  select * into cm from __P___priv.comanda_ok(p_loja, v);
  if not __P___priv.limite(p_loja, 'mesa:' || m, 40, 600000) then raise exception 'muitos envios nesta mesa, chame o garçom'; end if;
  if p_col in ('pedidos', 'solicitacoes') then
    select * into it from __P___priv.itens_ok(p_loja, v -> 'itens');
    r := jsonb_build_object('mesa', m, 'itens', it.itens, 'criado', __P___priv.agora());
    if p_col = 'pedidos' then
      r := r || jsonb_build_object('area', it.area, 'origem', 'mesa', 'status', 'novo', 'pago', false);
    else
      r := r || jsonb_build_object('status', 'aberto') || jsonb_strip_nulls(jsonb_build_object('obs', __P___priv.texto(v -> 'obs', 140)));
    end if;
  else
    tipo := v ->> 'tipo';
    if tipo not in ('garcom', 'conta') then raise exception 'chamado inválido'; end if;
    r := jsonb_build_object('mesa', m, 'tipo', tipo, 'status', 'aberto', 'criado', __P___priv.agora());
    if tipo = 'garcom' then r := r || jsonb_strip_nulls(jsonb_build_object('motivo', __P___priv.texto(v -> 'motivo', 60))); end if;
    if tipo = 'conta' then
      pg := v ->> 'pagamento';
      if pg not in ('Pix', 'Cartão', 'Dinheiro', 'Dividido') then pg := null; end if;
      fp := '[]'::jsonb;
      if jsonb_typeof(v -> 'pagamentos') = 'array' then
        for x in select * from jsonb_array_elements(v -> 'pagamentos') limit 30 loop
          fp := fp || jsonb_build_array(case when x #>> '{}' in ('Pix', 'Cartão', 'Dinheiro') then x #>> '{}' end);
        end loop;
      end if;
      r := r || jsonb_strip_nulls(jsonb_build_object('pagamento', pg,
        'pessoas', case when jsonb_typeof(v -> 'pessoas') = 'number' then least(30, greatest(1, floor((v ->> 'pessoas')::numeric)::int)) end,
        'pagamentos', case when jsonb_array_length(fp) > 0 then fp end,
        'quem', case when v ->> 'quem' in ('minha', 'mesa') then v ->> 'quem' end));
    end if;
  end if;
  if cm.k is not null then r := r || jsonb_strip_nulls(jsonb_build_object('comanda', cm.k, 'cliente', cm.cliente)); end if;
  -- o pedido foi feito com o código da plaquinha? (o garçom vê; sem ele pode ser alguém de fora)
  r := r || jsonb_strip_nulls(jsonb_build_object('rh', rh, 'naMesa', case when __P___priv.mesa_t_ok(p_loja, m, v ->> 'mt') then true end));
  perform __P___priv.acesso(p_loja, p_col || ' novo · mesa ' || m);
  return r;
end $$;
revoke all on function __P___priv.novo_do_cliente(text, text, jsonb) from public, anon, authenticated;

-- ---------- 3 e 4 e 7. gravar ----------
create or replace function public.__P___gravar(p_loja text, p_ops jsonb, p_token text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  op jsonb; c text; v jsonb; segs text[]; linha text; atual jsonb; k text; x jsonb; ses record; velho jsonb;
  pode text[] := array['cardapio','casa','pedidos','chamados','contas','solicitacoes','esgotados','fidmesa','cartoes'];
  publicas text[] := array['pedidos','chamados','contas','solicitacoes','fidmesa'];
  antes jsonb := '{}'::jsonb; cfg jsonb; janela bigint; teto numeric; agora bigint := __P___priv.agora();
  i jsonb; pr record; its jsonb; livre boolean;
begin
  if not exists (select 1 from __P___loja where loja = p_loja) then raise exception 'loja desconhecida'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 400 then raise exception 'pedido inválido'; end if;
  select * into ses from __P___priv.sessao(p_loja, p_token);
  if ses.uid is null and jsonb_array_length(p_ops) > 6 then raise exception 'sem permissão'; end if;
  livre := ses.papel in ('dono', 'gerente');
  for op in select * from jsonb_array_elements(p_ops) loop
    c := op ->> 'c'; v := op -> 'v';
    if v = 'null'::jsonb then v := null; end if;
    if c is null or c !~ '^[A-Za-z0-9_-]{1,60}(/[A-Za-z0-9_ -]{1,60}){0,5}$' then raise exception 'caminho inválido'; end if;
    if v is not null and length(v::text) > 20000 then raise exception 'valor grande demais'; end if;
    segs := string_to_array(c, '/');
    if not segs[1] = any(pode) then raise exception 'sem permissão'; end if;

    if ses.uid is null then
      if cardinality(segs) = 2 and segs[1] in ('pedidos', 'chamados', 'solicitacoes') and v is not null then
        if exists (select 1 from __P___no where loja = p_loja and caminho = c) then raise exception 'sem permissão'; end if;
        if jsonb_typeof(v) = 'object' then v := v || jsonb_strip_nulls(jsonb_build_object('mt', op ->> 'mt', 'rc', coalesce(v ->> 'rc', op ->> 'rc'))); end if;
        insert into __P___no (loja, caminho, valor) values (p_loja, c, __P___priv.novo_do_cliente(p_loja, segs[1], v));
      elsif cardinality(segs) = 2 and segs[1] = 'chamados' and v is null then
        -- cancelar o chamado: só o celular que chamou (recibo) ou quem está na mesa (código da plaquinha)
        select valor into velho from __P___no where loja = p_loja and caminho = c;
        if velho is null or velho ->> 'status' <> 'aberto' then continue; end if;
        if not coalesce(velho ->> 'rh' = __P___priv.rh(op ->> 'rc'), false)
           and not coalesce(__P___priv.mesa_t_ok(p_loja, velho ->> 'mesa', op ->> 'mt'), false) then raise exception 'sem permissão'; end if;
        delete from __P___no where loja = p_loja and caminho = c and valor ->> 'status' = 'aberto';
      else
        raise exception 'sem permissão';
      end if;
      continue;
    end if;

    if segs[1] in ('cardapio', 'casa') and ses.papel <> 'dono' then raise exception 'sem permissão'; end if;
    if ses.papel = 'cozinha' and segs[1] not in ('pedidos', 'esgotados') then raise exception 'sem permissão'; end if;
    if cardinality(segs) = 1 and ses.papel <> 'dono' then raise exception 'sem permissão'; end if;

    -- garçom e cozinha: o preço do pedido sai do cardápio (ninguém lança item por R$ 0 ou muda o valor)
    if segs[1] = 'pedidos' and not livre then
      if cardinality(segs) >= 3 and segs[3] = 'itens' then raise exception 'só o dono ou o gerente muda os itens de um pedido já feito'; end if;
      if cardinality(segs) = 2 and v is not null then
        if jsonb_typeof(v -> 'itens') <> 'array' or jsonb_array_length(v -> 'itens') > 60 then raise exception 'itens inválidos'; end if;
        select valor into velho from __P___no where loja = p_loja and caminho = c;
        its := '[]'::jsonb;
        for i in select * from jsonb_array_elements(v -> 'itens') loop
          select * into pr from __P___preco where loja = p_loja and id = i ->> 'id';
          if found then
            i := i || jsonb_build_object('preco', pr.preco, 'nome', coalesce(nullif(i ->> 'nome', ''), pr.nome));
          elsif velho is not null and exists (select 1 from jsonb_array_elements(velho -> 'itens') o where o ->> 'id' = i ->> 'id' and o -> 'preco' = i -> 'preco') then
            null; -- item que já estava no pedido (ex.: prêmio lançado pelo servidor) continua como estava
          else
            raise exception 'item fora do cardápio: %', left(i ->> 'id', 40);
          end if;
          its := its || jsonb_build_array(i);
        end loop;
        v := jsonb_set(v, '{itens}', its);
      end if;
    end if;

    -- clube de pontos: o garçom só dá pontos até o que a comanda gastou, uma vez a cada intervalo da casa
    if segs[1] = 'cartoes' and not livre then
--@basico       raise exception 'o plano Básico não tem clube de pontos';
      if cardinality(segs) <> 3 or segs[3] not in ('pontos', 'visitas', 'tSelo') then raise exception 'sem permissão'; end if;
      k := segs[2];
      if not antes ? k then
        antes := antes || jsonb_build_object(k, coalesce((select valor from __P___no where loja = p_loja and caminho = 'cartoes/' || k), 'null'::jsonb));
      end if;
      velho := antes -> k;
      if velho is null or velho = 'null'::jsonb then raise exception 'cartão não encontrado'; end if;
      select valor -> 'fidelidade' into cfg from __P___no where loja = p_loja and caminho = 'casa/config';
      janela := floor(coalesce((cfg ->> 'intervaloHoras')::numeric, 12) * 3600000)::bigint;
      if coalesce((velho ->> 'tSelo')::bigint, 0) + janela > agora then raise exception 'este cartão já ganhou pontos agora há pouco'; end if;
      if segs[3] = 'pontos' then
        select floor(coalesce(sum((it2 ->> 'preco')::numeric * (it2 ->> 'qtd')::numeric), 0) * coalesce((cfg ->> 'pontosPorReal')::numeric, 1)) + 1 into teto
        from __P___no n, jsonb_array_elements(n.valor -> 'itens') it2
        where n.loja = p_loja and n.colecao = 'pedidos' and n.valor ->> 'comanda' = k and n.atualizado > agora - 86400000 and coalesce(it2 ->> 'premio', '') <> 'true';
        if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric < 0
           or (v #>> '{}')::numeric > coalesce((velho ->> 'pontos')::numeric, 0) + teto then raise exception 'pontos acima do que a comanda gastou'; end if;
      elsif segs[3] = 'visitas' then
        if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric > coalesce((velho ->> 'visitas')::numeric, 0) + 1 then raise exception 'sem permissão'; end if;
      elsif segs[3] = 'tSelo' then
        if jsonb_typeof(v) <> 'number' or abs((v #>> '{}')::numeric - agora) > 600000 then raise exception 'hora inválida'; end if;
      end if;
    end if;

    if segs[1] = any(publicas) then
      if cardinality(segs) = 2 then v := __P___priv.publico_col(segs[1], v);
      elsif cardinality(segs) = 3 and segs[1] <> 'fidmesa' and segs[3] in ('final', 's', 'tel', 'celular', 'rh') then continue;
      elsif cardinality(segs) = 3 and segs[3] = 'cliente' and v is not null then v := to_jsonb(__P___priv.primeiro(v #>> '{}'));
      elsif cardinality(segs) = 3 and segs[1] = 'fidmesa' then v := __P___priv.publico(v);
      elsif cardinality(segs) = 4 and segs[1] = 'fidmesa' and segs[4] in ('final', 's', 'tel', 'celular') then continue;
      elsif cardinality(segs) = 4 and segs[1] = 'fidmesa' and segs[4] = 'nome' and v is not null then v := to_jsonb(__P___priv.primeiro(v #>> '{}'));
      end if;
    end if;

    if cardinality(segs) = 1 then
      delete from __P___no where loja = p_loja and colecao = segs[1];
      if jsonb_typeof(v) = 'object' then
        for k, x in select * from jsonb_each(v) loop
          insert into __P___no (loja, caminho, valor) values (p_loja, segs[1] || '/' || k, case when segs[1] = any(publicas) then __P___priv.publico_col(segs[1], x) else x end);
        end loop;
      end if;
    elsif cardinality(segs) = 2 then
      if v is null then
        delete from __P___no where loja = p_loja and caminho = c;
      else
        -- a equipe regravou o pedido inteiro: o recibo do celular do cliente continua valendo
        select valor ->> 'rh' into k from __P___no where loja = p_loja and caminho = c;
        if k is not null and jsonb_typeof(v) = 'object' then v := v || jsonb_build_object('rh', k); end if;
        insert into __P___no (loja, caminho, valor) values (p_loja, c, v)
        on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = __P___priv.agora();
      end if;
    else
      linha := segs[1] || '/' || segs[2];
      select valor into atual from __P___no where loja = p_loja and caminho = linha for update;
      atual := __P___jset(coalesce(atual, '{}'::jsonb), segs[3:], v);
      if atual = '{}'::jsonb then
        delete from __P___no where loja = p_loja and caminho = linha;
      else
        insert into __P___no (loja, caminho, valor) values (p_loja, linha, atual)
        on conflict (loja, caminho) do update set valor = excluded.valor, atualizado = __P___priv.agora();
      end if;
    end if;
  end loop;
end $$;
revoke all on function public.__P___gravar(text, jsonb, text) from public, anon, authenticated;
grant execute on function public.__P___gravar(text, jsonb, text) to anon, authenticated;

-- ---------- 2. ler: de fora, só com o código da plaquinha (a mesa toda) ou o recibo (o que o celular mandou) ----------
drop function if exists public.__P___ler(text, text, text, text, text[], bigint, integer, text);
create or replace function public.__P___ler(p_loja text, p_col text, p_token text default null, p_mesa text default null,
  p_caminhos text[] default null, p_desde bigint default null, p_offset int default 0, p_imp text default null,
  p_mt text default null, p_rc text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare equipe boolean; m text; rh text;
begin
  if p_col is null or p_col not in ('pedidos', 'chamados', 'solicitacoes', 'fidmesa', 'contas') then raise exception 'sem permissão'; end if;
  if p_caminhos is not null and cardinality(p_caminhos) > 300 then raise exception 'pedido grande demais'; end if;
  equipe := exists (select 1 from __P___priv.sessao(p_loja, p_token))
    or (p_col = 'pedidos' and p_imp is not null and length(p_imp) between 40 and 100
        and exists (select 1 from public.__P___imp_chave c where c.loja = p_loja and c.chave_hash = __P___priv.sha(p_imp)));
  if not equipe then
    if p_col = 'contas' then raise exception 'sem permissão'; end if;
    if p_mesa ~ '^[0-9]{1,3}$' and __P___priv.mesa_t_ok(p_loja, (p_mesa::int)::text, p_mt) then m := (p_mesa::int)::text; end if;
    rh := __P___priv.rh(p_rc);
    if m is null and rh is null then return '[]'::jsonb; end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('caminho', x.caminho, 'valor', x.valor, 'atualizado', x.atualizado) order by x.caminho)
    from (select n.caminho, case when equipe then n.valor else n.valor - 'rh' end valor, n.atualizado from public.__P___no n
      where n.loja = p_loja and n.colecao = p_col
        and (p_caminhos is null or n.caminho = any (p_caminhos))
        and (p_desde is null or n.atualizado >= p_desde or (p_col = 'pedidos' and n.valor ->> 'pago' = 'false'))
        and (equipe
          or (p_col = 'fidmesa' and m is not null and n.caminho = 'fidmesa/' || m)
          or (p_col <> 'fidmesa' and m is not null and n.valor ->> 'mesa' = m)
          or (p_col <> 'fidmesa' and rh is not null and n.valor ->> 'rh' = rh))
      order by n.caminho offset greatest(coalesce(p_offset, 0), 0) limit 1000) x), '[]'::jsonb);
end $$;
revoke all on function public.__P___ler(text, text, text, text, text[], bigint, int, text, text, text) from public, anon, authenticated;
grant execute on function public.__P___ler(text, text, text, text, text[], bigint, int, text, text, text) to anon, authenticated;

-- ---------- 3. tempo real: só "mudou algo na mesa N" ----------
create or replace function __P___priv.grupo(p_caminho text, v jsonb) returns text language sql immutable as $$
  select case when g ~ '^([0-9]{1,3}|Delivery)$' then g else '_' end
  from (select case when split_part(p_caminho, '/', 1) = 'fidmesa' then split_part(p_caminho, '/', 2) else coalesce(v ->> 'mesa', '') end g) x $$;
create or replace function __P___priv.sinal() returns trigger language plpgsql security definer set search_path = public as $$
declare r record := coalesce(new, old); agora bigint := __P___priv.agora(); col text := split_part(r.caminho, '/', 1); g text;
begin
  if col not in ('pedidos', 'chamados', 'solicitacoes', 'fidmesa', 'contas') then return null; end if;
  for g in select distinct x from unnest(array[
      case when tg_op <> 'DELETE' then __P___priv.grupo(new.caminho, new.valor) end,
      case when tg_op <> 'INSERT' then __P___priv.grupo(old.caminho, old.valor) end]) x where x is not null loop
    insert into public.__P___sinal (loja, caminho, atualizado) values (r.loja, col || '/' || g, agora)
    on conflict (loja, caminho) do update set atualizado = excluded.atualizado;
  end loop;
  return null;
end $$;
revoke all on function __P___priv.sinal() from public, anon, authenticated;
delete from public.__P___sinal where caminho !~ '^[a-z]+/([0-9]{1,3}|Delivery|_)$';
-- ninguém de fora escreve no aviso (a regra já barrava; agora nem a permissão existe)
revoke insert, update, delete, truncate on public.__P___sinal from anon, authenticated;

-- ---------- 1. fotos e vídeos: licença de 10 minutos, pedida com o PIN do dono ----------
create table if not exists public.__P___vitrine_envio (
  nome text not null, tipo text not null check (tipo in ('subir', 'apagar')), loja text not null, expira bigint not null,
  primary key (nome, tipo)
);
alter table public.__P___vitrine_envio enable row level security;
revoke all on public.__P___vitrine_envio from anon, authenticated;

-- p_tipo: 'testar' (só confere o PIN), 'subir' (devolve o nome do arquivo novo) ou 'apagar' (p_nome do arquivo)
create or replace function public.__P___vitrine_pedir(p_loja text, p_pin text, p_tipo text, p_nome text default null, p_ext text default null, p_token text default null)
returns text language plpgsql security definer set search_path = public as $$
declare nm text; ext text := lower(coalesce(p_ext, ''));
begin
  if not __P___priv.dono_ok(p_loja, p_token, p_pin) then raise exception 'PIN do dono errado'; end if;
  if p_tipo = 'testar' then return 'ok'; end if;
  if not __P___priv.limite(p_loja, 'vitrine', 300, 3600000) then raise exception 'muitos envios agora, tente de novo em uma hora'; end if;
  delete from __P___vitrine_envio where expira < __P___priv.agora();
  if p_tipo = 'subir' then
    if ext = 'jpeg' then ext := 'jpg'; end if;
    if ext not in ('jpg', 'png', 'webp', 'mp4', 'webm', 'mov') then raise exception 'tipo de arquivo não aceito'; end if;
    nm := p_loja || '/' || encode(extensions.gen_random_bytes(12), 'hex') || '.' || ext;
  elsif p_tipo = 'apagar' then
    if p_nome is null or p_nome !~ ('^' || p_loja || '/[A-Za-z0-9._/-]{1,120}$') or p_nome ~ '\.\.' then raise exception 'arquivo inválido'; end if;
    nm := p_nome;
  else raise exception 'pedido inválido'; end if;
  insert into __P___vitrine_envio (nome, tipo, loja, expira) values (nm, p_tipo, p_loja, __P___priv.agora() + 600000)
  on conflict (nome, tipo) do update set expira = excluded.expira;
  perform __P___priv.acesso(p_loja, 'vitrine ' || p_tipo);
  return nm;
end $$;
revoke all on function public.__P___vitrine_pedir(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.__P___vitrine_pedir(text, text, text, text, text, text) to anon, authenticated;

create or replace function public.__P___vitrine_pode_tipo(p_nome text, p_tipo text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from __P___vitrine_envio where nome = p_nome and (p_tipo is null or tipo = p_tipo)
    and expira > (extract(epoch from clock_timestamp()) * 1000)::bigint) $$;
revoke all on function public.__P___vitrine_pode_tipo(text, text) from public;
grant execute on function public.__P___vitrine_pode_tipo(text, text) to anon, authenticated;
-- a função antiga (chave no link) não libera mais nada
create or replace function public.__P___vitrine_pode(p_nome text) returns boolean language sql stable security definer set search_path = public as $$
  select public.__P___vitrine_pode_tipo(p_nome, null) $$;
revoke all on function public.__P___vitrine_chave(text, text, text) from public, anon, authenticated;
drop policy if exists __P___vitrine_subir on storage.objects;
drop policy if exists __P___vitrine_ver on storage.objects;
drop policy if exists __P___vitrine_apagar on storage.objects;
create policy __P___vitrine_subir on storage.objects for insert to anon, authenticated
  with check (bucket_id = '__P__-vitrine' and public.__P___vitrine_pode_tipo(name, 'subir'));
create policy __P___vitrine_ver on storage.objects for select to anon, authenticated
  using (bucket_id = '__P__-vitrine' and public.__P___vitrine_pode_tipo(name, null));
create policy __P___vitrine_apagar on storage.objects for delete to anon, authenticated
  using (bucket_id = '__P__-vitrine' and public.__P___vitrine_pode_tipo(name, 'apagar'));

-- ---------- 5. entrar com PIN: trava por aparelho + teto por pessoa ----------
create or replace function public.__P___entrar(p_loja text, p_uid text, p_tela text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare seg record; tr record; tok text; agora bigint := __P___priv.agora(); bloq bigint; ip text := __P___priv.ip(); v_ch text; hora bigint; total int;
  podem jsonb := '{"garcom":["garcom","gerente","dono"],"cozinha":["cozinha","gerente","dono"],"dono":["dono","gerente"]}';
begin
  if p_tela not in ('garcom', 'cozinha', 'dono') or p_uid !~ '^[A-Za-z0-9_-]{2,40}$' then return jsonb_build_object('erro', 'pedido'); end if;
  v_ch := left(p_uid || '@' || ip, 110);
  hora := (agora / 3600000) * 3600000;
  select * into tr from __P___trava where loja = p_loja and uid = v_ch;
  if tr.ate > agora then return jsonb_build_object('erro', 'travado', 'ate', tr.ate); end if;
  -- muitas tentativas erradas para esta pessoa na última hora, de qualquer lugar: espera a hora virar
  select coalesce(n, 0) into total from __P___limite l where l.loja = p_loja and l.chave = 'falha:' || p_uid and l.janela = hora;
  if coalesce(total, 0) >= 20 then return jsonb_build_object('erro', 'travado', 'ate', hora + 3600000); end if;
  select * into seg from __P___segredo where loja = p_loja and uid = p_uid;
  if seg.pin_hash is null or p_pin is null or p_pin !~ '^[0-9]{4,6}$' or extensions.crypt(p_pin, seg.pin_hash) <> seg.pin_hash
     or not (podem -> p_tela) ? seg.papel then
    if seg.uid is null then return jsonb_build_object('erro', 'pin'); end if;
    perform __P___priv.limite(p_loja, 'falha:' || p_uid, 1000000, 3600000);
    insert into __P___trava (loja, uid, falhas, ate) values (p_loja, v_ch, 1, 0)
    on conflict (loja, uid) do update set falhas = __P___trava.falhas + 1 returning * into tr;
    perform __P___priv.acesso(p_loja, 'pin errado · ' || p_uid || ' · ' || p_tela);
    if tr.falhas % 5 = 0 then
      bloq := agora + least(86400000, 900000 * (2 ^ (tr.falhas / 5 - 1))::bigint);
      update __P___trava set ate = bloq where loja = p_loja and uid = v_ch;
      perform __P___priv.log(p_loja, p_uid, 'travado', p_tela || ' · ' || tr.falhas || ' erros · ' || ip);
      return jsonb_build_object('erro', 'travado', 'ate', bloq);
    end if;
    perform __P___priv.log(p_loja, p_uid, 'pin errado', p_tela || ' · ' || ip);
    return jsonb_build_object('erro', 'pin', 'restam', 5 - tr.falhas % 5);
  end if;
  delete from __P___trava where loja = p_loja and uid in (p_uid, v_ch);
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  delete from __P___sessao where expira < agora;
  insert into __P___sessao values (__P___priv.sha(tok), p_loja, p_uid, seg.papel, p_tela, agora,
    agora + case when p_tela = 'dono' then 12 * 3600000 else 30 * 86400000::bigint end);
  perform __P___priv.log(p_loja, p_uid, 'entrou', p_tela || ' · ' || ip);
  perform __P___priv.acesso(p_loja, 'entrou · ' || p_uid || ' · ' || p_tela);
  if __P___priv.limite(p_loja, 'limpeza', 1, 3600000) then perform __P___priv.limpar(p_loja); end if;
  return jsonb_build_object('token', tok, 'papel', seg.papel, 'padrao', seg.padrao);
end $$;
revoke all on function public.__P___entrar(text, text, text, text) from public, anon, authenticated;
grant execute on function public.__P___entrar(text, text, text, text) to anon, authenticated;

-- ---------- 6. clube: segredo "forte" só no celular que criou o cartão ----------
alter table public.__P___cartao_seg add column if not exists fortes text[] not null default '{}';
alter table public.__P___cartao_seg add column if not exists promo_em bigint;
alter table public.__P___cartao_seg add column if not exists promo_ip text;
alter table public.__P___cartao_seg add column if not exists promo_texto text;
update public.__P___cartao_seg set fortes = segredos where fortes = '{}' and segredos <> '{}';
create or replace function __P___priv.dono_forte(p_loja text, p_k text, p_s text) returns boolean language sql stable as $$
  select p_k is not null and p_s is not null and length(p_s) between 32 and 100 and exists (
    select 1 from public.__P___cartao_seg where loja = p_loja and k = p_k and __P___priv.sha(p_s) = any(fortes)) $$;

drop function if exists public.__P___cartao_abrir(text, text, text, boolean);
create or replace function public.__P___cartao_abrir(p_loja text, p_nome text, p_tel text, p_promo boolean default false, p_s text default null, p_texto text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare dig text := __P___priv.cel_normal(p_tel); nm text := __P___priv.nome_limpo(p_nome);
  v_k text; c jsonb; s text; agora bigint := __P___priv.agora(); ant record; dono text; novo boolean; forte boolean; promo_antes boolean;
begin
  if not exists (select 1 from __P___loja where loja = p_loja) then return jsonb_build_object('erro', 'loja'); end if;
  if dig is null then return jsonb_build_object('erro', 'Confira o celular. Pode ser com ou sem DDD'); end if;
  if nm is null or length(nm) < 2 then return jsonb_build_object('erro', 'Digite o seu nome'); end if;
  if not __P___priv.limite(p_loja, 'abrir', 60, 60000) then return jsonb_build_object('erro', 'Muita gente entrando agora. Tente de novo em 1 minuto'); end if;
  v_k := __P___priv.chave_cel(p_loja, dig);
  if not __P___priv.limite(p_loja, 'abrir:' || v_k, 8, 3600000) then return jsonb_build_object('erro', 'Muitas tentativas com este celular. Chame o garçom'); end if;
  select valor into c from __P___no where loja = p_loja and caminho = 'cartoes/' || v_k;
  dono := coalesce(c ->> 'nome', (select valor ->> 'nome' from __P___no where loja = p_loja
    and caminho = any(select 'cartoes/' || x from unnest(__P___priv.chaves_antigas(p_loja, dig)) x) order by atualizado desc limit 1));
  if dono is not null and __P___priv.comparavel(dono) <> __P___priv.comparavel(nm) then
    return jsonb_build_object('erro', 'Este celular já tem cartão com outro nome. Use o mesmo primeiro nome ou chame o garçom');
  end if;
  novo := dono is null;
  forte := novo or __P___priv.dono_forte(p_loja, v_k, p_s);
  for ant in select caminho, valor from __P___no where loja = p_loja
      and caminho = any(select 'cartoes/' || x from unnest(__P___priv.chaves_antigas(p_loja, dig)) x) for update loop
    if __P___priv.comparavel(ant.valor ->> 'nome') <> __P___priv.comparavel(dono) then continue; end if;
    if c is null then
      c := (ant.valor - 'promo' - 'promoEm') || jsonb_build_object('final', right(dig, 4));
    else
      c := c || jsonb_build_object(
        'pontos', coalesce((c ->> 'pontos')::numeric, 0) + coalesce((ant.valor ->> 'pontos')::numeric, 0),
        'visitas', coalesce((c ->> 'visitas')::int, 0) + coalesce((ant.valor ->> 'visitas')::int, 0),
        'tSelo', greatest(coalesce((c ->> 'tSelo')::bigint, 0), coalesce((ant.valor ->> 'tSelo')::bigint, 0)),
        'criado', least(coalesce((c ->> 'criado')::bigint, agora), coalesce((ant.valor ->> 'criado')::bigint, agora)));
    end if;
    delete from __P___no where loja = p_loja and caminho = ant.caminho;
    delete from __P___cartao_seg where loja = p_loja and k = substr(ant.caminho, 9);
  end loop;
  if c is null then
    c := jsonb_build_object('nome', nm, 'final', right(dig, 4), 'pontos', 0, 'visitas', 0, 'tSelo', 0, 'criado', agora, 'avisoEm', agora);
  end if;
  insert into __P___no (loja, caminho, valor) values (p_loja, 'cartoes/' || v_k, c) on conflict (loja, caminho) do nothing;
  promo_antes := coalesce((c ->> 'promo')::boolean, false);
  -- aceitar promoções: só no cartão novo ou no celular que criou o cartão. Tirar o aceite: sempre pode.
  if p_promo and (forte or promo_antes) then c := c || jsonb_build_object('promo', true, 'promoEm', case when promo_antes then coalesce((c ->> 'promoEm')::bigint, agora) else agora end);
  elsif not p_promo and promo_antes then c := c || jsonb_build_object('promo', false, 'promoEm', agora);
  end if;
  update __P___no set valor = c, atualizado = agora where loja = p_loja and caminho = 'cartoes/' || v_k;
  s := encode(extensions.gen_random_bytes(24), 'hex');
  insert into __P___cartao_seg as cs (loja, k, segredos, tel, fortes, promo_em, promo_ip, promo_texto)
  values (p_loja, v_k, array[__P___priv.sha(s)], case when (c ->> 'promo') = 'true' then dig end,
    case when forte then array[__P___priv.sha(s)] else '{}'::text[] end,
    case when (c ->> 'promo') = 'true' then agora end, case when (c ->> 'promo') = 'true' then __P___priv.ip() end,
    case when (c ->> 'promo') = 'true' then left(coalesce(p_texto, 'promo-v1'), 60) end)
  on conflict (loja, k) do update set segredos = (array[__P___priv.sha(s)] || cs.segredos)[1:5],
    fortes = case when forte then (array[__P___priv.sha(s)] || cs.fortes)[1:5] else cs.fortes end,
    tel = case when (c ->> 'promo') = 'true' then dig else null end,
    promo_em = case when (c ->> 'promo') = 'true' and not promo_antes then agora when (c ->> 'promo') = 'true' then cs.promo_em end,
    promo_ip = case when (c ->> 'promo') = 'true' and not promo_antes then __P___priv.ip() when (c ->> 'promo') = 'true' then cs.promo_ip end,
    promo_texto = case when (c ->> 'promo') = 'true' and not promo_antes then left(coalesce(p_texto, 'promo-v1'), 60) when (c ->> 'promo') = 'true' then cs.promo_texto end;
  if (c ->> 'promo') = 'true' and not promo_antes then perform __P___priv.log(p_loja, 'cliente', 'aceitou promoções', left(v_k, 6)); end if;
  perform __P___priv.acesso(p_loja, 'abriu comanda');
  return jsonb_build_object('k', v_k, 's', s, 'nome', c ->> 'nome', 'final', c ->> 'final', 'promo', coalesce((c ->> 'promo')::boolean, false), 'forte', forte);
end $$;
revoke all on function public.__P___cartao_abrir(text, text, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.__P___cartao_abrir(text, text, text, boolean, text, text) to anon, authenticated;

-- apagar os dados: o celular que criou o cartão, ou o dono/gerente no painel. Tira também das cópias de segurança.
drop function if exists public.__P___cartao_apagar(text, text, text);
create or replace function public.__P___cartao_apagar(p_loja text, p_k text, p_s text default null, p_token text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare ses record;
begin
  select * into ses from __P___priv.sessao(p_loja, p_token);
  if not __P___priv.dono_forte(p_loja, p_k, p_s) and ses.papel is distinct from 'dono' and ses.papel is distinct from 'gerente' then return false; end if;
  delete from __P___no where loja = p_loja and caminho = 'cartoes/' || p_k;
  delete from __P___cartao_seg where loja = p_loja and k = p_k;
  update __P___no set valor = valor - p_k, atualizado = __P___priv.agora() where loja = p_loja and colecao = 'fidmesa' and valor ? p_k;
  delete from __P___no where loja = p_loja and colecao = 'fidmesa' and valor = '{}'::jsonb;
  update __P___no set valor = (valor - 'cliente') || jsonb_build_object('comanda', 'apagado-' || left(md5(p_k), 8)), atualizado = __P___priv.agora()
    where loja = p_loja and colecao in ('pedidos', 'chamados', 'solicitacoes') and valor ->> 'comanda' = p_k;
  update __P___copia set dados = dados
    || jsonb_build_object('__P___no', coalesce((select jsonb_agg(case
          when e #>> '{valor,comanda}' = p_k then jsonb_set(e, '{valor}', ((e -> 'valor') - 'cliente') || jsonb_build_object('comanda', 'apagado-' || left(md5(p_k), 8)))
          when e ->> 'colecao' = 'fidmesa' or e ->> 'caminho' like 'fidmesa/%' then jsonb_set(e, '{valor}', (e -> 'valor') - p_k)
          else e end)
        from jsonb_array_elements(dados -> '__P___no') e where e ->> 'caminho' <> 'cartoes/' || p_k), '[]'::jsonb))
    || jsonb_build_object('__P___cartao_seg', coalesce((select jsonb_agg(e) from jsonb_array_elements(dados -> '__P___cartao_seg') e where e ->> 'k' <> p_k), '[]'::jsonb))
    where loja = p_loja;
  perform __P___priv.log(p_loja, coalesce(ses.uid, 'cliente'), 'apagou os dados', left(p_k, 6));
  perform __P___priv.acesso(p_loja, 'apagou dados de cartão');
  return true;
end $$;
revoke all on function public.__P___cartao_apagar(text, text, text, text) from public, anon, authenticated;
grant execute on function public.__P___cartao_apagar(text, text, text, text) to anon, authenticated;

-- marcar presença na mesa: precisa estar na mesa (código da plaquinha)
drop function if exists public.__P___mesa_marcar(text, text, text, text, text);
create or replace function public.__P___mesa_marcar(p_loja text, p_mesa text, p_k text, p_s text, p_quer text default null, p_mt text default null)
returns void language plpgsql security definer set search_path = public as $$
declare m text := __P___priv.mesa_ok(p_loja, to_jsonb(p_mesa)); nm text;
begin
  if not __P___priv.dono_cartao(p_loja, p_k, p_s) then raise exception 'abra a comanda de novo'; end if;
  -- sem o código da plaquinha não marca presença (de longe ninguém aparece na mesa dos outros)
  if not __P___priv.mesa_t_ok(p_loja, m, p_mt) then return; end if;
  if p_quer is not null and not exists (select 1 from __P___premio where loja = p_loja and id = p_quer) then raise exception 'prêmio inválido'; end if;
  select __P___priv.primeiro(valor ->> 'nome') into nm from __P___no where loja = p_loja and caminho = 'cartoes/' || p_k;
  perform __P___gravar_interno(p_loja, 'fidmesa/' || m || '/' || p_k, jsonb_strip_nulls(jsonb_build_object('nome', nm, 't', __P___priv.agora(), 'quer', p_quer)));
end $$;
revoke all on function public.__P___mesa_marcar(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.__P___mesa_marcar(text, text, text, text, text, text) to anon, authenticated;

-- trocar pontos: a equipe, ou o celular que criou o cartão e está na mesa
drop function if exists public.__P___resgatar(text, text, text, text, text, text);
create or replace function public.__P___resgatar(p_loja text, p_mesa text, p_k text, p_premio text, p_s text default null, p_token text default null, p_mt text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m text := __P___priv.mesa_ok(p_loja, to_jsonb(p_mesa)); c jsonb; pr record; custo int; base int; venc boolean; v_id text; agora bigint := __P___priv.agora(); val int; equipe boolean;
begin
  equipe := exists (select 1 from __P___priv.sessao(p_loja, p_token));
  if not equipe then
    if not __P___priv.dono_forte(p_loja, p_k, p_s) then
      if __P___priv.dono_cartao(p_loja, p_k, p_s) then raise exception 'neste celular a troca de pontos é pelo garçom: chame o garçom'; end if;
      raise exception 'abra a comanda de novo';
    end if;
    if not __P___priv.mesa_t_ok(p_loja, m, p_mt) then raise exception 'leia o QR da mesa de novo'; end if;
  end if;
  select x.pontos into custo from __P___premio x where x.loja = p_loja and x.id = p_premio;
  select * into pr from __P___preco x where x.loja = p_loja and x.id = p_premio;
  if custo is null or pr.id is null then raise exception 'prêmio inválido'; end if;
  select valor into c from __P___no where loja = p_loja and caminho = 'cartoes/' || p_k for update;
  if c is null then raise exception 'cartão não encontrado'; end if;
  select validade_dias into val from __P___loja where loja = p_loja;
  venc := coalesce((c ->> 'tSelo')::bigint, 0) > 0 and agora - (c ->> 'tSelo')::bigint > val * 86400000::bigint;
  base := case when venc then 0 else greatest(0, floor(coalesce((c ->> 'pontos')::numeric, 0))::int) end;
  if base < custo then return jsonb_build_object('ok', false); end if;
  update __P___no set valor = c || jsonb_build_object('pontos', base - custo, 'resgates', coalesce((c ->> 'resgates')::int, 0) + 1), atualizado = agora
    where loja = p_loja and caminho = 'cartoes/' || p_k;
  v_id := to_hex(agora) || substr(md5(random()::text), 1, 5);
  insert into __P___no (loja, caminho, valor) values (p_loja, 'pedidos/' || v_id, jsonb_build_object(
    'mesa', m, 'area', pr.area, 'comanda', p_k, 'cliente', __P___priv.primeiro(c ->> 'nome'), 'origem', 'premio', 'premio', true,
    'itens', jsonb_build_array(jsonb_build_object('id', pr.id, 'nome', 'Prêmio: ' || pr.nome, 'preco', 0, 'qtd', 1, 'premio', true, 'obs', 'Clube de pontos · ' || custo || ' pontos')),
    'status', 'novo', 'criado', agora, 'pago', false));
  perform __P___gravar_interno(p_loja, 'fidmesa/' || m || '/' || p_k || '/quer', null);
  perform __P___priv.acesso(p_loja, 'trocou pontos · mesa ' || m);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
revoke all on function public.__P___resgatar(text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.__P___resgatar(text, text, text, text, text, text, text) to anon, authenticated;

-- ---------- 8. Básico: troca de pontos e estoque não existem para quem está de fora ----------
--@basico revoke execute on function public.__P___resgatar(text, text, text, text, text, text, text) from anon, authenticated;
--@basico revoke execute on function public.__P___estoque_ler(text, text, text) from anon, authenticated;
--@basico revoke execute on function public.__P___estoque_salvar(text, text, jsonb, text) from anon, authenticated;
--@basico revoke execute on function public.__P___estoque_mexer(text, text, text, text, numeric, text, text) from anon, authenticated;
--@basico revoke execute on function public.__P___estoque_apagar(text, text, text, text) from anon, authenticated;
--@basico revoke execute on function public.__P___estoque_baixo(text, text) from anon, authenticated;

-- ---------- 10. limpeza diária e registros ----------
create or replace function __P___priv.limpar(p_loja text) returns void language plpgsql as $$
declare dia bigint := __P___priv.agora() - 86400000;
begin
  update public.__P___no set valor = valor - 'cliente' - 'comanda' - 'final' - 'rh'
    where loja = p_loja and colecao in ('pedidos', 'chamados', 'solicitacoes') and atualizado < dia
      and (valor ? 'cliente' or valor ? 'comanda' or valor ? 'final' or valor ? 'rh') and (colecao <> 'pedidos' or (valor ->> 'pago') = 'true');
  delete from public.__P___no where loja = p_loja and colecao = 'fidmesa' and atualizado < dia;
  with velhos as (
    select split_part(caminho, '/', 2) k from public.__P___no where loja = p_loja and colecao = 'cartoes'
      and greatest(coalesce((valor ->> 'tSelo')::bigint, 0), coalesce((valor ->> 'criado')::bigint, 0)) < __P___priv.agora() - 730 * 86400000::bigint)
  , a as (delete from public.__P___cartao_seg s using velhos where s.loja = p_loja and s.k = velhos.k)
  delete from public.__P___no n using velhos where n.loja = p_loja and n.caminho = 'cartoes/' || velhos.k;
  delete from public.__P___log where loja = p_loja and quando < now() - interval '1 year';
  delete from public.__P___acesso where loja = p_loja and quando < now() - interval '190 days';
  delete from public.__P___limite where loja = p_loja and janela < __P___priv.agora() - 86400000;
  delete from public.__P___sinal where loja = p_loja and atualizado < __P___priv.agora() - 2 * 86400000::bigint;
  delete from public.__P___trava where loja = p_loja and ate < __P___priv.agora() - 86400000 and falhas % 5 <> 0;
  delete from public.__P___vitrine_envio where loja = p_loja and expira < __P___priv.agora();
--@premium   delete from public.__P___entrega where loja = p_loja and criado < __P___priv.agora() - 30 * 86400000::bigint;
end $$;
revoke all on function __P___priv.limpar(text) from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = '__P__-limpeza-diaria';
select cron.schedule('__P__-limpeza-diaria', '30 7 * * *', $$select __P___priv.limpar(loja) from public.__P___loja$$);
