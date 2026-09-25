-- Assistente da loja pelo WhatsApp.
--
-- O dono cadastra números de confiança (o próprio celular, o do gerente...).
-- Mensagem de um desses números para o WhatsApp da loja não vira conversa de
-- cliente: vai para a assistente, que consulta e altera o estoque e o CRM.
--
--   1. numeros_assistente: quem pode falar com a assistente, e se pode só
--      consultar ou também alterar dados.
--   2. mensagens_assistente: histórico dessas conversas, para a assistente
--      ter contexto ("muda o preço DELE para 90 mil").

-- ---------------------------------------------------------------------------
-- Telefone canônico
-- ---------------------------------------------------------------------------

-- Celular brasileiro aparece com e sem o nono dígito: o lojista digita
-- 55 11 9XXXX-XXXX, mas o JID de números antigos no WhatsApp é 55 11 XXXX-XXXX.
-- A comparação usa a forma sem o nono dígito, então as duas batem.
create or replace function public.telefone_canonico(p_telefone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_telefone ~ '^55[0-9]{2}9[0-9]{8}$' then substr(p_telefone, 1, 4) || substr(p_telefone, 6)
    else p_telefone
  end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Números autorizados
-- ---------------------------------------------------------------------------

create table public.numeros_assistente (
  id              uuid primary key default gen_random_uuid(),
  loja_id         uuid not null references public.lojas (id) on delete cascade,
  nome            text not null check (length(trim(nome)) between 1 and 80),
  -- Só dígitos, com DDI. Normalizado no servidor antes de gravar.
  telefone        text not null check (telefone ~ '^[0-9]{10,15}$'),
  telefone_chave  text generated always as (public.telefone_canonico(telefone)) stored,
  -- false: só consulta. true: também cadastra e altera veículos.
  pode_alterar    boolean not null default false,
  criado_em       timestamptz not null default now()
);

create unique index numeros_assistente_loja_telefone on public.numeros_assistente (loja_id, telefone_chave);

alter table public.numeros_assistente enable row level security;

-- Todo membro vê quem tem acesso; só dono e gestor concedem ou retiram.
create policy "membros leem os números" on public.numeros_assistente
  for select to authenticated
  using (loja_id in (select public.lojas_do_usuario()));

create policy "dono e gestor incluem números" on public.numeros_assistente
  for insert to authenticated
  with check (public.tem_papel(loja_id, array['dono', 'gestor']));

create policy "dono e gestor alteram números" on public.numeros_assistente
  for update to authenticated
  using (public.tem_papel(loja_id, array['dono', 'gestor']))
  with check (public.tem_papel(loja_id, array['dono', 'gestor']));

create policy "dono e gestor removem números" on public.numeros_assistente
  for delete to authenticated
  using (public.tem_papel(loja_id, array['dono', 'gestor']));

revoke all on table public.numeros_assistente from anon;

-- ---------------------------------------------------------------------------
-- 2. Histórico das conversas com a assistente
-- ---------------------------------------------------------------------------

-- Só o servidor (service_role) grava e lê: é o webhook que conversa. Sem
-- policy para authenticated, o painel não enxerga — a conversa é do dono do
-- número com a assistente, não da equipe.
create table public.mensagens_assistente (
  id                   uuid primary key default gen_random_uuid(),
  loja_id              uuid not null references public.lojas (id) on delete cascade,
  numero_id            uuid not null references public.numeros_assistente (id) on delete cascade,
  autor                text not null check (autor in ('usuario', 'assistente')),
  conteudo             text not null check (length(conteudo) <= 8000),
  external_message_id  text,
  criada_em            timestamptz not null default now()
);

create index mensagens_assistente_numero on public.mensagens_assistente (numero_id, criada_em desc);

-- Reenvio do mesmo evento pela Evolution não processa a mensagem duas vezes.
create unique index mensagens_assistente_externa on public.mensagens_assistente (loja_id, external_message_id)
  where external_message_id is not null;

alter table public.mensagens_assistente enable row level security;
revoke all on table public.mensagens_assistente from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Consulta do webhook
-- ---------------------------------------------------------------------------

-- O webhook sabe a instância e o número; devolve o número autorizado, se
-- houver. Uma chamada só, em vez de buscar a loja e depois o número.
create or replace function public.numero_do_assistente(p_instancia text, p_telefone text)
returns table (id uuid, loja_id uuid, nome text, pode_alterar boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.loja_id, n.nome, n.pode_alterar
  from public.conexoes c
  join public.numeros_assistente n on n.loja_id = c.loja_id
  where c.instancia = p_instancia
    and n.telefone_chave = public.telefone_canonico(p_telefone);
$$;

revoke all on function public.numero_do_assistente(text, text) from public, anon, authenticated;
grant execute on function public.numero_do_assistente(text, text) to service_role;
