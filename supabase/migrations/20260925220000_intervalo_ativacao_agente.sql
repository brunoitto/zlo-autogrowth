alter table public.agentes add column ativacao_alterada_em timestamptz;

-- Trigger executado com as permissões do chamador: o admin usa uma função
-- SECURITY DEFINER; o workspace e a API autenticada respeitam o intervalo.
create function public.respeitar_intervalo_ativacao_agente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ativo is distinct from old.ativo then
    if current_user = 'authenticated' then
      if old.ativacao_alterada_em is not null
        and clock_timestamp() < old.ativacao_alterada_em + interval '5 minutes' then
        raise exception 'agente_intervalo_ativacao' using errcode = 'P0001';
      end if;
      new.ativacao_alterada_em := clock_timestamp();
    else
      new.ativacao_alterada_em := null;
    end if;
  else
    new.ativacao_alterada_em := old.ativacao_alterada_em;
  end if;
  return new;
end;
$$;

create trigger agentes_intervalo_ativacao before update on public.agentes
  for each row execute function public.respeitar_intervalo_ativacao_agente();

-- Não concede UPDATE da data ao lojista: só o trigger controla o intervalo.
