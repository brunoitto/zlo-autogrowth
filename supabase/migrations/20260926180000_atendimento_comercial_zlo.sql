-- Caixa comercial da ZLO, separada de contatos/mensagens dos lojistas.
-- Uma conversa só nasce depois de uma mensagem recebida no WhatsApp da ZLO.
create table public.atendimento_zlo_conversas (
  lead_id uuid primary key references public.leads(id) on delete cascade,
  telefone text not null unique check (telefone ~ '^[0-9]{10,15}$'),
  criada_em timestamptz not null default now()
);
create table public.atendimento_zlo_mensagens (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.atendimento_zlo_conversas(lead_id) on delete cascade,
  autor text not null check (autor in ('cliente', 'loja')),
  conteudo text not null default '' check (length(conteudo) <= 8000),
  tipo text not null default 'texto',
  status text not null default 'processada' check (status in ('enviando', 'processada', 'falhou')),
  external_message_id text unique,
  criada_em timestamptz not null default now()
);
create index atendimento_zlo_historico on public.atendimento_zlo_mensagens(lead_id, criada_em desc);
alter table public.atendimento_zlo_conversas enable row level security;
alter table public.atendimento_zlo_mensagens enable row level security;
revoke all on public.atendimento_zlo_conversas, public.atendimento_zlo_mensagens from anon, authenticated;
grant all on public.atendimento_zlo_conversas, public.atendimento_zlo_mensagens to service_role;

-- Apenas o webhook autenticado chama esta função. A trava por telefone evita
-- criar dois leads quando as primeiras mensagens chegam simultaneamente.
create function public.registrar_mensagem_comercial_zlo(
  p_telefone text, p_external_id text, p_conteudo text,
  p_push_name text, p_from_me boolean, p_tipo text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_lead uuid;
  v_pendente uuid;
  v_nome text;
begin
  if p_telefone !~ '^[0-9]{10,15}$' or coalesce(p_external_id, '') = '' then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('zlo-comercial:' || p_telefone, 0));
  if exists(select 1 from public.atendimento_zlo_mensagens where external_message_id = p_external_id) then return; end if;
  select lead_id into v_lead from public.atendimento_zlo_conversas where telefone = p_telefone;
  if v_lead is null then
    -- Uma prospecção enviada pelo celular não cria uma conversa recebida.
    if p_from_me then return; end if;
    select id into v_lead from public.leads
      where (case when length(telefone) in (10, 11) then '55' || telefone else telefone end) = p_telefone
      order by criado_em desc limit 1;
    if v_lead is null then
      v_nome := left(trim(coalesce(p_push_name, '')), 120);
      if length(v_nome) < 2 then v_nome := p_telefone; end if;
      insert into public.leads(nome, empresa, telefone, estoque, origem)
        values(v_nome, 'Não informada', p_telefone, '', 'manual') returning id into v_lead;
    end if;
    insert into public.atendimento_zlo_conversas(lead_id, telefone) values(v_lead, p_telefone);
  end if;
  -- Reconhece o eco de uma resposta do painel mesmo se chegar antes do HTTP.
  if p_from_me then
    select id into v_pendente from public.atendimento_zlo_mensagens
      where lead_id = v_lead and autor = 'loja' and external_message_id is null
        and conteudo = left(p_conteudo, 8000) and tipo = p_tipo
        and status in ('enviando', 'processada') and criada_em > now() - interval '2 minutes'
      order by criada_em limit 1 for update;
    if v_pendente is not null then
      update public.atendimento_zlo_mensagens set external_message_id = p_external_id, status = 'processada' where id = v_pendente;
      return;
    end if;
  end if;
  insert into public.atendimento_zlo_mensagens(lead_id, autor, conteudo, tipo, external_message_id)
    values(v_lead, case when p_from_me then 'loja' else 'cliente' end, left(p_conteudo, 8000), p_tipo, p_external_id);
end;
$$;
revoke all on function public.registrar_mensagem_comercial_zlo(text,text,text,text,boolean,text) from public, anon, authenticated;
grant execute on function public.registrar_mensagem_comercial_zlo(text,text,text,text,boolean,text) to service_role;
