-- Dois níveis de administração da ZLO.
--
--   admin    — acesso completo.
--   subadmin — opera o painel: vê clientes e gastos, configura, libera e
--              ativa o agente, troca modelo e limite, edita a tabela de
--              preços. NÃO suspende nem reativa cliente, não edita a
--              observação interna nem o modelo do Assistente ZLO
--              (admin_definir_loja) e não gerencia administradores.
--
-- Quem é admin e com que papel continua sendo decidido só por SQL: a tabela
-- `admins` não tem policy nem grant para a API.

alter table public.admins
  add column papel text not null default 'admin' check (papel in ('admin', 'subadmin'));

-- Papel do usuário atual no painel, ou null. A tela usa para esconder o que
-- o papel não pode fazer; quem barra de fato são as funções abaixo.
create or replace function public.papel_admin()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select papel from public.admins where user_id = (select auth.uid());
$$;

revoke all on function public.papel_admin() from public, anon;
grant execute on function public.papel_admin() to authenticated;

create or replace function public.exigir_admin_completo()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.papel_admin() is distinct from 'admin' then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.exigir_admin_completo() from public, anon, authenticated;

-- Mesmo corpo de 20260923210000, trocando a guarda.
create or replace function public.admin_definir_loja(p_loja uuid, p_ativa boolean, p_observacoes text, p_modelo_assistente text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin_completo();

  update public.lojas
  set ativa = p_ativa,
      observacoes_admin = left(coalesce(p_observacoes, ''), 4000),
      modelo_assistente = p_modelo_assistente
  where id = p_loja;

  -- Loja suspensa não tem atendimento automático rodando.
  if not p_ativa then
    update public.agentes set ativo = false where loja_id = p_loja;
  end if;
end;
$$;

-- Loja suspensa por um admin não volta a atender pela mão de um subadmin:
-- ativar o agente já é barrado pelo trigger agentes_exige_loja_ativa, e só
-- admin_definir_loja (admin completo) reativa a loja.
