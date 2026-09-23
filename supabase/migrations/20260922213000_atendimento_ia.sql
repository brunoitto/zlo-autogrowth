-- Atendimento com IA via webhook da Evolution GO.
--
-- O webhook da Evolution chega sem sessão do Supabase Auth (é a VPS chamando
-- o nosso servidor, não um usuário logado) — as policies de RLS, todas
-- `to authenticated`, bloqueariam a escrita. A solução é a mesma já usada em
-- `criar_loja`: uma função SECURITY DEFINER. A diferença aqui é que não
-- concedemos EXECUTE a `anon`/`authenticated` — se concedêssemos, qualquer
-- pessoa com a chave pública (NEXT_PUBLIC_*) poderia chamar a função direto
-- pelo REST do Supabase e injetar mensagem em qualquer loja. Sem o grant, só
-- quem autentica como `service_role` (o webhook, server-only) consegue
-- chamá-la — e o service_role já ignora RLS por natureza.

-- ---------------------------------------------------------------------------
-- 1. Idempotência e identificação de contato por telefone
-- ---------------------------------------------------------------------------

alter table public.mensagens
  add column external_message_id text,
  add column status text not null default 'processada'
    check (status in ('pendente', 'processada', 'falhou')),
  add column tentativas int not null default 0
;
-- Reenvio do mesmo evento pela Evolution não pode virar mensagem duplicada
-- nem resposta duplicada da IA. `where` parcial porque mensagens gravadas
-- pela própria loja (histórico futuro, importação) podem não ter id externo.
create unique index mensagens_dedup on public.mensagens (loja_id, external_message_id)
  where external_message_id is not null
;
-- Mesmo número mandando de novo não pode criar um segundo contato.
create unique index contatos_loja_telefone on public.contatos (loja_id, telefone)
  where telefone <> ''
;
-- Busca reversa instância → loja no momento do webhook. A coluna já é
-- gerada e única por natureza (1:1 com loja_id); o índice só acelera.
create unique index conexoes_instancia on public.conexoes (instancia)
;
-- ---------------------------------------------------------------------------
-- 2. Configuração de IA por loja
-- ---------------------------------------------------------------------------

alter table public.agentes
  add column provider text not null default 'openai',
  add column model text not null default 'gpt-4o-mini',
  add column temperature numeric(3,2) not null default 0.7
    check (temperature between 0 and 2)
;
-- ---------------------------------------------------------------------------
-- 3. Registro atômico do evento de mensagem
-- ---------------------------------------------------------------------------

-- Recebe o que o webhook já extraiu do payload da Evolution (não a Evolution
-- direto — quem faz o parsing do JSON é o route handler). Resolve a loja pela
-- instância, cria/recupera o contato pelo telefone, grava a mensagem e diz ao
-- chamador se precisa acionar a IA. Tudo numa transação: se outro evento
-- concorrente já resolveu o mesmo contato ou já gravou a mesma mensagem, o
-- ON CONFLICT resolve sem corrida.
create or replace function public.registrar_mensagem_whatsapp(
  p_instancia text,
  p_telefone text,
  p_external_id text,
  p_conteudo text,
  p_push_name text default '',
  p_from_me boolean default false
)
returns table (loja_id uuid, contato_id uuid, mensagem_id uuid, precisa_ia boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loja uuid;
  v_contato uuid;
  v_mensagem uuid;
  v_agente_ativo boolean;
begin
  select c.loja_id into v_loja from public.conexoes c where c.instancia = p_instancia;
  if v_loja is null then
    return; -- instância desconhecida (apagada, ou evento de outra instalação) — ignora
  end if;

  if p_telefone = '' then
    return; -- sem telefone não há o que vincular; evento descartado
  end if;

  insert into public.contatos (loja_id, nome, telefone, origem)
  values (v_loja, coalesce(nullif(trim(p_push_name), ''), p_telefone), p_telefone, 'WhatsApp')
  on conflict (loja_id, telefone) where telefone <> '' do update set telefone = excluded.telefone
  returning id into v_contato;

  insert into public.mensagens (loja_id, contato_id, autor, conteudo, external_message_id, status)
  values (
    v_loja, v_contato,
    case when p_from_me then 'loja' else 'cliente' end,
    p_conteudo,
    p_external_id,
    case when p_from_me then 'processada' else 'pendente' end
  )
  on conflict (loja_id, external_message_id) where external_message_id is not null do nothing
  returning id into v_mensagem;

  if v_mensagem is null then
    return; -- id externo já visto: evento duplicado, nada novo a processar
  end if;

  select a.ativo into v_agente_ativo from public.agentes a where a.loja_id = v_loja;

  return query select v_loja, v_contato, v_mensagem, (not p_from_me and coalesce(v_agente_ativo, false));
end;
$$
;
revoke all on function public.registrar_mensagem_whatsapp(text, text, text, text, text, boolean) from public
;
-- Sem grant a anon/authenticated de propósito — ver comentário no topo do arquivo.
