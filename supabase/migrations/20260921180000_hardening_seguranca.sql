-- Endurecimento de segurança sobre o schema inicial.
--   1. O campo `papel` passa a valer: até aqui um 'atendente' podia alterar as
--      configurações da loja, o agente de IA e a conexão do WhatsApp como se
--      fosse dono.
--   2. A tabela pública `leads` recebe validação na própria policy e perde
--      qualquer privilégio além do insert.

-- ---------------------------------------------------------------------------
-- 1. Papéis
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER pelo mesmo motivo de lojas_do_usuario: a policy consultaria
-- `membros`, que tem policy própria, e entraria em recursão.
create or replace function public.tem_papel(p_loja uuid, p_papeis text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros
    where user_id = (select auth.uid())
      and loja_id = p_loja
      and papel = any(p_papeis)
  );
$$;

revoke all on function public.tem_papel(uuid, text[]) from public;
grant execute on function public.tem_papel(uuid, text[]) to authenticated;

-- A loja em si: todo membro lê, só dono e gestor alteram.
drop policy if exists "membros atualizam a própria loja" on public.lojas;

create policy "dono e gestor atualizam a loja" on public.lojas
  for update to authenticated
  using (public.tem_papel(id, array['dono', 'gestor']))
  with check (public.tem_papel(id, array['dono', 'gestor']));

-- Conexão do WhatsApp: credencial de infraestrutura, não dado operacional.
-- Atendente lê para ver o status, não escreve.
drop policy if exists "acesso da loja" on public.conexoes;

create policy "membros leem a conexão" on public.conexoes
  for select to authenticated
  using (loja_id in (select public.lojas_do_usuario()));

create policy "dono e gestor alteram a conexão" on public.conexoes
  for update to authenticated
  using (public.tem_papel(loja_id, array['dono', 'gestor']))
  with check (public.tem_papel(loja_id, array['dono', 'gestor']));

-- Agente de IA: fala com o cliente em nome da loja. Mesma regra.
drop policy if exists "acesso da loja" on public.agentes;

create policy "membros leem o agente" on public.agentes
  for select to authenticated
  using (loja_id in (select public.lojas_do_usuario()));

create policy "dono e gestor alteram o agente" on public.agentes
  for update to authenticated
  using (public.tem_papel(loja_id, array['dono', 'gestor']))
  with check (public.tem_papel(loja_id, array['dono', 'gestor']));

-- ---------------------------------------------------------------------------
-- 2. Tabela pública de leads
-- ---------------------------------------------------------------------------

-- Só os valores que o formulário oferece.
-- NOT VALID pula a varredura das linhas já gravadas, que entraram antes desta
-- regra; toda escrita nova continua sendo verificada. Sem isto a migração
-- falharia por causa de um lead antigo fora do padrão.
alter table public.leads
  add constraint leads_estoque_valido check (estoque in (
    'Até 20 veículos', '21 a 50 veículos', '51 a 100 veículos', 'Mais de 100 veículos'
  )) not valid;

-- Só dígitos: o telefone chega normalizado da action e não há motivo para
-- aceitar outra coisa de um cliente anônimo.
alter table public.leads
  add constraint leads_telefone_digitos check (telefone ~ '^[0-9]{10,15}$') not valid;

-- A policy repete as validações da tabela de propósito: quem escreve aqui é
-- anônimo, então a regra fica onde o RLS a avalia, não só na constraint.
drop policy if exists "formulário público insere lead" on public.leads;

create policy "formulário público insere lead" on public.leads
  for insert to anon, authenticated
  with check (
    length(trim(nome)) between 2 and 120
    and length(trim(empresa)) between 2 and 120
    and telefone ~ '^[0-9]{10,15}$'
    and estoque in (
      'Até 20 veículos', '21 a 50 veículos', '51 a 100 veículos', 'Mais de 100 veículos'
    )
  );

-- O RLS já barra leitura e alteração, mas o privilégio também não deve existir:
-- se uma policy for adicionada por engano no futuro, o grant continua negando.
revoke all on table public.leads from anon;
grant insert on table public.leads to anon;

-- O visitante anônimo não tem nada a fazer nas tabelas da loja.
revoke all on table public.lojas, public.membros, public.contatos,
  public.mensagens, public.registros, public.agentes, public.conexoes from anon;
