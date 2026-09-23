-- Painel administrativo da ZLO.
--
-- Os administradores enxergam todas as lojas. Isso NÃO é feito com policies de
-- RLS do tipo "admin lê tudo": o workspace consulta `agentes`, `conexoes` e
-- `contatos` sem filtro, confiando no RLS para devolver só a loja da sessão.
-- Um admin que também fosse dono de loja passaria a ver no próprio painel os
-- contatos de todas as outras. Por isso o acesso administrativo passa só por
-- funções SECURITY DEFINER com prefixo `admin_`, e cada uma checa eh_admin().
--
-- Também entram aqui:
--   * status comercial da loja (ativa / suspensa), definido pela ZLO;
--   * liberação do agente de IA por loja: o lojista só ativa o agente depois
--     que a ZLO libera, e o modelo e o limite de gasto são decisão da ZLO;
--   * registro de consumo de IA (tokens e custo) do Assistente ZLO e do agente
--     de atendimento, com tabela de preços por modelo.
--
-- O agente de atendimento já roda pelo webhook da Evolution, na VPS, com
-- `service_role` (ver 20260922213000_atendimento_ia e 20260923184000_openrouter).
-- Esta migration usa as colunas `provider` e `model` que aquelas criaram e
-- não desliga nenhum agente que esteja atendendo.

-- ---------------------------------------------------------------------------
-- 1. Administradores
-- ---------------------------------------------------------------------------

