-- Respostas estruturadas e histórico disponíveis no CRM existente.
alter table public.leads add column qualificacao jsonb not null default '{}'::jsonb
  check (jsonb_typeof(qualificacao) = 'object' and octet_length(qualificacao::text) <= 4000);
grant insert (qualificacao) on public.leads to anon, authenticated;

create function public.registrar_qualificacao_landing()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.qualificacao <> '{}'::jsonb then
    insert into public.leads_notas (lead_id, tipo, autor, texto)
    values (new.id, 'nota', 'Formulário da landing page',
      'Qualificação da loja' || E'\n\n' || (
        select string_agg(key || ': ' || value, E'\n' order by key)
        from jsonb_each_text(new.qualificacao)
      ));
  end if;
  return new;
end;
$$;
revoke all on function public.registrar_qualificacao_landing() from public, anon, authenticated;
create trigger leads_registrar_qualificacao after insert on public.leads
for each row execute function public.registrar_qualificacao_landing();
