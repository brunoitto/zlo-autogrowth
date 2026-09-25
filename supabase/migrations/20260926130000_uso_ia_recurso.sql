-- Gasto de IA por recurso: separa a entrevista de onboarding e a geração da
-- base de conhecimento do resto do Assistente ZLO.
--
-- A origem continua 'assistente' (os totais do painel e da loja não mudam);
-- `recurso` só detalha. Registros anteriores ficam com recurso nulo: não dá
-- para saber de onde vieram.

alter table public.uso_ia
  add column recurso text check (recurso in ('entrevista', 'geracao_base'));

create index uso_ia_recurso_data on public.uso_ia (recurso, criado_em) where recurso is not null;

-- lancar_uso_ia e registrar_uso_ia_servidor ganham p_recurso. As versões
-- antigas saem para a chamada sem o parâmetro não ficar ambígua.
drop function public.registrar_uso_ia_servidor(uuid, text, text, integer, integer);
drop function public.registrar_uso_ia(text, text, integer, integer);
drop function public.lancar_uso_ia(uuid, text, text, integer, integer, boolean);

create function public.lancar_uso_ia(
  p_loja uuid, p_origem text, p_modelo text, p_tokens_entrada integer, p_tokens_saida integer, p_criar_modelo boolean, p_recurso text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entrada numeric;
  v_saida numeric;
begin
  select preco_entrada, preco_saida into v_entrada, v_saida
  from public.modelos_ia where id = p_modelo;

  if v_entrada is null then
    if not p_criar_modelo then
      raise exception 'Modelo desconhecido.';
    end if;
    insert into public.modelos_ia (id, nome, preco_entrada, preco_saida, ativo)
    values (p_modelo, p_modelo, 0, 0, false)
    on conflict (id) do nothing;
    v_entrada := 0;
    v_saida := 0;
  end if;

  insert into public.uso_ia (loja_id, origem, recurso, modelo, tokens_entrada, tokens_saida, custo_usd)
  values (
    p_loja, p_origem, p_recurso, p_modelo, p_tokens_entrada, p_tokens_saida,
    (p_tokens_entrada * v_entrada + p_tokens_saida * v_saida) / 1000000
  );
end;
$$;

revoke all on function public.lancar_uso_ia(uuid, text, text, integer, integer, boolean, text) from public, anon, authenticated;

-- Caminho do navegador: sem recurso, igual a antes.
create function public.registrar_uso_ia(
  p_origem text, p_modelo text, p_tokens_entrada integer, p_tokens_saida integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loja uuid;
begin
  select loja_id into v_loja from public.membros where user_id = (select auth.uid());
  if v_loja is null then
    raise exception 'Usuário sem loja.';
  end if;
  perform public.lancar_uso_ia(v_loja, p_origem, p_modelo, p_tokens_entrada, p_tokens_saida, false);
end;
$$;

revoke all on function public.registrar_uso_ia(text, text, integer, integer) from public, anon;
grant execute on function public.registrar_uso_ia(text, text, integer, integer) to authenticated;

create function public.registrar_uso_ia_servidor(
  p_loja uuid, p_origem text, p_modelo text, p_tokens_entrada integer, p_tokens_saida integer, p_recurso text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.lancar_uso_ia(p_loja, p_origem, p_modelo, p_tokens_entrada, p_tokens_saida, true, p_recurso);
$$;

revoke all on function public.registrar_uso_ia_servidor(uuid, text, text, integer, integer, text) from public, anon, authenticated;
grant execute on function public.registrar_uso_ia_servidor(uuid, text, text, integer, integer, text) to service_role;

-- Gasto da entrevista e da geração da base por loja, no período. Só lojas
-- com consumo desses recursos ou com entrevista começada.
create or replace function public.admin_uso_conhecimento(p_desde timestamptz)
returns table (
  loja_id uuid, loja_nome text, status_entrevista text, gerada_em timestamptz,
  chamadas_entrevista bigint, entrada_entrevista bigint, saida_entrevista bigint, custo_entrevista numeric,
  chamadas_geracao bigint, entrada_geracao bigint, saida_geracao bigint, custo_geracao numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();

  return query
  select l.id, l.nome, e.status, e.gerada_em,
    coalesce(u.chamadas_entrevista, 0), coalesce(u.entrada_entrevista, 0), coalesce(u.saida_entrevista, 0), coalesce(u.custo_entrevista, 0),
    coalesce(u.chamadas_geracao, 0), coalesce(u.entrada_geracao, 0), coalesce(u.saida_geracao, 0), coalesce(u.custo_geracao, 0)
  from public.lojas l
  left join public.entrevistas e on e.loja_id = l.id
  left join lateral (
    select
      count(*) filter (where recurso = 'entrevista') as chamadas_entrevista,
      sum(tokens_entrada) filter (where recurso = 'entrevista')::bigint as entrada_entrevista,
      sum(tokens_saida) filter (where recurso = 'entrevista')::bigint as saida_entrevista,
      sum(custo_usd) filter (where recurso = 'entrevista') as custo_entrevista,
      count(*) filter (where recurso = 'geracao_base') as chamadas_geracao,
      sum(tokens_entrada) filter (where recurso = 'geracao_base')::bigint as entrada_geracao,
      sum(tokens_saida) filter (where recurso = 'geracao_base')::bigint as saida_geracao,
      sum(custo_usd) filter (where recurso = 'geracao_base') as custo_geracao
    from public.uso_ia x where x.loja_id = l.id and x.recurso is not null and x.criado_em >= p_desde
  ) u on true
  where u.chamadas_entrevista + u.chamadas_geracao > 0 or e.loja_id is not null
  order by coalesce(u.custo_entrevista, 0) + coalesce(u.custo_geracao, 0) desc, l.nome;
end;
$$;

revoke all on function public.admin_uso_conhecimento(timestamptz) from public, anon;
grant execute on function public.admin_uso_conhecimento(timestamptz) to authenticated;
