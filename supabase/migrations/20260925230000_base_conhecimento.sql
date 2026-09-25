-- Base de conhecimento da loja para a Assistente ZLO.
--
--   1. conhecimento: arquivos .md organizados em pastas (00_memory,
--      01_contexto, 02_estrategia...). A pasta é o prefixo do caminho — não
--      há tabela de pastas. Cada arquivo tem um nível:
--        basico   — a loja lê e edita (dono/gestor): nome, telefone, equipe...
--        profundo — a loja só lê; quem edita é a equipe ZLO.
--        interno  — só a equipe ZLO vê. Nunca chega à loja nem à Assistente.
--   2. entrevistas: respostas do onboarding. A loja responde pelo painel (ou
--      o admin responde junto); o admin gera os arquivos com IA a partir dela.
--
-- A loja não escreve direto nas tabelas: passa pelas funções abaixo, que
-- conferem papel e nível. Admin e subadmin operam pelas funções admin_*.

-- ---------------------------------------------------------------------------
-- 1. Arquivos
-- ---------------------------------------------------------------------------

create table public.conhecimento (
  id              uuid primary key default gen_random_uuid(),
  loja_id         uuid not null references public.lojas (id) on delete cascade,
  -- pasta/sub/arquivo.md, só minúsculas, dígitos, _ e -.
  caminho         text not null check (caminho ~ '^([a-z0-9_-]+/)+[a-z0-9_-]+\.md$' and length(caminho) <= 200),
  conteudo        text not null default '' check (length(conteudo) <= 60000),
  nivel           text not null default 'profundo' check (nivel in ('basico', 'profundo', 'interno')),
  -- modelo: esqueleto intocado · ia: gerado da entrevista · admin/lojista:
  -- editado à mão. A geração por IA só sobrescreve modelo e ia.
  origem          text not null default 'modelo' check (origem in ('modelo', 'ia', 'admin', 'lojista')),
  atualizado_por  uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  unique (loja_id, caminho)
);

create trigger conhecimento_atualizado_em before update on public.conhecimento
  for each row execute function public.toca_atualizado_em();

alter table public.conhecimento enable row level security;

create policy "membros leem o conhecimento da loja" on public.conhecimento
  for select to authenticated
  using (loja_id in (select public.lojas_do_usuario()) and nivel <> 'interno');

revoke all on table public.conhecimento from anon, authenticated;
grant select on table public.conhecimento to authenticated;

