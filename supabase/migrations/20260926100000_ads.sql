-- Dados de anúncios: lojistas consultam só a própria loja; equipe ZLO gere via RPC.
create table public.ads_contas (
  loja_id uuid primary key references public.lojas(id) on delete cascade,
  conta_id text not null unique check (conta_id ~ '^[0-9]{5,30}$'),
  nome text not null default '',
  moeda text not null default 'BRL' check (moeda ~ '^[A-Z]{3}$'),
  fuso text not null default 'America/Sao_Paulo',
  meta_mensal numeric(14,2) check (meta_mensal >= 0),
  observacoes text not null default '' check (char_length(observacoes) <= 2000),
  sincronizado_em timestamptz,
  dados_desde date,
  dados_ate date
);
create table public.ads_diario (
  loja_id uuid not null references public.ads_contas(loja_id) on delete cascade,
  campanha_id text not null check (campanha_id ~ '^[0-9]{5,30}$'),
  dia date not null,
  nome text not null,
  status text not null,
  investimento numeric(14,2) not null check (investimento >= 0),
  impressoes bigint not null check (impressoes >= 0),
  cliques bigint not null check (cliques >= 0),
  leads numeric not null check (leads >= 0),
  aquisicoes numeric not null check (aquisicoes >= 0),
  receita numeric(14,2) not null check (receita >= 0),
  conversas numeric not null check (conversas >= 0),
  primary key (loja_id, dia, campanha_id)
);
alter table public.ads_contas enable row level security;
alter table public.ads_diario enable row level security;
revoke all on public.ads_contas, public.ads_diario from anon, authenticated;
grant select on public.ads_contas, public.ads_diario to authenticated;
create policy "consulta ads da loja ou equipe" on public.ads_contas for select to authenticated
  using (loja_id in (select public.lojas_do_usuario()) or (select public.eh_admin()));
create policy "consulta metricas da loja ou equipe" on public.ads_diario for select to authenticated
  using (loja_id in (select public.lojas_do_usuario()) or (select public.eh_admin()));

create function public.admin_ads_salvar_conta(p_loja uuid, p_conta text, p_meta numeric, p_observacoes text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  if exists(select 1 from public.ads_contas where loja_id = p_loja and conta_id <> p_conta) then
    raise exception 'A conta já vinculada não pode ser trocada. Isso misturaria históricos.';
  end if;
  insert into public.ads_contas (loja_id, conta_id, meta_mensal, observacoes)
  values (p_loja, p_conta, p_meta, p_observacoes)
  on conflict (loja_id) do update set meta_mensal = excluded.meta_mensal, observacoes = excluded.observacoes;
end;
$$;

-- Substitui a janela inteira em uma transação: reprocessar não duplica custos
-- e erros de paginação na Meta nunca resultam em uma atualização parcial.
create function public.ads_gravar_sincronizacao(p_loja uuid, p_conta text, p_nome text, p_moeda text, p_fuso text, p_desde date, p_ate date, p_linhas jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then perform public.exigir_admin(); end if;
  perform 1 from public.ads_contas where loja_id = p_loja and conta_id = p_conta for update;
  if not found then raise exception 'Conta não encontrada.'; end if;
  if p_desde > p_ate or p_ate - p_desde > 92 or jsonb_typeof(p_linhas) <> 'array' then raise exception 'Janela inválida.'; end if;
  if exists(select 1 from public.ads_contas where loja_id = p_loja and sincronizado_em is not null and moeda <> p_moeda) then
    raise exception 'A moeda da conta mudou. Revise o histórico antes de sincronizar.';
  end if;
  delete from public.ads_diario where loja_id = p_loja and dia between p_desde and p_ate;
  insert into public.ads_diario
  select p_loja, campanha_id, dia, nome, status, investimento, impressoes, cliques, leads, aquisicoes, receita, conversas
  from jsonb_to_recordset(p_linhas) as x(campanha_id text, dia date, nome text, status text, investimento numeric, impressoes bigint, cliques bigint, leads numeric, aquisicoes numeric, receita numeric, conversas numeric);
  if exists(select 1 from jsonb_to_recordset(p_linhas) as x(dia date) where dia not between p_desde and p_ate) then raise exception 'Data fora da janela.'; end if;
  update public.ads_contas set nome = p_nome, moeda = p_moeda, fuso = p_fuso,
    sincronizado_em = now(), dados_desde = least(coalesce(dados_desde, p_desde), p_desde), dados_ate = greatest(coalesce(dados_ate, p_ate), p_ate)
  where loja_id = p_loja;
end;
$$;

-- SECURITY INVOKER: as agregações respeitam as policies de cada loja.
create function public.ads_relatorio(p_loja uuid, p_desde date, p_ate date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'conta', (select to_jsonb(c) from public.ads_contas c where c.loja_id = p_loja),
    'campanhas', coalesce((select jsonb_agg(to_jsonb(c) order by investimento desc) from (
      select campanha_id, (array_agg(nome order by dia desc))[1] as nome, (array_agg(status order by dia desc))[1] as status,
        sum(investimento) investimento, sum(impressoes) impressoes, sum(cliques) cliques,
        sum(leads) leads, sum(aquisicoes) aquisicoes, sum(receita) receita, sum(conversas) conversas
      from public.ads_diario where loja_id = p_loja and dia between p_desde and p_ate group by campanha_id
    ) c), '[]'::jsonb),
    'diario', coalesce((select jsonb_agg(to_jsonb(d) order by dia) from (
      select dia, sum(investimento) investimento, sum(impressoes) impressoes, sum(cliques) cliques,
        sum(leads) leads, sum(aquisicoes) aquisicoes, sum(receita) receita, sum(conversas) conversas
      from public.ads_diario where loja_id = p_loja and dia between p_desde and p_ate group by dia
    ) d), '[]'::jsonb)
  );
$$;
revoke all on function public.admin_ads_salvar_conta(uuid, text, numeric, text) from public, anon;
grant execute on function public.admin_ads_salvar_conta(uuid, text, numeric, text) to authenticated;
revoke all on function public.ads_gravar_sincronizacao(uuid, text, text, text, text, date, date, jsonb) from public, anon;
grant execute on function public.ads_gravar_sincronizacao(uuid, text, text, text, text, date, date, jsonb) to authenticated, service_role;
revoke all on function public.ads_relatorio(uuid, date, date) from public, anon;
grant execute on function public.ads_relatorio(uuid, date, date) to authenticated;
