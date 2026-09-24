-- E-mail no formulário de agendamento de demonstração.
--
-- A coluna aceita nulo porque os leads antigos entraram sem e-mail; a policy
-- de insert é que passa a exigi-lo em toda escrita nova.

alter table public.leads add column email text;

alter table public.leads
  add constraint leads_email_valido check (
    email is null or (length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  );

drop policy if exists "formulário público insere lead" on public.leads;

create policy "formulário público insere lead" on public.leads
  for insert to anon, authenticated
  with check (
    length(trim(nome)) between 2 and 120
    and length(trim(empresa)) between 2 and 120
    and telefone ~ '^[0-9]{10,15}$'
    and email is not null
    and length(email) <= 254
    and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and estoque in (
      'Até 20 veículos', '21 a 50 veículos', '51 a 100 veículos', 'Mais de 100 veículos'
    )
  );
