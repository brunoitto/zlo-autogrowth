-- Estoque de veículos da loja.
--
-- Mesmo modelo de isolamento de `contatos`: toda linha carrega loja_id e o
-- RLS restringe leitura e escrita à loja da sessão. Qualquer membro da loja
-- cadastra e atualiza veículos — em loja pequena quem atende também dá
-- entrada no carro.
--
-- O agente de atendimento (webhook na VPS, service_role) pode ler esta tabela
-- direto para responder sobre disponibilidade e preço.
--
-- Fotos ficam no Supabase Storage, bucket `veiculos`, no caminho
-- `<loja_id>/<veiculo_id>/<arquivo>`. A coluna `fotos` guarda esses caminhos
-- em ordem; a primeira é a capa.

-- Garante que todo caminho gravado aponta para a pasta da própria loja e do
-- próprio veículo. Sem isto, uma loja poderia "adotar" no anúncio dela a foto
-- de outra loja só gravando o caminho.
create or replace function public.fotos_do_veiculo(p_loja uuid, p_veiculo uuid, p_fotos text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(
    f like p_loja::text || '/' || p_veiculo::text || '/%'
    and f !~ '(^|/)\.\.(/|$)'
    and length(f) <= 200
  ), true)
  from unnest(p_fotos) as f;
$$;

create table public.veiculos (
  id              uuid primary key default gen_random_uuid(),
  loja_id         uuid not null references public.lojas (id) on delete cascade,
  marca           text not null check (length(trim(marca)) between 1 and 60),
  modelo          text not null check (length(trim(modelo)) between 1 and 80),
  versao          text not null default '' check (length(versao) <= 120),
  ano_fabricacao  integer not null check (ano_fabricacao between 1950 and 2100),
  -- Ano-modelo é o de fabricação ou o seguinte, nunca outro.
  ano_modelo      integer not null check (ano_modelo between 1950 and 2101),
  km              integer not null default 0 check (km between 0 and 3000000),
  preco           numeric(12,2) not null default 0 check (preco >= 0),
  cor             text not null default '' check (length(cor) <= 40),
  combustivel     text not null default 'Flex' check (combustivel in (
                    'Flex', 'Gasolina', 'Etanol', 'Diesel', 'Híbrido', 'Elétrico', 'GNV')),
  cambio          text not null default 'Automático' check (cambio in (
                    'Automático', 'Manual', 'CVT', 'Automatizado')),
  placa           text not null default '' check (placa = '' or placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  status          text not null default 'disponivel' check (status in ('disponivel', 'reservado', 'vendido')),
  descricao       text not null default '' check (length(descricao) <= 4000),
  fotos           text[] not null default '{}' check (cardinality(fotos) <= 12),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  constraint veiculos_ano_modelo check (ano_modelo in (ano_fabricacao, ano_fabricacao + 1)),
  constraint veiculos_fotos_da_loja check (public.fotos_do_veiculo(loja_id, id, fotos))
);

create index veiculos_loja_status on public.veiculos (loja_id, status);

-- A mesma placa não entra duas vezes no estoque da mesma loja. Placa vazia é
-- permitida (carro recém-chegado, ainda sem documento na mão).
create unique index veiculos_loja_placa on public.veiculos (loja_id, placa) where placa <> '';

alter table public.veiculos enable row level security;

create policy "acesso da loja" on public.veiculos
  for all to authenticated
  using (loja_id in (select public.lojas_do_usuario()))
  with check (loja_id in (select public.lojas_do_usuario()));

revoke all on table public.veiculos from anon;

create trigger veiculos_atualizado_em before update on public.veiculos
  for each row execute function public.toca_atualizado_em();

-- ---------------------------------------------------------------------------
-- Storage: fotos dos veículos
-- ---------------------------------------------------------------------------

-- Leitura pública: a foto vai para o WhatsApp do cliente (a Evolution envia
-- por URL) e, no futuro, para vitrine. O caminho leva dois UUIDs aleatórios,
-- então não dá para adivinhar a foto de outro carro; e sem policy de SELECT
-- para anon, ninguém lista o bucket.
-- Limites valem no servidor do Storage, não só no navegador.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('veiculos', 'veiculos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Escrita só na pasta da própria loja: o primeiro segmento do caminho tem de
-- ser uma loja do usuário. Comparação em texto de propósito — um cast para
-- uuid de um caminho malformado abortaria a query em vez de só negar.
create policy "loja envia fotos do estoque" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'veiculos'
    and (storage.foldername(name))[1] in (select l::text from public.lojas_do_usuario() l)
  );

create policy "loja lista fotos do estoque" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'veiculos'
    and (storage.foldername(name))[1] in (select l::text from public.lojas_do_usuario() l)
  );

create policy "loja apaga fotos do estoque" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'veiculos'
    and (storage.foldername(name))[1] in (select l::text from public.lojas_do_usuario() l)
  );
