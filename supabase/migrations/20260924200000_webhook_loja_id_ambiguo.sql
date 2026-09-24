-- registrar_mensagem_whatsapp falhava em toda chamada com
-- "column reference "loja_id" is ambiguous": em plpgsql, as colunas de
-- `returns table (loja_id, ...)` viram variáveis, e o `on conflict (loja_id,
-- ...)` não sabe se é a coluna ou a variável. Nenhuma mensagem do WhatsApp
-- chegava ao banco. `#variable_conflict use_column` resolve a favor da coluna
-- — todas as referências a variável no corpo já usam o prefixo v_/p_.
-- Mesmo corpo de 20260924150000; só a diretiva é nova.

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
#variable_conflict use_column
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
