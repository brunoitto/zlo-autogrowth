-- ZLO AutoGrowth — schema multi-tenant inicial.
-- Cada linha de dado pertence a uma loja. O isolamento é imposto por RLS no
-- banco, não pela aplicação: uma query sem filtro simplesmente não retorna
-- linhas de outra loja.

-- ---------------------------------------------------------------------------
-- Tenant e associação de usuários
-- ---------------------------------------------------------------------------

create table public.lojas (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null check (length(trim(nome)) between 2 and 120),
  email      text,
  timezone   text not null default 'America/Sao_Paulo',
  criada_em  timestamptz not null default now()
);

create table public.membros (
  loja_id     uuid not null references public.lojas (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  papel       text not null default 'dono' check (papel in ('dono', 'gestor', 'atendente')),
  criado_em   timestamptz not null default now(),
  primary key (loja_id, user_id)
);

-- Um usuário pertence a uma loja só. Simplifica o RLS e reflete o produto.
create unique index membros_user_unico on public.membros (user_id);

-- Resolve as lojas do usuário atual.
-- SECURITY DEFINER é essencial: sem ele, a policy de `membros` consultaria
-- `membros` e entraria em recursão infinita.
create or replace function public.lojas_do_usuario()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select loja_id from public.membros where user_id = (select auth.uid());
$$;

revoke all on function public.lojas_do_usuario() from public;
grant execute on function public.lojas_do_usuario() to authenticated;

-- ---------------------------------------------------------------------------
-- Dados operacionais da loja
-- ---------------------------------------------------------------------------

create table public.contatos (
  id          uuid primary key default gen_random_uuid(),
  loja_id     uuid not null references public.lojas (id) on delete cascade,
  nome        text not null check (length(trim(nome)) between 2 and 120),
  telefone    text not null default '',
  veiculo     text not null default '',
  valor       numeric(12,2) not null default 0 check (valor >= 0),
  origem      text not null default '',
  etapa       text not null default 'Novo lead' check (etapa in (
                'Novo lead', 'Em atendimento', 'Qualificado', 'Visita agendada',
                'Negociação', 'Venda concluída', 'Perdido')),
  responsavel text not null default '',
  notas       text not null default '',
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index contatos_loja_etapa on public.contatos (loja_id, etapa);
create index contatos_loja_nome on public.contatos (loja_id, nome);

create table public.mensagens (
  id         uuid primary key default gen_random_uuid(),
  loja_id    uuid not null references public.lojas (id) on delete cascade,
  contato_id uuid not null references public.contatos (id) on delete cascade,
  autor      text not null default 'loja' check (autor in ('loja', 'cliente', 'agente')),
  conteudo   text not null,
  criada_em  timestamptz not null default now()
);

create index mensagens_contato on public.mensagens (loja_id, contato_id, criada_em);

-- memorias, eventos, posts e equipe compartilham o formato `Entry` do frontend.
create table public.registros (
  id         uuid primary key default gen_random_uuid(),
  loja_id    uuid not null references public.lojas (id) on delete cascade,
  colecao    text not null check (colecao in ('memoria', 'evento', 'post', 'equipe')),
  titulo     text not null check (length(trim(titulo)) between 1 and 200),
  conteudo   text not null default '',
  data       date,
  tipo       text not null default '',
  criado_em  timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index registros_loja_colecao on public.registros (loja_id, colecao, data);

create table public.agentes (
  loja_id      uuid primary key references public.lojas (id) on delete cascade,
  nome         text not null default 'Assistente ZLO',
  loja_nome    text not null default '',
  tom          text not null default 'Consultivo',
  instrucoes   text not null default '',
  saudacao     text not null default '',
  transferencia text not null default '',
  horarios     text not null default '',
  ativo        boolean not null default false,
  atualizado_em timestamptz not null default now()
);

create table public.conexoes (
  loja_id       uuid primary key references public.lojas (id) on delete cascade,
  evolution_url text not null default '',
  instancia     text not null default '',
  atualizado_em timestamptz not null default now()
);

-- Leads da landing page. Não pertencem a uma loja: chegam antes do cadastro.
create table public.leads (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null check (length(trim(nome)) between 2 and 120),
  empresa   text not null check (length(trim(empresa)) between 2 and 120),
  telefone  text not null check (length(telefone) between 10 and 20),
  estoque   text not null,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.lojas     enable row level security;
alter table public.membros   enable row level security;
alter table public.contatos  enable row level security;
alter table public.mensagens enable row level security;
alter table public.registros enable row level security;
alter table public.agentes   enable row level security;
alter table public.conexoes  enable row level security;
alter table public.leads     enable row level security;

-- A loja em si: membros leem e atualizam, ninguém cria ou apaga direto
-- (criação passa por public.criar_loja, abaixo).
create policy "membros leem a própria loja" on public.lojas
  for select to authenticated using (id in (select public.lojas_do_usuario()));

create policy "membros atualizam a própria loja" on public.lojas
  for update to authenticated
  using (id in (select public.lojas_do_usuario()))
  with check (id in (select public.lojas_do_usuario()));

-- Associações: somente leitura. Não há policy de INSERT de propósito — senão um
-- usuário poderia se inserir na loja de outro e ler todos os dados dela.
create policy "membros veem a própria equipe" on public.membros
  for select to authenticated using (loja_id in (select public.lojas_do_usuario()));

-- Tabelas operacionais: acesso total dentro da própria loja.
-- O WITH CHECK impede gravar linha carimbada com loja_id alheio.
create policy "acesso da loja" on public.contatos
  for all to authenticated
  using (loja_id in (select public.lojas_do_usuario()))
  with check (loja_id in (select public.lojas_do_usuario()));

create policy "acesso da loja" on public.mensagens
  for all to authenticated
  using (loja_id in (select public.lojas_do_usuario()))
  with check (loja_id in (select public.lojas_do_usuario()));

create policy "acesso da loja" on public.registros
  for all to authenticated
  using (loja_id in (select public.lojas_do_usuario()))
  with check (loja_id in (select public.lojas_do_usuario()));

create policy "acesso da loja" on public.agentes
  for all to authenticated
  using (loja_id in (select public.lojas_do_usuario()))
  with check (loja_id in (select public.lojas_do_usuario()));

create policy "acesso da loja" on public.conexoes
  for all to authenticated
  using (loja_id in (select public.lojas_do_usuario()))
  with check (loja_id in (select public.lojas_do_usuario()));

-- Leads: o formulário público insere, ninguém lê pelo cliente.
-- A leitura será feita no servidor, por rota autenticada, quando existir.
create policy "formulário público insere lead" on public.leads
  for insert to anon, authenticated with check (true);

-- ---------------------------------------------------------------------------
-- Criação de loja no cadastro
-- ---------------------------------------------------------------------------

-- Precisa ser SECURITY DEFINER: no momento do cadastro o usuário ainda não é
-- membro de loja nenhuma, então as policies acima o bloqueariam. A função faz
-- loja + associação + registros padrão numa transação só.
create or replace function public.criar_loja(p_nome text, p_email text, p_timezone text default 'America/Sao_Paulo')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_loja uuid;
begin
  if v_user is null then
    raise exception 'É necessário estar autenticado.';
  end if;

  if exists (select 1 from public.membros where user_id = v_user) then
    raise exception 'Este usuário já pertence a uma loja.';
  end if;

  insert into public.lojas (nome, email, timezone)
  values (p_nome, p_email, coalesce(nullif(trim(p_timezone), ''), 'America/Sao_Paulo'))
  returning id into v_loja;

  insert into public.membros (loja_id, user_id, papel) values (v_loja, v_user, 'dono');
  insert into public.agentes (loja_id, loja_nome) values (v_loja, p_nome);
  insert into public.conexoes (loja_id) values (v_loja);

  return v_loja;
end;
$$;

revoke all on function public.criar_loja(text, text, text) from public;
grant execute on function public.criar_loja(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- atualizado_em automático
-- ---------------------------------------------------------------------------

create or replace function public.toca_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger contatos_atualizado_em before update on public.contatos
  for each row execute function public.toca_atualizado_em();
create trigger registros_atualizado_em before update on public.registros
  for each row execute function public.toca_atualizado_em();
create trigger agentes_atualizado_em before update on public.agentes
  for each row execute function public.toca_atualizado_em();
create trigger conexoes_atualizado_em before update on public.conexoes
  for each row execute function public.toca_atualizado_em();
