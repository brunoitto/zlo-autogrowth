-- A plataforma passa a chamar a OpenAI direto (src/lib/ia.ts e
-- src/lib/assistente.ts), com GPT-5.4 mini como modelo padrão. O ID continua
-- no formato fabricante/modelo; o código tira o prefixo antes de chamar.
-- Preços (US$/mi) conferidos em developers.openai.com/api/docs/pricing em
-- 25/09/2026. Modelo já cadastrado não é sobrescrito: o preço é do admin.

insert into public.modelos_ia (id, nome, preco_entrada, preco_saida) values
  ('openai/gpt-5.4-mini', 'GPT-5.4 mini', 0.75, 4.50),
  ('openai/gpt-5.4-nano', 'GPT-5.4 nano', 0.20, 1.25)
on conflict (id) do nothing;

alter table public.agentes alter column model set default 'openai/gpt-5.4-mini';
alter table public.lojas alter column modelo_assistente set default 'openai/gpt-5.4-mini';
