-- Quem pausou a IA numa conversa, e quando.
--
-- Preenchido só pelo trigger: pausa pelo painel (botão ou resposta) grava o
-- email de quem estava logado; pausa pelo webhook (vendedor respondeu no
-- celular da loja) roda sem usuário e grava 'whatsapp'. Pausas anteriores a
-- esta migration ficam com autor nulo. Devolver para a IA limpa os dois. O cliente não consegue forjar o autor: qualquer valor
-- enviado nestas colunas é descartado.

alter table public.contatos
  add column ia_pausada_em timestamptz,
  add column ia_pausada_por text;

-- Conversas já pausadas antes desta migration (antes do trigger, que
-- descartaria o valor): sem autor, com a hora da última alteração do contato.
update public.contatos set ia_pausada_em = atualizado_em where ia_pausada;

create function public.contatos_autor_pausa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ia_pausada and (tg_op = 'INSERT' or not old.ia_pausada) then
    new.ia_pausada_em := now();
    new.ia_pausada_por := case when (select auth.uid()) is null then 'whatsapp'
      else (select u.email from auth.users u where u.id = (select auth.uid())) end;
  elsif new.ia_pausada then
    new.ia_pausada_em := old.ia_pausada_em;
    new.ia_pausada_por := old.ia_pausada_por;
  else
    new.ia_pausada_em := null;
    new.ia_pausada_por := null;
  end if;
  return new;
end;
$$;

revoke all on function public.contatos_autor_pausa() from public, anon, authenticated;

create trigger contatos_autor_pausa
  before insert or update on public.contatos
  for each row execute function public.contatos_autor_pausa();
