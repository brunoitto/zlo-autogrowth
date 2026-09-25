-- O agente em src/lib/ia.ts usa a API da OpenAI diretamente.
-- Corrige o metadado legado e o padrão de criação de novos agentes.
alter table public.agentes alter column provider set default 'openai';

update public.agentes
set provider = 'openai'
where provider = 'openrouter';
