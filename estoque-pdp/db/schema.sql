-- Estoque Pão Doce Pão: tabelas e funções. Idempotente: pode rodar de novo.
-- Só cria objetos com prefixo estoque_. Não mexe em nada mais deste banco.

create table if not exists estoque_fornecedores (
  id     serial primary key,
  nome   text not null unique,
  dias   int[] not null default '{}',   -- 1 = segunda ... 5 = sexta; vazio = quando precisar
  ordem  int not null default 0
);

create table if not exists estoque_produtos (
  id            serial primary key,
  fornecedor_id int not null references estoque_fornecedores(id),
  nome          text not null,
  unidade       text not null default 'un' check (unidade in ('un','cx')),
  ideal         int check (ideal is null or ideal >= 0),
  ordem         int not null default 0,
  ativo         boolean not null default true
);

create table if not exists estoque_contagens (
  id            serial primary key,
  fornecedor_id int not null references estoque_fornecedores(id),
  chave         text unique,
  criado_em     timestamptz not null default now(),
  pedido_em     timestamptz
);

create table if not exists estoque_itens (
  contagem_id int not null references estoque_contagens(id) on delete cascade,
  produto_id  int not null references estoque_produtos(id),
  contado     int check (contado is null or contado >= 0),   -- null = não contado
  pedido      int check (pedido is null or pedido >= 0),
  primary key (contagem_id, produto_id)
);

alter table estoque_fornecedores enable row level security;
alter table estoque_produtos     enable row level security;
alter table estoque_contagens    enable row level security;
alter table estoque_itens        enable row level security;
-- Sem políticas: as tabelas só são acessadas pelas funções abaixo.

create or replace function estoque_dados() returns json
language sql security definer set search_path = public as $$
  select json_build_object(
    'fornecedores', coalesce((select json_agg(f order by f.ordem) from
        (select id, nome, dias, ordem from estoque_fornecedores) f), '[]'),
    'produtos', coalesce((select json_agg(p order by p.ordem) from
        (select id, fornecedor_id, nome, unidade, ideal, ordem
           from estoque_produtos where ativo) p), '[]'),
    'contagens', coalesce((select json_agg(c order by c.criado_em desc) from (
        select c.id, c.fornecedor_id, c.criado_em, c.pedido_em,
               coalesce((select json_agg(json_build_object(
                   'produto_id', i.produto_id, 'contado', i.contado, 'pedido', i.pedido))
                 from estoque_itens i where i.contagem_id = c.id), '[]') as itens
          from (select *, row_number() over (partition by fornecedor_id order by criado_em desc) as n
                  from estoque_contagens) c
         where c.n <= 6) c), '[]')
  );
$$;

create or replace function estoque_enviar_contagem(p_fornecedor int, p_itens json, p_chave text)
returns int language plpgsql security definer set search_path = public as $$
declare v_id int;
begin
  select id into v_id from estoque_contagens where chave = p_chave;
  if v_id is not null then return v_id; end if;
  insert into estoque_contagens (fornecedor_id, chave) values (p_fornecedor, p_chave)
    returning id into v_id;
  insert into estoque_itens (contagem_id, produto_id, contado)
    select v_id, (x->>'produto_id')::int, (x->>'contado')::int
      from json_array_elements(p_itens) x;
  return v_id;
end $$;

create or replace function estoque_salvar_pedido(p_contagem int, p_itens json, p_feito boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into estoque_itens (contagem_id, produto_id, contado, pedido)
    select p_contagem, (x->>'produto_id')::int, null, nullif(x->>'pedido','')::int
      from json_array_elements(p_itens) x
  on conflict (contagem_id, produto_id) do update set pedido = excluded.pedido;
  if p_feito then
    update estoque_contagens set pedido_em = now() where id = p_contagem;
  end if;
end $$;

create or replace function estoque_salvar_produto(p_produto json)
returns int language plpgsql security definer set search_path = public as $$
declare v_id int := nullif(p_produto->>'id','')::int;
begin
  if v_id is null then
    insert into estoque_produtos (fornecedor_id, nome, unidade, ideal, ordem)
    values ((p_produto->>'fornecedor_id')::int, p_produto->>'nome',
            coalesce(p_produto->>'unidade','un'), nullif(p_produto->>'ideal','')::int,
            coalesce((select max(ordem) + 1 from estoque_produtos), 0))
    returning id into v_id;
  else
    update estoque_produtos set
      fornecedor_id = (p_produto->>'fornecedor_id')::int,
      nome = p_produto->>'nome',
      unidade = coalesce(p_produto->>'unidade','un'),
      ideal = nullif(p_produto->>'ideal','')::int
    where id = v_id;
  end if;
  return v_id;
end $$;

create or replace function estoque_remover_produto(p_id int)
returns void language sql security definer set search_path = public as $$
  update estoque_produtos set ativo = false where id = p_id;
$$;

create or replace function estoque_salvar_fornecedor(p_id int, p_dias int[])
returns void language sql security definer set search_path = public as $$
  update estoque_fornecedores set dias = coalesce(p_dias, '{}') where id = p_id;
$$;

revoke all on function estoque_dados(), estoque_enviar_contagem(int, json, text),
  estoque_salvar_pedido(int, json, boolean), estoque_salvar_produto(json),
  estoque_remover_produto(int), estoque_salvar_fornecedor(int, int[]) from public;
grant execute on function estoque_dados(), estoque_enviar_contagem(int, json, text),
  estoque_salvar_pedido(int, json, boolean), estoque_salvar_produto(json),
  estoque_remover_produto(int), estoque_salvar_fornecedor(int, int[]) to anon, authenticated;

alter table estoque_itens alter column contado drop not null;

-- Histórico: pedidos (contagens com algum "pedir" > 0) no intervalo [p_desde, p_ate).
-- A data do pedido é pedido_em (quando marcado como pedido) ou, se ainda não marcado, criado_em.
create or replace function estoque_historico(p_desde timestamptz, p_ate timestamptz)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.data desc), '[]') from (
    select c.id, c.fornecedor_id, c.criado_em, c.pedido_em,
           coalesce(c.pedido_em, c.criado_em) as data,
           (select json_agg(json_build_object('produto_id', i.produto_id, 'nome', p.nome,
                     'unidade', p.unidade, 'contado', i.contado, 'pedido', i.pedido) order by p.ordem)
              from estoque_itens i join estoque_produtos p on p.id = i.produto_id
             where i.contagem_id = c.id and i.pedido > 0) as itens
      from estoque_contagens c
     where coalesce(c.pedido_em, c.criado_em) >= p_desde
       and coalesce(c.pedido_em, c.criado_em) < p_ate
       and exists (select 1 from estoque_itens i where i.contagem_id = c.id and i.pedido > 0)
       and (c.chave is null or c.chave not like 'teste-%')
  ) x;
$$;
revoke all on function estoque_historico(timestamptz, timestamptz) from public;
grant execute on function estoque_historico(timestamptz, timestamptz) to anon, authenticated;
