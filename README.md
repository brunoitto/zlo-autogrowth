# ZLO | AutoGrowth

Landing page em português, construída em Next.js App Router, TypeScript, Tailwind CSS 4 e Lucide. Requer Node.js 20.9 ou superior.

## Desenvolvimento

```sh
npm install
npm run dev
```

Acesse http://localhost:3000.

## Verificação e produção

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

## Organização

- `src/app/page.tsx`: composição das seções.
- `src/app/globals.css`: identidade visual e layouts responsivos.
- `src/components/ui.tsx`: elementos compartilhados.
- `src/components/dashboard.tsx`: interfaces ilustrativas de aquisição e dashboard.
- `src/components/interactive.tsx`: menu mobile, perguntas do assistente e formulário.
- `src/lib/leads.ts`: gravação do lead da landing page.
- `src/lib/supabase/`: clientes de servidor e navegador, e os tipos gerados do banco.
- `src/lib/sessao.ts`: sessão, loja atual e a guarda `exigirLoja`.
- `src/lib/dados.ts`: leitura do workspace a partir do banco.
- `src/lib/acoes/`: Server Actions de autenticação e de escrita do workspace.
- `src/proxy.ts`: renovação de sessão e redirecionamento de rotas protegidas.
- `supabase/migrations/`: schema multi-tenant e policies de RLS.
- `src/app/privacidade/page.tsx`: aviso sobre o comportamento desta demonstração.

## Integrações futuras

O formulário de diagnóstico grava na tabela `leads`, que aceita inserção anônima e não permite leitura pelo cliente. Falta proteção contra abuso (rate limit) e uma tela autenticada para o time consultar os leads. Atualize o aviso de privacidade antes de divulgar o formulário.

Os CTAs direcionam ao formulário local. Nenhum telefone comercial foi inventado. Configure um canal real antes de habilitar links externos de WhatsApp. Não há analytics ou pixels instalados.

As métricas do painel são calculadas a partir dos dados reais da loja no banco. IA comercial e assistente de gestão estão identificados como visão de produto. Imagem da picape é uma ilustração SVG local, sem dependências externas.

## Workspace AutoGrowth

O painel está em **`/dashboard`**, com acesso pelo menu do site. A landing page existente permanece em `/`.

- Início com métricas calculadas a partir do CRM local.
- Memória com inclusão e remoção de registros de conhecimento.
- Assistente ZLO demonstrativo, com respostas predefinidas baseadas nos registros locais.
- Agente de IA: nome, loja, tom de voz, horários desejados, saudação, instruções e transferência humana; prévia da saudação e regras.
- Atendimento com seleção e busca de contatos e notas locais, sem envio externo.
- Pipeline com sete etapas, inclusão, edição, exclusão e movimentação por arrastar ou seletor acessível.
- Contatos com busca, responsável, origem, veículo e valor.
- Estoque de veículos (tabela `veiculos`, isolada por loja): marca, modelo, versão, ano, km, preço, combustível, câmbio, cor, placa e status (disponível, reservado, vendido), com busca e filtro. Os veículos disponíveis aparecem como sugestão no campo "Veículo de interesse" das oportunidades.
- Agenda comercial e calendário editorial navegáveis; cadastro e exclusão de registros.
- Planejador social com conteúdo e mudança de status.
- Configurações e exportação JSON dos dados locais.
- Conexões com referência da instância Evolution Go e requisitos para Instagram e Meta Ads.
- Cadastro local da equipe e contadores de uso.

### Persistência e dados

Os dados do workspace ficam no **Supabase** (Postgres gerenciado, região São Paulo), não mais no `localStorage`. Cada loja é um tenant isolado:

- `lojas` é o tenant. Toda linha de dado carrega `loja_id`.
- `membros` liga um usuário do Supabase Auth a uma loja. Um usuário pertence a uma loja só.
- O isolamento é imposto por **Row Level Security no banco**, não pela aplicação. Uma consulta sem filtro não devolve linhas de outra loja — a garantia não depende de nenhum `WHERE` no código.
- A criação de loja passa pela função `criar_loja`, que cria loja, associação e registros padrão numa transação. Não existe policy de `INSERT` em `membros`: sem isso, um usuário poderia se inserir na loja de outro e ler tudo dela.
- As chaves em `.env.local` são públicas por design (`NEXT_PUBLIC_*`). A chave `service_role` **não** fica no projeto: ela ignora o RLS e daria acesso a todas as lojas.

Rodar `npm run testar:isolamento` prova isso contra o banco real: cria duas contas, tenta invadir uma pela outra em onze caminhos diferentes e apaga tudo no fim.

