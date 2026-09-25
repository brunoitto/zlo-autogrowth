-- Terceiro nível de administração da ZLO, acima do admin.
--
--   big_boss — dono da ZLO (bruno@grupozlo.com.br). Acesso total: tudo que
--              o admin faz, e o que vier a ser restrito ao topo.
--   admin    — acesso completo ao painel.
--   subadmin — opera o painel, sem as ações de conta (ver 20260923230000).
--
-- Continua decidido só por SQL: a tabela `admins` não tem policy nem grant.

alter table public.admins drop constraint if exists admins_papel_check;
alter table public.admins
  add constraint admins_papel_check check (papel in ('big_boss', 'admin', 'subadmin'));

-- big_boss passa em toda guarda de admin completo.
create or replace function public.exigir_admin_completo()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(public.papel_admin(), '') not in ('big_boss', 'admin') then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.exigir_admin_completo() from public, anon, authenticated;

insert into public.admins (user_id, papel)
select id, 'big_boss' from auth.users where lower(email) = 'bruno@grupozlo.com.br'
on conflict (user_id) do update set papel = 'big_boss';
