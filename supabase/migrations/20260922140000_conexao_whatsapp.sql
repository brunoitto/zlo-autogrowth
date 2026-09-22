-- Conexão real do WhatsApp pela Evolution GO.
--
-- Contexto: a VPS com a Evolution é da ZLO e atende todas as lojas, uma
-- instância por loja. Portanto o endereço da VPS e a GLOBAL_API_KEY são
-- infraestrutura do servidor, não dado do lojista — `evolution_url` sai da
-- tabela e vira variável de ambiente.
--
-- A Evolution GO identifica a instância pelo token dela no header `apikey`.
-- Esse token é credencial: não fica no banco. O servidor o deriva por HMAC do
-- loja_id com um segredo de ambiente, então não há o que vazar daqui.

-- ---------------------------------------------------------------------------
-- 1. Colunas de estado da conexão
-- ---------------------------------------------------------------------------

alter table public.conexoes
  add column status text not null default 'desconectado'
    check (status in ('desconectado', 'aguardando_qr', 'conectado')),
  add column numero text not null default '',
  add column conectado_em timestamptz;

alter table public.conexoes drop column evolution_url;

-- O nome da instância deixa de ser digitado. Coluna gerada: o lojista não tem
-- como gravar aqui o nome da instância de outra loja para se pendurar na
-- sessão de WhatsApp dela. A expressão é a mesma que o servidor usa para
-- montar o nome ao falar com a Evolution.
alter table public.conexoes drop column instancia;

alter table public.conexoes
  add column instancia text
  generated always as ('zlo-' || replace(loja_id::text, '-', '')) stored;

-- ---------------------------------------------------------------------------
-- 2. Privilégio por coluna
-- ---------------------------------------------------------------------------

-- A policy de RLS decide quais linhas, não quais colunas. O UPDATE inteiro
-- estava liberado para dono e gestor; agora só as três colunas que a server
-- action escreve. `instancia` é gerada e `loja_id` é a chave — nenhuma das
-- duas deve aceitar escrita de cliente.
revoke update on table public.conexoes from authenticated;
grant update (status, numero, conectado_em, atualizado_em) on table public.conexoes to authenticated;