O fluxo é `/criar-conta` → `/criar-loja` → `/dashboard`. Sessão renovada em `src/proxy.ts` (o `middleware` foi renomeado para `proxy` no Next 16). O redirecionamento ali é conveniência; quem protege os dados é o RLS mais a checagem de sessão em cada página.

Ainda não implementado: isolamento por papel dentro da loja (`dono`/`gestor`/`atendente` existem no schema mas não mudam permissões), convites por e-mail, cobranças, modelo de IA, envio de WhatsApp e publicação nas redes. O agente permanece como rascunho. A agenda usa o fuso local do navegador; a preferência de fuso ainda não altera os horários.

Ponto conhecido: apagar um usuário no Supabase remove a linha em `membros`, mas deixa a loja órfã — sem membros, ninguém mais a enxerga via RLS. Os dados continuam lá e são recuperáveis por um administrador. Isso é proposital: excluir um usuário não deveria apagar silenciosamente a operação inteira de uma concessionária.

### Integração de produção a implementar

1. ~~Autenticação, workspaces por loja e banco de dados com autorização no servidor.~~ Feito: Supabase Auth, tenant por `loja_id` e RLS. Falta o controle por papel dentro da loja e os convites de equipe.
2. Confirmar URL, versão, contrato de API e instância da **Evolution Go** hospedada na VPS. Não se assume compatibilidade automática com outra distribuição Evolution. Implementar adaptador no servidor, segredos por ambiente, status real, QR Code e webhook autenticado com deduplicação de eventos. A tabela `conexoes` hoje guarda apenas URL e nome da instância — nenhuma credencial.
3. Conectar provedor de IA, memória por loja, contexto de conversas e regras de transferência humana. Implementar envio por uma fila, tentativas controladas e registro de falhas. Somente ativar o agente com a conexão validada.
4. Implementar OAuth Meta, callbacks e permissões adequadas para Instagram e Meta Ads, tokens no servidor e sincronização dos dados.
5. Implementar agendamentos, convites e plano/uso com dados reais antes de habilitar essas ações externas.

### Painel administrativo (`/admin`)

Exclusivo da equipe ZLO. Mostra clientes ativos, dados de cada loja, gasto de IA (Assistente ZLO e agente de atendimento) e permite configurar e liberar o agente de cada loja.

- Quem não é admin recebe 404. Sem login, vai para `/entrar`.
- Admin é cadastrado só por SQL, no painel do Supabase:
  ```sql
  insert into public.admins (user_id)
  select id from auth.users where email = 'pessoa@grupozlo.com';
  ```
- O acesso passa por funções `admin_*` (`SECURITY DEFINER`) que checam `eh_admin()` no banco. Não há policy de RLS "admin lê tudo": o workspace consulta tabelas sem filtro e um admin que também fosse membro de loja veria dados de todas.
- **Liberação do agente:** o lojista só ativa o agente depois que a ZLO libera (`agentes.liberado`). Modelo e limite mensal de gasto são definidos só pelo admin. Loja suspensa não tem agente ativo — o banco recusa.
- **Consumo de IA:** o custo é calculado no banco pela tabela `modelos_ia` (IDs do OpenRouter, editável em `/admin/modelos`) e gravado na hora; mudar preço não reescreve o histórico.
  - Assistente ZLO (com sessão de usuário): `supabase.rpc('registrar_uso_ia', { p_origem: 'assistente', p_modelo, p_tokens_entrada, p_tokens_saida })`.
  - Agente de atendimento (webhook na VPS, `service_role`): antes de chamar o modelo, `agente_pode_responder(p_loja)` diz se pode responder (ativo, liberado, loja ativa, abaixo do limite mensal) e devolve modelo e temperatura; depois da resposta, `registrar_uso_ia_servidor(p_loja, 'agente', p_modelo, prompt_tokens, completion_tokens)`. As duas só aceitam `service_role`.

### Banco de dados

```sh
supabase link --project-ref gdwswgrdowdzwqlyltkq   # uma vez
supabase db push                                   # aplica as migrations
supabase gen types typescript --linked > src/lib/supabase/types.ts
npm run testar:isolamento                          # prova o isolamento entre lojas
```

As migrations ficam em `supabase/migrations/`. Copie `.env.example` para `.env.local` e preencha com as chaves do projeto (`supabase projects api-keys`).

Rotas inválidas sob `/dashboard` retornam 404. A interface utiliza CSS próprio com prefixo `ws-`, mantendo os estilos do site isolados.
