-- Caixa de entrada do WhatsApp no dashboard da loja.
--
--   1. Mensagem guarda o tipo (texto, áudio, foto...). Mídia ainda não é
--      baixada: a tela mostra o tipo e a legenda.
--   2. IA pausa por conversa. Quando um humano responde — pelo dashboard ou
--      pelo celular da loja — a IA para de responder aquele cliente até
--      alguém devolver a conversa para ela.
--   3. Realtime em mensagens e contatos, para a tela atualizar sozinha. O
--      Realtime respeita o RLS: cada loja só recebe as próprias linhas.

-- ---------------------------------------------------------------------------
-- 1. Colunas
-- ---------------------------------------------------------------------------

alter table public.mensagens
  add column tipo text not null default 'texto'
    check (tipo in ('texto', 'audio', 'imagem', 'video', 'documento', 'figurinha', 'localizacao', 'contato', 'outro'));

alter table public.contatos
  add column ia_pausada boolean not null default false;

-- ---------------------------------------------------------------------------
-- 2. Registro do evento, agora com tipo e pausa
-- ---------------------------------------------------------------------------

-- A assinatura ganhou p_tipo; a antiga sai para não ficarem duas versões.
drop function public.registrar_mensagem_whatsapp(text, text, text, text, text, boolean);

create or replace function public.registrar_mensagem_whatsapp(
  p_instancia text,
  p_telefone text,
  p_external_id text,
  p_conteudo text,
  p_push_name text default '',
  p_from_me boolean default false,
  p_tipo text default 'texto'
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
  v_eco uuid;
  v_agente_ativo boolean;
  v_pausada boolean;
begin
  select c.loja_id into v_loja from public.conexoes c where c.instancia = p_instancia;
  if v_loja is null then
    return; -- instância desconhecida (apagada, ou evento de outra instalação) — ignora
  end if;

  if p_telefone = '' then
    return; -- sem telefone não há o que vincular; evento descartado
  end if;

  -- Em mensagem enviada pela loja, o pushName é o nome da própria loja, não
  -- do cliente: o contato novo fica com o número até alguém renomear.
  insert into public.contatos (loja_id, nome, telefone, origem)
  values (
    v_loja,
    case when p_from_me then p_telefone else coalesce(nullif(trim(p_push_name), ''), p_telefone) end,
    p_telefone,
    'WhatsApp'
  )
  on conflict (loja_id, telefone) where telefone <> '' do update set telefone = excluded.telefone
  returning id into v_contato;

  if p_from_me then
    -- Eco de algo que nós mesmos enviamos (resposta da IA ou do dashboard):
    -- a linha já existe, gravada antes do envio. Só carimba o id externo.
    -- Sem isto, cada resposta da IA voltaria como mensagem "da loja" e
    -- pausaria a própria IA.
    select m.id into v_eco
    from public.mensagens m
    where m.loja_id = v_loja
      and m.contato_id = v_contato
      and m.autor in ('agente', 'loja')
      and m.conteudo = p_conteudo
      and m.criada_em > now() - interval '5 minutes'
      and (m.external_message_id is null or m.external_message_id = p_external_id)
    order by m.criada_em desc
    limit 1;

    if v_eco is not null then
      update public.mensagens set external_message_id = p_external_id
      where id = v_eco and external_message_id is null;
      return;
    end if;
  end if;

  insert into public.mensagens (loja_id, contato_id, autor, conteudo, tipo, external_message_id, status)
  values (
    v_loja, v_contato,
    case when p_from_me then 'loja' else 'cliente' end,
    p_conteudo,
    p_tipo,
    p_external_id,
    case when p_from_me then 'processada' else 'pendente' end
  )
  on conflict (loja_id, external_message_id) where external_message_id is not null do nothing
  returning id into v_mensagem;

  if v_mensagem is null then
    return; -- id externo já visto: evento duplicado, nada novo a processar
  end if;

  -- Vendedor respondeu pelo celular: humano assumiu a conversa.
  if p_from_me then
    update public.contatos set ia_pausada = true where id = v_contato and not ia_pausada;
  end if;

  select a.ativo into v_agente_ativo from public.agentes a where a.loja_id = v_loja;
  select c.ia_pausada into v_pausada from public.contatos c where c.id = v_contato;

  return query select v_loja, v_contato, v_mensagem,
    (not p_from_me and coalesce(v_agente_ativo, false) and not coalesce(v_pausada, false));
end;
$$;

-- Só o webhook (service_role) chama. Ver 20260922213000 e 20260923210000.
revoke all on function public.registrar_mensagem_whatsapp(text, text, text, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.registrar_mensagem_whatsapp(text, text, text, text, text, boolean, text) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Realtime
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.mensagens, public.contatos;