-- Edição pela loja: só conteúdo, só arquivo básico, só dono e gestor.
create or replace function public.salvar_conhecimento_loja(p_id uuid, p_conteudo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loja uuid;
  v_nivel text;
begin
  select loja_id, nivel into v_loja, v_nivel from public.conhecimento where id = p_id;
  if v_loja is null or not public.tem_papel(v_loja, array['dono', 'gestor']) then
    raise exception 'Arquivo não encontrado.' using errcode = 'P0002';
  end if;
  if v_nivel <> 'basico' then
    raise exception 'Este arquivo é editado pela equipe ZLO.' using errcode = '42501';
  end if;

  update public.conhecimento
  set conteudo = left(coalesce(p_conteudo, ''), 60000), origem = 'lojista', atualizado_por = auth.uid()
  where id = p_id;
end;
$$;

revoke all on function public.salvar_conhecimento_loja(uuid, text) from public, anon;
grant execute on function public.salvar_conhecimento_loja(uuid, text) to authenticated;

-- Admin: todos os níveis.
create or replace function public.admin_conhecimento(p_loja uuid)
returns setof public.conhecimento
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  return query select * from public.conhecimento where loja_id = p_loja order by caminho;
end;
$$;

-- p_id nulo cria; senão altera (inclusive o caminho, para mover/renomear).
create or replace function public.admin_salvar_conhecimento(p_loja uuid, p_id uuid, p_caminho text, p_conteudo text, p_nivel text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.exigir_admin();

  if p_id is null then
    insert into public.conhecimento (loja_id, caminho, conteudo, nivel, origem, atualizado_por)
    values (p_loja, p_caminho, left(coalesce(p_conteudo, ''), 60000), p_nivel, 'admin', auth.uid())
    returning id into v_id;
  else
    update public.conhecimento
    set caminho = p_caminho, conteudo = left(coalesce(p_conteudo, ''), 60000), nivel = p_nivel,
        origem = 'admin', atualizado_por = auth.uid()
    where id = p_id and loja_id = p_loja
    returning id into v_id;
    if v_id is null then
      raise exception 'Arquivo não encontrado.' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.admin_apagar_conhecimento(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  delete from public.conhecimento where id = p_id;
end;
$$;

-- Grava vários arquivos de uma vez: o esqueleto de pastas (p_origem =
-- 'modelo', nunca sobrescreve) ou o resultado da IA (p_origem = 'ia',
-- sobrescreve só o que ninguém editou à mão). p_arquivos:
-- [{ "caminho": "...", "conteudo": "...", "nivel": "..." }]
create or replace function public.admin_preencher_conhecimento(p_loja uuid, p_arquivos jsonb, p_origem text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  perform public.exigir_admin();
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

revoke all on function public.admin_conhecimento(uuid) from public, anon;
revoke all on function public.admin_salvar_conhecimento(uuid, uuid, text, text, text) from public, anon;
revoke all on function public.admin_apagar_conhecimento(uuid) from public, anon;
revoke all on function public.admin_preencher_conhecimento(uuid, jsonb, text) from public, anon;
grant execute on function public.admin_conhecimento(uuid) to authenticated;
grant execute on function public.admin_salvar_conhecimento(uuid, uuid, text, text, text) to authenticated;
grant execute on function public.admin_apagar_conhecimento(uuid) to authenticated;
grant execute on function public.admin_preencher_conhecimento(uuid, jsonb, text) to authenticated;

-- A tela Memória antiga guardava cartões em `registros`. Eles viram um
-- arquivo básico, para nada se perder na troca de tela. Os registros ficam.
insert into public.conhecimento (loja_id, caminho, conteudo, nivel, origem, atualizado_por)
select loja_id, '01_contexto/notas_da_loja.md',
       '# Notas da loja' || E'\n\n' || string_agg('## ' || titulo || E'\n\n' || conteudo, E'\n\n' order by criado_em),
       'basico', 'lojista', null
from public.registros
where colecao = 'memoria'
group by loja_id
on conflict (loja_id, caminho) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Entrevista
-- ---------------------------------------------------------------------------

create table public.entrevistas (
  loja_id         uuid primary key references public.lojas (id) on delete cascade,
  -- { "<id da pergunta>": "resposta" }
  respostas       jsonb not null default '{}' check (jsonb_typeof(respostas) = 'object' and pg_column_size(respostas) <= 200000),
  -- pendente: ainda não enviada · enviada: aguardando a ZLO gerar · gerada
  status          text not null default 'pendente' check (status in ('pendente', 'enviada', 'gerada')),
  enviada_em      timestamptz,
  gerada_em       timestamptz,
  atualizado_por  uuid references auth.users (id) on delete set null,
  atualizado_em   timestamptz not null default now()
);

create trigger entrevistas_atualizado_em before update on public.entrevistas
  for each row execute function public.toca_atualizado_em();

alter table public.entrevistas enable row level security;

create policy "membros leem a entrevista da loja" on public.entrevistas
  for select to authenticated
  using (loja_id in (select public.lojas_do_usuario()));

revoke all on table public.entrevistas from anon, authenticated;
grant select on table public.entrevistas to authenticated;

-- Loja: salva rascunho a qualquer momento; p_enviar avisa a ZLO (volta para
-- 'enviada' mesmo depois de gerada, para sinalizar respostas novas).
create or replace function public.salvar_entrevista(p_loja uuid, p_respostas jsonb, p_enviar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel(p_loja, array['dono', 'gestor']) then
    raise exception 'Só o dono ou o gestor respondem a entrevista.' using errcode = '42501';
  end if;

  insert into public.entrevistas as e (loja_id, respostas, status, enviada_em, atualizado_por)
  values (p_loja, p_respostas, case when p_enviar then 'enviada' else 'pendente' end, case when p_enviar then now() end, auth.uid())
  on conflict (loja_id) do update
    set respostas = excluded.respostas,
        atualizado_por = excluded.atualizado_por,
        status = case when p_enviar then 'enviada' else e.status end,
        enviada_em = case when p_enviar then now() else e.enviada_em end;
end;
$$;

revoke all on function public.salvar_entrevista(uuid, jsonb, boolean) from public, anon;
grant execute on function public.salvar_entrevista(uuid, jsonb, boolean) to authenticated;

create or replace function public.admin_entrevista(p_loja uuid)
returns setof public.entrevistas
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  return query select * from public.entrevistas where loja_id = p_loja;
end;
$$;

-- Admin responde junto com o lojista: grava sem mudar o status.
create or replace function public.admin_salvar_entrevista(p_loja uuid, p_respostas jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  insert into public.entrevistas (loja_id, respostas, atualizado_por)
  values (p_loja, p_respostas, auth.uid())
  on conflict (loja_id) do update set respostas = excluded.respostas, atualizado_por = excluded.atualizado_por;
end;
$$;

create or replace function public.admin_marcar_entrevista_gerada(p_loja uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  update public.entrevistas set status = 'gerada', gerada_em = now() where loja_id = p_loja;
end;
$$;

revoke all on function public.admin_entrevista(uuid) from public, anon;
revoke all on function public.admin_salvar_entrevista(uuid, jsonb) from public, anon;
revoke all on function public.admin_marcar_entrevista_gerada(uuid) from public, anon;
grant execute on function public.admin_entrevista(uuid) to authenticated;
grant execute on function public.admin_salvar_entrevista(uuid, jsonb) to authenticated;
grant execute on function public.admin_marcar_entrevista_gerada(uuid) to authenticated;
