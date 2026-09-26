-- Remoção de modelo de IA pelo painel.
--
-- O histórico em `uso_ia` guarda o custo calculado na hora da chamada, então
-- não precisa do modelo cadastrado para continuar certo: a chave estrangeira
-- sai e o id fica como texto. Agente e Assistente ZLO continuam presos à
-- tabela — modelo em uso não pode ser removido, é preciso trocar antes.

alter table public.uso_ia drop constraint if exists uso_ia_modelo_fkey;

create or replace function public.admin_excluir_modelo(p_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agentes int;
  v_lojas int;
begin
  perform public.exigir_admin_completo();

  -- Modelo padrão de loja ou agente novo: sem ele o cadastro quebra.
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'agentes' and column_name = 'model') or (table_name = 'lojas' and column_name = 'modelo_assistente'))
      and column_default = quote_literal(p_id) || '::text'
  ) then
    raise exception 'Modelo padrão de lojas e agentes novos.' using errcode = 'P0001', hint = 'modelo_padrao';
  end if;

  select count(*) into v_agentes from public.agentes where model = p_id;
  select count(*) into v_lojas from public.lojas where modelo_assistente = p_id;
  if v_agentes + v_lojas > 0 then
    raise exception 'Modelo em uso por % agente(s) e % Assistente(s) ZLO.', v_agentes, v_lojas
      using errcode = 'P0001', hint = 'modelo_em_uso';
  end if;

  delete from public.modelos_ia where id = p_id;
end;
$$;

revoke all on function public.admin_excluir_modelo(text) from public, anon;
grant execute on function public.admin_excluir_modelo(text) to authenticated;