-- Sem policy nenhuma de propósito: nem admin lê esta tabela pela API. Incluir
-- ou remover administrador é feito por SQL no painel do Supabase:
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'pessoa@grupozlo.com';
create table public.admins (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on table public.admins from anon, authenticated;

create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke all on function public.eh_admin() from public;
grant execute on function public.eh_admin() to authenticated;

-- Chamada no início de cada função admin_*. Mensagem neutra: quem não é admin
-- não precisa saber que o painel existe.
create or replace function public.exigir_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.eh_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.exigir_admin() from public;

-- ---------------------------------------------------------------------------
-- 2. Status da loja
-- ---------------------------------------------------------------------------

alter table public.lojas
  add column ativa boolean not null default true,
  add column observacoes_admin text not null default '';

-- A policy de update de `lojas` libera a linha inteira para dono e gestor.
-- Sem restringir as colunas, o lojista poderia se reativar depois de suspenso
-- ou ler/escrever a observação interna da ZLO.
revoke update on table public.lojas from authenticated;
grant update (nome, email, timezone) on table public.lojas to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Modelos de IA e preços
-- ---------------------------------------------------------------------------

-- Preço em USD por milhão de tokens. O custo de cada chamada é calculado e
-- gravado no momento do registro: mudar o preço aqui não reescreve o histórico.
-- O id é o nome do modelo exatamente como o OpenRouter espera
-- (`fabricante/modelo`, às vezes com sufixo `:variante`).
create table public.modelos_ia (
  id              text primary key check (id ~ '^[a-z0-9][a-z0-9._/:-]{1,99}$'),
  nome            text not null,
  preco_entrada   numeric(10,4) not null check (preco_entrada >= 0),
  preco_saida     numeric(10,4) not null check (preco_saida >= 0),
  ativo           boolean not null default true,
  atualizado_em   timestamptz not null default now()
);

alter table public.modelos_ia enable row level security;
revoke all on table public.modelos_ia from anon, authenticated;

-- Modelo padrão do atendimento hoje. Conferir o preço vigente na página do
-- modelo no OpenRouter; ele é editável em /admin/modelos.
insert into public.modelos_ia (id, nome, preco_entrada, preco_saida) values
  ('openai/gpt-4o-mini', 'GPT-4o mini', 0.15, 0.60);

-- Qualquer outro modelo que já esteja configurado em alguma loja entra com
-- preço zero, para a chave estrangeira abaixo não falhar. O admin corrige o
-- preço no painel.
insert into public.modelos_ia (id, nome, preco_entrada, preco_saida)
select distinct model, model, 0, 0 from public.agentes
on conflict (id) do nothing;

create trigger modelos_ia_atualizado_em before update on public.modelos_ia
  for each row execute function public.toca_atualizado_em();

-- ---------------------------------------------------------------------------
-- 4. Liberação e configuração do agente pela ZLO
-- ---------------------------------------------------------------------------

alter table public.agentes
  add column liberado boolean not null default false,
  add column limite_mensal_usd numeric(10,2) check (limite_mensal_usd is null or limite_mensal_usd >= 0),
  add constraint agentes_model_fkey foreign key (model) references public.modelos_ia (id);

alter table public.lojas
  add column modelo_assistente text not null default 'openai/gpt-4o-mini' references public.modelos_ia (id);

-- Leitura por coluna: a observação interna da ZLO não chega ao lojista.
revoke select on table public.lojas from authenticated;
grant select (id, nome, email, timezone, criada_em, ativa, modelo_assistente) on table public.lojas to authenticated;

-- Agente que já está atendendo continua atendendo: fica liberado de saída.
-- Os demais passam a depender da liberação da ZLO.
update public.agentes set liberado = true where ativo;

alter table public.agentes
  add constraint agentes_ativo_exige_liberacao check (not ativo or liberado);

-- O lojista continua editando o perfil do agente e ligando/desligando, mas
-- liberação, provedor, modelo, temperatura e limite são da ZLO.
revoke update on table public.agentes from authenticated;
grant update (nome, loja_nome, tom, instrucoes, saudacao, transferencia, horarios, ativo, atualizado_em)
  on table public.agentes to authenticated;

-- Loja suspensa não tem agente atendendo, venha a ativação do lojista ou do
-- admin. O check acima não enxerga outra tabela, então fica num trigger.
create or replace function public.agente_exige_loja_ativa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ativo and not (select ativa from public.lojas where id = new.loja_id) then
    raise exception 'Loja suspensa não pode ativar o agente.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger agentes_exige_loja_ativa before insert or update of ativo on public.agentes
  for each row execute function public.agente_exige_loja_ativa();

-- ---------------------------------------------------------------------------
-- 5. Consumo de IA
-- ---------------------------------------------------------------------------

create table public.uso_ia (
  id              uuid primary key default gen_random_uuid(),
  loja_id         uuid not null references public.lojas (id) on delete cascade,
  origem          text not null check (origem in ('assistente', 'agente')),
  modelo          text not null references public.modelos_ia (id),
  tokens_entrada  integer not null check (tokens_entrada >= 0),
  tokens_saida    integer not null check (tokens_saida >= 0),
  custo_usd       numeric(12,6) not null check (custo_usd >= 0),
  criado_em       timestamptz not null default now()
);

create index uso_ia_loja_data on public.uso_ia (loja_id, criado_em);
create index uso_ia_data on public.uso_ia (criado_em);

alter table public.uso_ia enable row level security;

-- A loja vê o próprio consumo (tela "Plano e uso"). Ninguém grava direto:
-- a escrita passa por registrar_uso_ia, que calcula o custo no banco.
create policy "membros leem o consumo da loja" on public.uso_ia
  for select to authenticated using (loja_id in (select public.lojas_do_usuario()));

revoke all on table public.uso_ia from anon, authenticated;
grant select on table public.uso_ia to authenticated;

-- Chamada pelo servidor depois de cada resposta do modelo, com o `usage`
-- devolvido pela API. A loja vem da sessão, nunca do parâmetro, e o preço vem
-- da tabela — o cliente não tem como gravar um custo inventado nem lançar
-- consumo em outra loja. O pior que um lojista consegue chamando a RPC direto
-- é inflar o próprio consumo.
-- Núcleo comum aos dois caminhos de registro. Não é exposta pela API.
-- p_criar_modelo: um modelo fora da tabela entra com preço zero em vez de
-- perder o registro — os tokens ficam contados e o admin vê o modelo sem
-- preço no painel. Só o caminho do servidor usa isso; o do navegador não
-- pode criar linhas na tabela de preços.
create or replace function public.lancar_uso_ia(
  p_loja uuid, p_origem text, p_modelo text, p_tokens_entrada integer, p_tokens_saida integer, p_criar_modelo boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entrada numeric;
  v_saida numeric;
begin
  select preco_entrada, preco_saida into v_entrada, v_saida
  from public.modelos_ia where id = p_modelo;

  if v_entrada is null then
    if not p_criar_modelo then
      raise exception 'Modelo desconhecido.';
    end if;
    insert into public.modelos_ia (id, nome, preco_entrada, preco_saida, ativo)
    values (p_modelo, p_modelo, 0, 0, false)
    on conflict (id) do nothing;
    v_entrada := 0;
    v_saida := 0;
  end if;

  insert into public.uso_ia (loja_id, origem, modelo, tokens_entrada, tokens_saida, custo_usd)
  values (
    p_loja, p_origem, p_modelo, p_tokens_entrada, p_tokens_saida,
    (p_tokens_entrada * v_entrada + p_tokens_saida * v_saida) / 1000000
  );
end;
$$;

revoke all on function public.lancar_uso_ia(uuid, text, text, integer, integer, boolean) from public, anon, authenticated;

-- Caminho do navegador/Server Action (Assistente ZLO), com sessão de usuário.
create or replace function public.registrar_uso_ia(
  p_origem text, p_modelo text, p_tokens_entrada integer, p_tokens_saida integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loja uuid;
begin
  select loja_id into v_loja from public.membros where user_id = (select auth.uid());
  if v_loja is null then
    raise exception 'Usuário sem loja.';
  end if;
  perform public.lancar_uso_ia(v_loja, p_origem, p_modelo, p_tokens_entrada, p_tokens_saida, false);
end;
$$;

revoke all on function public.registrar_uso_ia(text, text, integer, integer) from public, anon;
grant execute on function public.registrar_uso_ia(text, text, integer, integer) to authenticated;

-- Caminho do webhook do atendimento, que roda na VPS com `service_role` e não
-- tem usuário logado. Recebe a loja por parâmetro — por isso NÃO pode ter
-- grant para anon/authenticated: com a chave pública qualquer um lançaria
-- consumo em qualquer loja.
create or replace function public.registrar_uso_ia_servidor(
  p_loja uuid, p_origem text, p_modelo text, p_tokens_entrada integer, p_tokens_saida integer
)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.lancar_uso_ia(p_loja, p_origem, p_modelo, p_tokens_entrada, p_tokens_saida, true);
$$;

revoke all on function public.registrar_uso_ia_servidor(uuid, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.registrar_uso_ia_servidor(uuid, text, text, integer, integer) to service_role;

-- O webhook pergunta isto antes de chamar o modelo: agente ativo, liberado,
-- loja ativa e gasto do mês abaixo do limite. Devolve também o modelo e a
-- temperatura configurados, para a VPS não precisar de outra consulta.
create or replace function public.agente_pode_responder(p_loja uuid)
returns table (pode boolean, motivo text, modelo text, temperatura numeric, gasto_mes numeric, limite numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_inicio timestamptz := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  return query
  select
    (a.ativo and a.liberado and l.ativa and (a.limite_mensal_usd is null or g.total < a.limite_mensal_usd)),
    case
      when not l.ativa then 'loja_suspensa'
      when not a.liberado then 'nao_liberado'
      when not a.ativo then 'agente_desligado'
      when a.limite_mensal_usd is not null and g.total >= a.limite_mensal_usd then 'limite_atingido'
      else 'ok'
    end,
    a.model, a.temperature, g.total, a.limite_mensal_usd
  from public.agentes a
  join public.lojas l on l.id = a.loja_id
  cross join lateral (
    select coalesce(sum(custo_usd), 0) as total from public.uso_ia
    where loja_id = a.loja_id and origem = 'agente' and criado_em >= v_inicio
  ) g
  where a.loja_id = p_loja;
end;
$$;

revoke all on function public.agente_pode_responder(uuid) from public, anon, authenticated;
grant execute on function public.agente_pode_responder(uuid) to service_role;

-- 20260922213000 revogou `registrar_mensagem_whatsapp` só de PUBLIC. No
-- Supabase, os privilégios padrão do schema public dão EXECUTE direto a anon
-- e authenticated em toda função nova — o revoke de PUBLIC não os remove.
-- Sem isto, a função que grava mensagem em qualquer loja ficaria chamável
-- com a chave pública, exatamente o que aquela migration quis impedir.
revoke execute on function public.registrar_mensagem_whatsapp(text, text, text, text, text, boolean) from anon, authenticated;
grant execute on function public.registrar_mensagem_whatsapp(text, text, text, text, text, boolean) to service_role;

-- ---------------------------------------------------------------------------
-- 6. Funções do painel administrativo
-- ---------------------------------------------------------------------------

-- Uma linha por loja com tudo que a listagem precisa. O consumo considera o
-- período a partir de p_desde.
create or replace function public.admin_lojas(p_desde timestamptz)
returns table (
  id uuid,
  nome text,
  email text,
  timezone text,
  criada_em timestamptz,
  ativa boolean,
  dono_email text,
  ultimo_acesso timestamptz,
  membros bigint,
  contatos bigint,
  whatsapp_status text,
  whatsapp_numero text,
  agente_liberado boolean,
  agente_ativo boolean,
  agente_modelo text,
  limite_mensal_usd numeric,
  tokens_assistente bigint,
  custo_assistente numeric,
  tokens_agente bigint,
  custo_agente numeric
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
    l.id, l.nome, l.email, l.timezone, l.criada_em, l.ativa,
    dono.email::text,
    acesso.ultimo,
    coalesce(m.total, 0),
    coalesce(c.total, 0),
    coalesce(cx.status, 'desconectado'),
    coalesce(cx.numero, ''),
    coalesce(a.liberado, false),
    coalesce(a.ativo, false),
    coalesce(a.model, ''),
    a.limite_mensal_usd,
    coalesce(u.tokens_assistente, 0),
    coalesce(u.custo_assistente, 0),
    coalesce(u.tokens_agente, 0),
    coalesce(u.custo_agente, 0)
  from public.lojas l
  left join public.agentes a on a.loja_id = l.id
  left join public.conexoes cx on cx.loja_id = l.id
  left join lateral (
    select count(*) as total from public.membros where loja_id = l.id
  ) m on true
  left join lateral (
    select count(*) as total from public.contatos where loja_id = l.id
  ) c on true
  left join lateral (
    select au.email from public.membros mb join auth.users au on au.id = mb.user_id
    where mb.loja_id = l.id order by (mb.papel = 'dono') desc, mb.criado_em limit 1
  ) dono on true
  left join lateral (
    select max(au.last_sign_in_at) as ultimo from public.membros mb join auth.users au on au.id = mb.user_id
    where mb.loja_id = l.id
  ) acesso on true
  left join lateral (
    select
      sum(tokens_entrada + tokens_saida) filter (where origem = 'assistente') as tokens_assistente,
      sum(custo_usd) filter (where origem = 'assistente') as custo_assistente,
      sum(tokens_entrada + tokens_saida) filter (where origem = 'agente') as tokens_agente,
      sum(custo_usd) filter (where origem = 'agente') as custo_agente
    from public.uso_ia where loja_id = l.id and criado_em >= p_desde
  ) u on true
  order by l.criada_em desc;
end;
$$;

-- Série diária do consumo, para o gráfico. p_loja nulo = todas as lojas.
create or replace function public.admin_uso_diario(p_desde timestamptz, p_loja uuid default null)
returns table (dia date, origem text, tokens bigint, custo numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  return query
  select (u.criado_em at time zone 'America/Sao_Paulo')::date, u.origem,
         sum(u.tokens_entrada + u.tokens_saida)::bigint, sum(u.custo_usd)
  from public.uso_ia u
  where u.criado_em >= p_desde and (p_loja is null or u.loja_id = p_loja)
  group by 1, 2
  order by 1, 2;
end;
$$;

-- Detalhe de uma loja: dados cadastrais, equipe e configuração do agente.
create or replace function public.admin_loja(p_loja uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform public.exigir_admin();

  select jsonb_build_object(
    'loja', to_jsonb(l),
    'agente', to_jsonb(a),
    'conexao', jsonb_build_object('status', cx.status, 'numero', cx.numero, 'instancia', cx.instancia, 'conectado_em', cx.conectado_em),
    'membros', coalesce((
      select jsonb_agg(jsonb_build_object(
        'email', au.email, 'papel', mb.papel, 'criado_em', mb.criado_em, 'ultimo_acesso', au.last_sign_in_at
      ) order by mb.criado_em)
      from public.membros mb join auth.users au on au.id = mb.user_id
      where mb.loja_id = l.id
    ), '[]'::jsonb),
    'totais', jsonb_build_object(
      'contatos', (select count(*) from public.contatos where loja_id = l.id),
      'vendas', (select count(*) from public.contatos where loja_id = l.id and etapa = 'Venda concluída'),
      'mensagens', (select count(*) from public.mensagens where loja_id = l.id),
      'memorias', (select count(*) from public.registros where loja_id = l.id and colecao = 'memoria')
    )
  ) into v
  from public.lojas l
  left join public.agentes a on a.loja_id = l.id
  left join public.conexoes cx on cx.loja_id = l.id
  where l.id = p_loja;

  return v;
end;
$$;

create or replace function public.admin_definir_loja(p_loja uuid, p_ativa boolean, p_observacoes text, p_modelo_assistente text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  update public.lojas
  set ativa = p_ativa,
      observacoes_admin = left(coalesce(p_observacoes, ''), 4000),
      modelo_assistente = p_modelo_assistente
  where id = p_loja;

  -- Loja suspensa não tem atendimento automático rodando.
  if not p_ativa then
    update public.agentes set ativo = false where loja_id = p_loja;
  end if;
end;
$$;

-- Configuração completa do agente pela ZLO: perfil (o mesmo que o lojista
-- edita), liberação, modelo e limite de gasto.
create or replace function public.admin_salvar_agente(
  p_loja uuid,
  p_nome text, p_loja_nome text, p_tom text, p_instrucoes text,
  p_saudacao text, p_transferencia text, p_horarios text,
  p_liberado boolean, p_ativo boolean, p_modelo text, p_temperatura numeric, p_limite_mensal_usd numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  update public.agentes set
    nome = p_nome,
    loja_nome = p_loja_nome,
    tom = p_tom,
    instrucoes = p_instrucoes,
    saudacao = p_saudacao,
    transferencia = p_transferencia,
    horarios = p_horarios,
    liberado = p_liberado,
    -- Revogar a liberação desliga o agente junto; o check da tabela recusaria
    -- a combinação de qualquer forma.
    ativo = p_ativo and p_liberado,
    model = p_modelo,
    temperature = p_temperatura,
    limite_mensal_usd = p_limite_mensal_usd
  where loja_id = p_loja;
end;
$$;

create or replace function public.admin_modelos()
returns setof public.modelos_ia
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  return query select * from public.modelos_ia order by preco_entrada, id;
end;
$$;

create or replace function public.admin_salvar_modelo(
  p_id text, p_nome text, p_preco_entrada numeric, p_preco_saida numeric, p_ativo boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  insert into public.modelos_ia (id, nome, preco_entrada, preco_saida, ativo)
  values (p_id, p_nome, p_preco_entrada, p_preco_saida, p_ativo)
  on conflict (id) do update set
    nome = excluded.nome,
    preco_entrada = excluded.preco_entrada,
    preco_saida = excluded.preco_saida,
    ativo = excluded.ativo;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.admin_lojas(timestamptz)',
    'public.admin_uso_diario(timestamptz, uuid)',
    'public.admin_loja(uuid)',
    'public.admin_definir_loja(uuid, boolean, text, text)',
    'public.admin_salvar_agente(uuid, text, text, text, text, text, text, text, boolean, boolean, text, numeric, numeric)',
    'public.admin_modelos()',
    'public.admin_salvar_modelo(text, text, numeric, numeric, boolean)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
