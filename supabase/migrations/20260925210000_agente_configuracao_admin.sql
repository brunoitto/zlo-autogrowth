-- O workspace só altera a ativação. A configuração completa continua pela
-- função admin_salvar_agente, SECURITY DEFINER com exigir_admin().
revoke update on table public.agentes from authenticated;
revoke update (nome, loja_nome, tom, instrucoes, saudacao, transferencia, horarios, ativo, atualizado_em)
  on table public.agentes from authenticated;
grant update (ativo) on table public.agentes to authenticated;

-- Mantém as policies de dono/gestor, o check de liberação e o trigger que
-- impede ativar um agente em loja suspensa. atualizado_em é gerido por trigger.
