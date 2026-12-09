-- Pede Direto · Queiroz Gestão
-- Todas as tabelas têm prefixo pd_ para conviver com outros sistemas no mesmo projeto.
-- RLS ligado e SEM políticas: só o servidor (service_role) lê e grava. O navegador nunca acessa o banco direto.

create extension if not exists pgcrypto;

create table if not exists pd_lojas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  nome text not null,
  cor text not null default '#FF6A3D',
  logo_url text,
  capa_url text,
  whatsapp text,
  instagram text,
  endereco text,
  cidade text default 'Frutal',
  chave_pix text,
  nome_pix text,
  cidade_pix text,
  taxa_ifood numeric not null default 27,
  meta_direto int not null default 50,
  google_review_url text,
  horarios jsonb not null default '{}'::jsonb,
  modo_abertura text not null default 'auto' check (modo_abertura in ('auto','aberta','fechada')),
  pedido_minimo numeric not null default 0,
  tempo_entrega text default '40 a 60 min',
  aceita_entrega boolean not null default true,
  aceita_retirada boolean not null default true,
  pagamentos jsonb not null default '{"pix":true,"dinheiro":true,"cartao":true}'::jsonb,
  fidelidade jsonb not null default '{"tipo":"selos","meta":10,"premio":"1 pizza grande","cashback_pct":5}'::jsonb,
  cupom_sacola text,
  oferta_sacola text default 'Na próxima, peça direto e ganhe um desconto',
  plano text not null default 'essencial',
  assinatura_status text not null default 'teste' check (assinatura_status in ('teste','ativa','atrasada','cancelada')),
  assinatura_vence date default (current_date + 14),
  seq_pedido int not null default 0,
  criado_em timestamptz not null default now()
);

create table if not exists pd_usuarios (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid references pd_lojas(id) on delete cascade,
  nome text not null,
  email text unique not null,
  senha_hash text not null,
  papel text not null default 'dono' check (papel in ('dono','atendente','admin')),
  criado_em timestamptz not null default now()
);

create table if not exists pd_categorias (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  nome text not null,
  ordem int not null default 0
);
create index if not exists pd_categorias_loja on pd_categorias(loja_id);

create table if not exists pd_produtos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  categoria_id uuid references pd_categorias(id) on delete set null,
  nome text not null,
  descricao text,
  preco numeric not null default 0,
  foto_url text,
  video_url text,
  modelo_url text,
  destaque boolean not null default false,
  ativo boolean not null default true,
  esgotado boolean not null default false,
  ordem int not null default 0,
  grupos jsonb not null default '[]'::jsonb,
  sugestoes uuid[] not null default '{}', -- "combina com": itens sugeridos junto com este
  tamanho_cm numeric                       -- maior medida real do prato, para o 3D na mesa em tamanho real
);
create index if not exists pd_produtos_loja on pd_produtos(loja_id);

create table if not exists pd_bairros (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  nome text not null,
  taxa numeric not null default 0,
  ativo boolean not null default true
);
create index if not exists pd_bairros_loja on pd_bairros(loja_id);

create table if not exists pd_clientes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  telefone text not null,
  nome text not null,
  token text not null default encode(gen_random_bytes(18),'hex'),
  endereco jsonb,
  origem text,
  aniversario date,
  opt_in boolean not null default false,
  opt_in_em timestamptz,
  selos int not null default 0,
  cashback numeric not null default 0,
  total_gasto numeric not null default 0,
  pedidos_count int not null default 0,
  ultimo_pedido_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (loja_id, telefone)
);
create index if not exists pd_clientes_token on pd_clientes(token);

create table if not exists pd_pedidos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  numero int not null,
  token text not null unique default encode(gen_random_bytes(12),'hex'),
  cliente_id uuid references pd_clientes(id) on delete set null,
  status text not null default 'novo' check (status in ('novo','preparo','saiu','entregue','cancelado')),
  tipo text not null default 'entrega' check (tipo in ('entrega','retirada')),
  endereco jsonb,
  bairro text,
  itens jsonb not null default '[]'::jsonb,
  subtotal numeric not null default 0,
  taxa_entrega numeric not null default 0,
  desconto numeric not null default 0,
  cashback_usado numeric not null default 0,
  total numeric not null default 0,
  pagamento text not null default 'pix' check (pagamento in ('pix','dinheiro','cartao')),
  troco_para numeric,
  pago boolean not null default false,
  origem text,
  cupom_codigo text,
  observacao text,
  fidelidade_creditada boolean not null default false,
  nota int check (nota between 1 and 5),
  comentario text,
  avaliado_em timestamptz,
  clicou_google boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (loja_id, numero)
);
create index if not exists pd_pedidos_loja_data on pd_pedidos(loja_id, criado_em desc);

create table if not exists pd_cupons (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  codigo text not null,
  tipo text not null default 'valor' check (tipo in ('valor','pct','frete')),
  valor numeric not null default 0,
  minimo numeric not null default 0,
  primeiro_pedido boolean not null default false,
  uso_unico boolean not null default true,
  limite_usos int,
  usos int not null default 0,
  validade date,
  ativo boolean not null default true,
  cliente_id uuid references pd_clientes(id) on delete cascade,
  criado_em timestamptz not null default now(),
  unique (loja_id, codigo)
);

create table if not exists pd_uso_cupons (
  id uuid primary key default gen_random_uuid(),
  cupom_id uuid not null references pd_cupons(id) on delete cascade,
  cliente_id uuid references pd_clientes(id) on delete cascade,
  pedido_id uuid references pd_pedidos(id) on delete cascade,
  criado_em timestamptz not null default now()
);

create table if not exists pd_ifood_manuais (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  mes date not null,
  pedidos int not null default 0,
  valor numeric not null default 0,
  unique (loja_id, mes)
);

create table if not exists pd_promocoes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  titulo text not null,
  texto text not null,
  cupom_codigo text,
  criado_em timestamptz not null default now()
);

create table if not exists pd_fidelidade_mov (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references pd_lojas(id) on delete cascade,
  cliente_id uuid not null references pd_clientes(id) on delete cascade,
  pedido_id uuid references pd_pedidos(id) on delete set null,
  tipo text not null check (tipo in ('selo','premio','cashback_credito','cashback_uso')),
  valor numeric not null default 0,
  descricao text,
  criado_em timestamptz not null default now()
);

-- número do pedido por loja, sem corrida
create or replace function pd_proximo_numero(p_loja uuid) returns int
language sql as $$
  update pd_lojas set seq_pedido = seq_pedido + 1 where id = p_loja returning seq_pedido;
$$;

-- RLS: nega tudo para anon/authenticated
do $$ declare t text; begin
  foreach t in array array['pd_lojas','pd_usuarios','pd_categorias','pd_produtos','pd_bairros','pd_clientes','pd_pedidos','pd_cupons','pd_uso_cupons','pd_ifood_manuais','pd_promocoes','pd_fidelidade_mov'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
revoke execute on function pd_proximo_numero(uuid) from anon, authenticated, public;

-- fotos do cardápio
insert into storage.buckets (id, name, public) values ('pede-direto','pede-direto', true)
on conflict (id) do nothing;

-- migração: sugestão de acompanhamento
alter table pd_produtos add column if not exists sugestoes uuid[] not null default '{}';
alter table pd_produtos add column if not exists tamanho_cm numeric;
