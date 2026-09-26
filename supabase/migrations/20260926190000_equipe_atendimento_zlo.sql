-- Cadastro de nomes comerciais da ZLO; não concede login nem permissões.
create table public.atendimento_zlo_equipe (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 80),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create unique index atendimento_zlo_equipe_nome on public.atendimento_zlo_equipe(lower(trim(nome)));
alter table public.atendimento_zlo_equipe enable row level security;
revoke all on public.atendimento_zlo_equipe from anon, authenticated;
grant all on public.atendimento_zlo_equipe to service_role;
-- O acesso passa pelas Server Actions, que exigem papel admin.
