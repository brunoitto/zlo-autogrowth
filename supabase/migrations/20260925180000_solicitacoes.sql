-- Solicitações do lojista para a ZLO: ajustes no agente de IA, site, tráfego,
-- criativos etc. Substitui o pedido solto no WhatsApp por uma fila com prazo
-- (48h) e status, respondida pelo painel /admin/solicitacoes.
--
-- Lojista: lê as da própria loja e abre novas — só os campos do formulário;
-- status, resposta e prazo não passam pelo insert. Admin e subadmin operam
-- pelas funções admin_* abaixo, como no resto do painel.

create table public.solicitacoes (
  id             uuid primary key default gen_random_uuid(),
  loja_id        uuid not null references public.lojas (id) on delete cascade,
  autor_id       uuid default auth.uid() references auth.users (id) on delete set null,
  categoria      text not null check (categoria in ('agente_ia', 'site', 'trafego', 'social', 'criativos', 'sistema', 'outro')),
  titulo         text not null check (length(trim(titulo)) between 3 and 120),
  descricao      text not null check (length(trim(descricao)) between 1 and 4000),
  prioridade     text not null default 'normal' check (prioridade in ('normal', 'urgente')),
  status         text not null default 'aberta' check (status in ('aberta', 'em_andamento', 'concluida', 'cancelada')),
  resposta       text not null default '' check (length(resposta) <= 4000),
  prazo          timestamptz not null default now() + interval '48 hours',
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  concluida_em   timestamptz
);

create index solicitacoes_loja_idx on public.solicitacoes (loja_id, criado_em desc);
create index solicitacoes_status_idx on public.solicitacoes (status, prazo);

alter table public.solicitacoes enable row level security;

create policy "membros leem as solicitações da loja" on public.solicitacoes
  for select to authenticated using (loja_id in (select public.lojas_do_usuario()));

create policy "membros abrem solicitações da loja" on public.solicitacoes
  for insert to authenticated with check (loja_id in (select public.lojas_do_usuario()) and autor_id = (select auth.uid()));

revoke all on table public.solicitacoes from anon, authenticated;
grant select on table public.solicitacoes to authenticated;
grant insert (loja_id, categoria, titulo, descricao, prioridade) on table public.solicitacoes to authenticated;

-- Fila do admin: abertas e em andamento primeiro, pelo prazo mais próximo.
create or replace function public.admin_solicitacoes()
returns table (
  id uuid, loja_id uuid, loja_nome text, autor_email text, categoria text, titulo text, descricao text,
  prioridade text, status text, resposta text, prazo timestamptz, criado_em timestamptz, concluida_em timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  return query
  select s.id, s.loja_id, l.nome, coalesce(u.email::text, ''), s.categoria, s.titulo, s.descricao,
         s.prioridade, s.status, s.resposta, s.prazo, s.criado_em, s.concluida_em
  from public.solicitacoes s
  join public.lojas l on l.id = s.loja_id
  left join auth.users u on u.id = s.autor_id
  order by (s.status in ('aberta', 'em_andamento')) desc, (s.prioridade = 'urgente') desc, s.prazo, s.criado_em desc;
end;
$$;

create or replace function public.admin_atualizar_solicitacao(p_id uuid, p_status text, p_resposta text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  update public.solicitacoes
  set status = p_status,
      resposta = trim(p_resposta),
      atualizado_em = now(),
      concluida_em = case when p_status = 'concluida' then coalesce(concluida_em, now()) else null end
  where id = p_id;

  if not found then
    raise exception 'Solicitação não encontrada.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_solicitacoes() from public, anon;
revoke all on function public.admin_atualizar_solicitacao(uuid, text, text) from public, anon;
grant execute on function public.admin_solicitacoes() to authenticated;
grant execute on function public.admin_atualizar_solicitacao(uuid, text, text) to authenticated;
