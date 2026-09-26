-- Financeiro da ZLO no painel administrativo, exclusivo do big_boss.
--
-- Um lançamento é uma entrada (mensalidade, implementação, serviço avulso)
-- ou uma saída (ferramentas, equipe, impostos...) com vencimento e, quando
-- quitado, data de pagamento. Pode estar ligado a uma loja cliente ou só ter
-- o nome de quem paga/recebe.
--
-- Mensalidade recorrente vira uma série: um lançamento por mês, todos com o
-- mesmo `serie_id`, para cada mês poder ser pago, ajustado ou excluído sozinho.
--
-- Mesmo modelo do resto do painel: nenhuma policy nem grant. Tudo passa por
-- funções admin_fin_* que exigem o papel big_boss — admin e subadmin não
-- enxergam os números da empresa.

-- ---------------------------------------------------------------------------
-- 1. Guarda do big_boss
-- ---------------------------------------------------------------------------

create or replace function public.exigir_big_boss()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(public.papel_admin(), '') <> 'big_boss' then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.exigir_big_boss() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Lançamentos
-- ---------------------------------------------------------------------------

create table public.financeiro_lancamentos (
  id            uuid primary key default gen_random_uuid(),
  natureza      text not null check (natureza in ('entrada', 'saida')),
  categoria     text not null check (categoria in (
                  'mensalidade', 'implementacao', 'servico', 'outra_entrada',
                  'ferramentas', 'equipe', 'impostos', 'marketing', 'outra_saida')),
  loja_id       uuid references public.lojas (id) on delete set null,
  cliente       text not null default '' check (length(cliente) <= 120),
  descricao     text not null default '' check (length(descricao) <= 300),
  valor         numeric(12, 2) not null check (valor > 0),
  vencimento    date not null,
  pago_em       date,
  serie_id      uuid,
  autor         text not null default '',
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint financeiro_categoria_natureza check (
    (natureza = 'entrada' and categoria in ('mensalidade', 'implementacao', 'servico', 'outra_entrada'))
    or (natureza = 'saida' and categoria in ('ferramentas', 'equipe', 'impostos', 'marketing', 'outra_saida'))
  )
);

create index financeiro_vencimento_idx on public.financeiro_lancamentos (vencimento);
create index financeiro_serie_idx on public.financeiro_lancamentos (serie_id) where serie_id is not null;

alter table public.financeiro_lancamentos enable row level security;
revoke all on table public.financeiro_lancamentos from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Funções
-- ---------------------------------------------------------------------------

-- Lançamentos com vencimento no intervalo, mais os atrasados de antes dele:
-- conta vencida e não paga não pode sumir só porque o mês virou.
create or replace function public.admin_fin_lancamentos(p_de date, p_ate date)
returns table (
  id uuid,
  natureza text,
  categoria text,
  loja_id uuid,
  loja_nome text,
  cliente text,
  descricao text,
  valor numeric,
  vencimento date,
  pago_em date,
  serie_id uuid,
  autor text,
  criado_em timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_big_boss();

  return query
  select f.id, f.natureza, f.categoria, f.loja_id, coalesce(l.nome, ''), f.cliente, f.descricao,
         f.valor, f.vencimento, f.pago_em, f.serie_id, f.autor, f.criado_em
  from public.financeiro_lancamentos f
  left join public.lojas l on l.id = f.loja_id
  where (f.vencimento between p_de and p_ate)
     or (f.vencimento < p_de and f.pago_em is null)
  order by f.vencimento, f.criado_em;
end;
$$;

-- Lojas para o seletor de cliente.
create or replace function public.admin_fin_lojas()
returns table (id uuid, nome text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_big_boss();
  return query select l.id, l.nome from public.lojas l order by l.nome;
end;
$$;

-- Cria (p_id nulo) ou atualiza um lançamento. Na criação, p_meses > 1 gera a
-- série mensal a partir do vencimento informado; pagamento vale só para o
-- primeiro mês. Dia 31 em mês curto cai no último dia (comportamento do
-- `interval '1 month'` do Postgres).
create or replace function public.admin_fin_salvar(
  p_id uuid,
  p_natureza text,
  p_categoria text,
  p_loja uuid,
  p_cliente text,
  p_descricao text,
  p_valor numeric,
  p_vencimento date,
  p_pago_em date,
  p_meses int default 1
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_serie uuid;
  v_autor text := public.admin_email_atual();
  i int;
begin
  perform public.exigir_big_boss();

  if p_id is not null then
    update public.financeiro_lancamentos set
      natureza = p_natureza, categoria = p_categoria, loja_id = p_loja, cliente = p_cliente,
      descricao = p_descricao, valor = p_valor, vencimento = p_vencimento, pago_em = p_pago_em,
      atualizado_em = now()
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Lançamento não encontrado.' using errcode = 'P0002';
    end if;
    return v_id;
  end if;

  if p_meses is null or p_meses < 1 or p_meses > 36 then
    raise exception 'Quantidade de meses inválida.' using errcode = '22023';
  end if;
  if p_meses > 1 then v_serie := gen_random_uuid(); end if;

  for i in 0 .. p_meses - 1 loop
    insert into public.financeiro_lancamentos
      (natureza, categoria, loja_id, cliente, descricao, valor, vencimento, pago_em, serie_id, autor)
    values
      (p_natureza, p_categoria, p_loja, p_cliente, p_descricao, p_valor,
       (p_vencimento + make_interval(months => i))::date,
       case when i = 0 then p_pago_em end, v_serie, v_autor)
    returning id into v_id;
  end loop;

  -- Série: devolve o primeiro mês.
  if v_serie is not null then
    select f.id into v_id from public.financeiro_lancamentos f
    where f.serie_id = v_serie order by f.vencimento limit 1;
  end if;
  return v_id;
end;
$$;

-- Marca como pago na data informada, ou desfaz o pagamento com nulo.
create or replace function public.admin_fin_pagar(p_id uuid, p_pago_em date)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.exigir_big_boss();
  update public.financeiro_lancamentos set pago_em = p_pago_em, atualizado_em = now() where id = p_id;
end;
$$;

-- p_serie = true exclui também os meses seguintes da mesma série ainda não pagos.
create or replace function public.admin_fin_excluir(p_id uuid, p_serie boolean default false)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.financeiro_lancamentos;
begin
  perform public.exigir_big_boss();
  select * into v from public.financeiro_lancamentos where id = p_id;
  if not found then return; end if;

  if p_serie and v.serie_id is not null then
    delete from public.financeiro_lancamentos
    where serie_id = v.serie_id and (id = v.id or (vencimento > v.vencimento and pago_em is null));
  else
    delete from public.financeiro_lancamentos where id = v.id;
  end if;
end;
$$;

revoke all on function public.admin_fin_lancamentos(date, date) from public, anon;
revoke all on function public.admin_fin_lojas() from public, anon;
revoke all on function public.admin_fin_salvar(uuid, text, text, uuid, text, text, numeric, date, date, int) from public, anon;
revoke all on function public.admin_fin_pagar(uuid, date) from public, anon;
revoke all on function public.admin_fin_excluir(uuid, boolean) from public, anon;
grant execute on function public.admin_fin_lancamentos(date, date) to authenticated;
grant execute on function public.admin_fin_lojas() to authenticated;
grant execute on function public.admin_fin_salvar(uuid, text, text, uuid, text, text, numeric, date, date, int) to authenticated;
grant execute on function public.admin_fin_pagar(uuid, date) to authenticated;
grant execute on function public.admin_fin_excluir(uuid, boolean) to authenticated;
