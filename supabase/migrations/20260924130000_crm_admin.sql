-- CRM de vendas da ZLO no painel administrativo.
--
-- Os prospects são a própria tabela `leads`: o formulário "Agendar
-- demonstração" continua gravando nela, e o CRM acrescenta etapa, vendedor,
-- follow-up, valor e histórico. Leads cadastrados à mão pelo time entram na
-- mesma tabela com origem 'manual'.
--
-- Mesmo modelo do resto do painel: nenhuma policy de leitura ou escrita para
-- admin. Tudo passa por funções admin_crm_* que checam o papel. Subadmin opera
-- o CRM inteiro; só o admin completo exclui lead.

-- ---------------------------------------------------------------------------
-- 1. Colunas do CRM em `leads`
-- ---------------------------------------------------------------------------

alter table public.leads
  add column etapa text not null default 'novo'
    check (etapa in ('novo', 'contato', 'demo_agendada', 'demo_feita', 'proposta', 'ganho', 'perdido')),
  add column vendedor text not null default '' check (length(vendedor) <= 80),
  add column proximo_contato date,
  add column valor numeric(12, 2) check (valor is null or valor >= 0),
  add column motivo_perda text not null default '' check (length(motivo_perda) <= 500),
  add column origem text not null default 'formulario' check (origem in ('formulario', 'manual')),
  add column atualizado_em timestamptz not null default now();

-- Lead cadastrado à mão pode não saber o tamanho do estoque. O formulário
-- público continua obrigado a escolher uma faixa: a policy de insert abaixo
-- não aceita vazio.
alter table public.leads drop constraint leads_estoque_valido;
alter table public.leads
  add constraint leads_estoque_valido check (estoque in (
    '', 'Até 20 veículos', '21 a 50 veículos', '51 a 100 veículos', 'Mais de 100 veículos'
  )) not valid;

create index leads_etapa_idx on public.leads (etapa, criado_em desc);

-- O visitante anônimo só pode preencher o que o formulário tem. Sem isto,
-- quem chamasse a API direto poderia criar um lead já em 'ganho', com valor
-- e vendedor. Vale também para `authenticated`: um lojista logado que abre a
-- landing grava o lead com o próprio token.
revoke all on table public.leads from anon, authenticated;
grant insert (nome, empresa, email, telefone, estoque) on table public.leads to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Histórico de notas
-- ---------------------------------------------------------------------------

-- Mudanças de etapa também viram nota (tipo 'etapa'), escritas pelas funções
-- abaixo — o histórico conta a jornada inteira do lead.
create table public.leads_notas (
  id        uuid primary key default gen_random_uuid(),
  lead_id   uuid not null references public.leads (id) on delete cascade,
  tipo      text not null default 'nota' check (tipo in ('nota', 'etapa')),
  autor     text not null default '',
  texto     text not null check (length(trim(texto)) between 1 and 4000),
  criado_em timestamptz not null default now()
);

create index leads_notas_lead_idx on public.leads_notas (lead_id, criado_em desc);

alter table public.leads_notas enable row level security;
revoke all on table public.leads_notas from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Funções do CRM
-- ---------------------------------------------------------------------------

-- E-mail de quem está operando, para assinar as notas.
create or replace function public.admin_email_atual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select email::text from auth.users where id = (select auth.uid())), '');
$$;

revoke all on function public.admin_email_atual() from public, anon, authenticated;

