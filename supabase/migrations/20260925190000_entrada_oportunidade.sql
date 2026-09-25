-- Condições de entrada da oportunidade. Nulo significa ainda não informado.
alter table public.contatos
  add column tem_veiculo_troca boolean,
  add column veiculo_troca text not null default '',
  add column valor_entrada numeric(12,2),
  add constraint contatos_veiculo_troca_tamanho check (char_length(veiculo_troca) <= 160),
  add constraint contatos_valor_entrada_valido check (valor_entrada >= 0);

comment on column public.contatos.valor_entrada is 'Entrada em dinheiro, sem incluir o veículo na troca.';
