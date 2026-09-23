-- Troca do provedor de IA padrão de OpenAI direto para OpenRouter
-- (src/lib/ia.ts). OpenRouter usa o mesmo schema de chat completions, mas
-- exige o nome do modelo prefixado com o fabricante (`openai/gpt-4o-mini`,
-- não `gpt-4o-mini`) — sem isso a chamada falha. Atualiza o default da
-- coluna e as linhas que ainda estão no valor antigo (nenhuma loja escolheu
-- outro modelo manualmente ainda, então é seguro reescrever por igualdade).

alter table public.agentes
  alter column provider set default 'openrouter',
  alter column model set default 'openai/gpt-4o-mini'
;
update public.agentes set provider = 'openrouter' where provider = 'openai'
;
update public.agentes set model = 'openai/gpt-4o-mini' where model = 'gpt-4o-mini'
;