create or replace function public.rotulo_etapa_crm(p_etapa text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_etapa
    when 'novo' then 'Novo lead'
    when 'contato' then 'Contato feito'
    when 'demo_agendada' then 'Demonstração agendada'
    when 'demo_feita' then 'Demonstração feita'
    when 'proposta' then 'Proposta'
    when 'ganho' then 'Fechado (ganho)'
    when 'perdido' then 'Perdido'
    else p_etapa
  end;
$$;

revoke all on function public.rotulo_etapa_crm(text) from public, anon, authenticated;

create or replace function public.admin_crm_leads()
returns table (
  id uuid,
  nome text,
  empresa text,
  email text,
  telefone text,
  estoque text,
  etapa text,
  vendedor text,
  proximo_contato date,
  valor numeric,
  motivo_perda text,
  origem text,
  criado_em timestamptz,
  atualizado_em timestamptz,
  notas bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  return query
  select
    l.id, l.nome, l.empresa, coalesce(l.email, ''), l.telefone, l.estoque, l.etapa, l.vendedor,
    l.proximo_contato, l.valor, l.motivo_perda, l.origem, l.criado_em, l.atualizado_em,
    (select count(*) from public.leads_notas n where n.lead_id = l.id and n.tipo = 'nota')
  from public.leads l
  order by l.criado_em desc;
end;
$$;

create or replace function public.admin_crm_notas(p_lead uuid)
returns table (id uuid, tipo text, autor text, texto text, criado_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  return query
  select n.id, n.tipo, n.autor, n.texto, n.criado_em
  from public.leads_notas n
  where n.lead_id = p_lead
  order by n.criado_em desc;
end;
$$;

-- Cria (p_id nulo) ou atualiza um lead. Devolve o id.
create or replace function public.admin_crm_salvar_lead(
  p_id uuid,
  p_nome text,
  p_empresa text,
  p_email text,
  p_telefone text,
  p_estoque text,
  p_etapa text,
  p_vendedor text,
  p_proximo_contato date,
  p_valor numeric,
  p_motivo_perda text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_etapa_antes text;
begin
  perform public.exigir_admin();

  if p_id is null then
    insert into public.leads (nome, empresa, email, telefone, estoque, etapa, vendedor, proximo_contato, valor, motivo_perda, origem)
    values (trim(p_nome), trim(p_empresa), nullif(lower(trim(p_email)), ''), p_telefone, p_estoque, p_etapa,
            trim(p_vendedor), p_proximo_contato, p_valor, trim(p_motivo_perda), 'manual')
    returning id into v_id;

    insert into public.leads_notas (lead_id, tipo, autor, texto)
    values (v_id, 'etapa', public.admin_email_atual(), 'Lead cadastrado em ' || public.rotulo_etapa_crm(p_etapa) || '.');
    return v_id;
  end if;

  select etapa into v_etapa_antes from public.leads where id = p_id for update;
  if not found then
    raise exception 'Lead não encontrado.' using errcode = 'P0002';
  end if;

  update public.leads
  set nome = trim(p_nome),
      empresa = trim(p_empresa),
      email = nullif(lower(trim(p_email)), ''),
      telefone = p_telefone,
      estoque = p_estoque,
      etapa = p_etapa,
      vendedor = trim(p_vendedor),
      proximo_contato = p_proximo_contato,
      valor = p_valor,
      -- Motivo só faz sentido em lead perdido; reabrir o lead limpa.
      motivo_perda = case when p_etapa = 'perdido' then trim(p_motivo_perda) else '' end,
      atualizado_em = now()
  where id = p_id;

  if v_etapa_antes is distinct from p_etapa then
    insert into public.leads_notas (lead_id, tipo, autor, texto)
    values (p_id, 'etapa', public.admin_email_atual(),
            public.rotulo_etapa_crm(v_etapa_antes) || ' → ' || public.rotulo_etapa_crm(p_etapa)
            || case when p_etapa = 'perdido' and trim(p_motivo_perda) <> '' then '. Motivo: ' || trim(p_motivo_perda) else '' end);
  end if;

  return p_id;
end;
$$;

-- Troca só a etapa, para o arrastar do kanban.
create or replace function public.admin_crm_mover(p_id uuid, p_etapa text, p_motivo_perda text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_etapa_antes text;
begin
  perform public.exigir_admin();

  select etapa into v_etapa_antes from public.leads where id = p_id for update;
  if not found then
    raise exception 'Lead não encontrado.' using errcode = 'P0002';
  end if;
  if v_etapa_antes = p_etapa then
    return;
  end if;

  update public.leads
  set etapa = p_etapa,
      motivo_perda = case when p_etapa = 'perdido' then left(trim(coalesce(p_motivo_perda, '')), 500) else '' end,
      atualizado_em = now()
  where id = p_id;

  insert into public.leads_notas (lead_id, tipo, autor, texto)
  values (p_id, 'etapa', public.admin_email_atual(),
          public.rotulo_etapa_crm(v_etapa_antes) || ' → ' || public.rotulo_etapa_crm(p_etapa)
          || case when p_etapa = 'perdido' and trim(coalesce(p_motivo_perda, '')) <> '' then '. Motivo: ' || trim(p_motivo_perda) else '' end);
end;
$$;

create or replace function public.admin_crm_anotar(p_lead uuid, p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  insert into public.leads_notas (lead_id, tipo, autor, texto)
  values (p_lead, 'nota', public.admin_email_atual(), trim(p_texto));

  update public.leads set atualizado_em = now() where id = p_lead;
end;
$$;

create or replace function public.admin_crm_excluir(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin_completo();
  delete from public.leads where id = p_id;
end;
$$;

revoke all on function public.admin_crm_leads() from public, anon;
revoke all on function public.admin_crm_notas(uuid) from public, anon;
revoke all on function public.admin_crm_salvar_lead(uuid, text, text, text, text, text, text, text, date, numeric, text) from public, anon;
revoke all on function public.admin_crm_mover(uuid, text, text) from public, anon;
revoke all on function public.admin_crm_anotar(uuid, text) from public, anon;
revoke all on function public.admin_crm_excluir(uuid) from public, anon;

grant execute on function public.admin_crm_leads() to authenticated;
grant execute on function public.admin_crm_notas(uuid) to authenticated;
grant execute on function public.admin_crm_salvar_lead(uuid, text, text, text, text, text, text, text, date, numeric, text) to authenticated;
grant execute on function public.admin_crm_mover(uuid, text, text) to authenticated;
grant execute on function public.admin_crm_anotar(uuid, text) to authenticated;
grant execute on function public.admin_crm_excluir(uuid) to authenticated;
