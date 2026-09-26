-- Recibos do WhatsApp (os "tiques"). A Evolution manda o evento Receipt com o
-- id das mensagens entregues ou lidas no celular do cliente. Nulo = ainda sem
-- recibo: a tela mostra um tique só (enviada) quando a mensagem saiu.
alter table public.mensagens
  add column entrega text check (entrega in ('entregue', 'lida'));
alter table public.atendimento_zlo_mensagens
  add column entrega text check (entrega in ('entregue', 'lida'));

-- Só avança: um "entregue" atrasado nunca rebaixa uma mensagem já lida.
-- A instância identifica a loja (conexoes.instancia é derivada do loja_id),
-- então um recibo de uma loja não alcança mensagem de outra.
create function public.registrar_recibo_whatsapp(
  p_instancia text, p_ids text[], p_estado text, p_comercial boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_estado not in ('entregue', 'lida') or coalesce(cardinality(p_ids), 0) = 0 then return; end if;

  if p_comercial then
    update public.atendimento_zlo_mensagens set entrega = p_estado
      where external_message_id = any(p_ids) and autor = 'loja'
        and (entrega is null or (p_estado = 'lida' and entrega = 'entregue'));
    return;
  end if;

  update public.mensagens m set entrega = p_estado
    from public.conexoes c
    where c.instancia = p_instancia and m.loja_id = c.loja_id
      and m.external_message_id = any(p_ids) and m.autor in ('loja', 'agente')
      and (m.entrega is null or (p_estado = 'lida' and m.entrega = 'entregue'));
end;
$$;
revoke all on function public.registrar_recibo_whatsapp(text, text[], text, boolean) from public, anon, authenticated;
grant execute on function public.registrar_recibo_whatsapp(text, text[], text, boolean) to service_role;
