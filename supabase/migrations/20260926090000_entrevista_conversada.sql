-- Entrevista conduzida por IA: a conversa fica gravada ao lado das
-- respostas organizadas, e a base passa a poder ser gerada pelo servidor
-- (sem admin logado) quando a loja conclui a entrevista.

alter table public.entrevistas
  add column conversa jsonb not null default '[]'
    check (jsonb_typeof(conversa) = 'array' and pg_column_size(conversa) <= 400000);

-- Loja: grava um turno da conversa com as respostas atualizadas pela IA.
-- p_concluir marca como enviada (a geração roda no servidor em seguida).
create or replace function public.salvar_conversa_entrevista(p_loja uuid, p_respostas jsonb, p_conversa jsonb, p_concluir boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel(p_loja, array['dono', 'gestor']) then
    raise exception 'Só o dono ou o gestor respondem a entrevista.' using errcode = '42501';
  end if;

  insert into public.entrevistas as e (loja_id, respostas, conversa, status, enviada_em, atualizado_por)
  values (p_loja, p_respostas, p_conversa, case when p_concluir then 'enviada' else 'pendente' end, case when p_concluir then now() end, auth.uid())
  on conflict (loja_id) do update
    set respostas = excluded.respostas,
        conversa = excluded.conversa,
        atualizado_por = excluded.atualizado_por,
        status = case when p_concluir then 'enviada' else e.status end,
        enviada_em = case when p_concluir then now() else e.enviada_em end;
end;
$$;

revoke all on function public.salvar_conversa_entrevista(uuid, jsonb, jsonb, boolean) from public, anon;
grant execute on function public.salvar_conversa_entrevista(uuid, jsonb, jsonb, boolean) to authenticated;

-- Mesma regra de admin_preencher_conhecimento, sem exigir admin: só o
-- servidor (service_role) chama, depois de autorizar por conta própria.
create or replace function public.preencher_conhecimento_servidor(p_loja uuid, p_arquivos jsonb, p_origem text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  if p_origem not in ('modelo', 'ia') then
    raise exception 'Origem inválida.' using errcode = '22023';
  end if;

  with novos as (
    select a->>'caminho' as caminho, left(coalesce(a->>'conteudo', ''), 60000) as conteudo, coalesce(a->>'nivel', 'profundo') as nivel
    from jsonb_array_elements(p_arquivos) a
  ), gravados as (
    insert into public.conhecimento as c (loja_id, caminho, conteudo, nivel, origem, atualizado_por)
    select p_loja, n.caminho, n.conteudo, n.nivel, p_origem, auth.uid() from novos n
    on conflict (loja_id, caminho) do update
      set conteudo = excluded.conteudo, origem = excluded.origem, atualizado_por = excluded.atualizado_por
      where p_origem = 'ia' and c.origem in ('modelo', 'ia')
    returning 1
  )
  select count(*) into v_total from gravados;
  return v_total;
end;
$$;

revoke all on function public.preencher_conhecimento_servidor(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.preencher_conhecimento_servidor(uuid, jsonb, text) to service_role;

create or replace function public.admin_preencher_conhecimento(p_loja uuid, p_arquivos jsonb, p_origem text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  return public.preencher_conhecimento_servidor(p_loja, p_arquivos, p_origem);
end;
$$;
