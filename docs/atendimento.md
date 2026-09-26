# Atendimento

- `/dashboard/atendimento`: contatos e mensagens da loja autenticada, com a conexão e a IA existentes. A ficha mostra interesse no veículo, entrada, troca e observações.
- `/admin/atendimento`: interessados no sistema, marketing e serviços da ZLO. Usa `atendimento_zlo_conversas` e `atendimento_zlo_mensagens`, vinculadas ao CRM de `leads`. Não consulta conversas dos lojistas.

## Ativação da caixa comercial

1. Aplicar `supabase/migrations/20260926180000_atendimento_comercial_zlo.sql` depois das migrações anteriores, incluindo a qualificação de leads.
2. Publicar a aplicação com o webhook atualizado.
3. Em `/admin/atendimento`, clicar em **Conectar WhatsApp** e parear o número comercial da ZLO. Apenas admin/big_boss pode parear; subadmin pode atender.

Usa as configurações Evolution e Supabase já existentes no servidor, incluindo a service role e a URL/segredo do webhook. A instância comercial tem o namespace reservado `comercial-zlo` (nome Evolution `zlo-comercialzlo`), que não coincide com os UUIDs das lojas. Não parear o número de um lojista nesta caixa.

Uma conversa comercial é criada apenas após uma mensagem recebida. O webhook procura o lead pelo telefone normalizado, vincula ao CRM existente ou cria um lead novo com empresa não informada. Leads do formulário, sem mensagem recebida, não aparecem. Grupos, status e eventos sem mensagem são ignorados. A função transacional deduplica eventos pelo ID externo e reconhece ecos de envios do painel.

O admin atualiza o histórico a cada 10 segundos e depois de enviar. O lojista mantém a atualização por Realtime. O carregamento segue o limite existente de 3.000 mensagens recentes. Mensagens de mídia mostram tipo e legenda; reprodução/download de mídia não faz parte desta alteração. Histórico anterior ao pareamento não é importado automaticamente.

## Verificação

- `node scripts/testar-atendimento.mjs`: autenticação do webhook, separação comercial/lojistas, grupos, eco, JID alternativo e falha de gravação.
- `npm run lint` e `npm run build`.
- Após ativar, testar com um número de teste: mensagem recebida na ZLO, resposta no painel, eco sem duplicação e independência de uma conversa de lojista.

A migração e o fluxo com um número real precisam de validação no ambiente de destino; os testes locais não enviam mensagens externas.

## Responsável e assinatura das respostas

No painel do lojista, a lista usa os nomes cadastrados em **Equipes**. Na caixa comercial do admin, use **Equipe de atendimento** para cadastrar os atendentes da ZLO (admin/big_boss). Esse cadastro não cria contas de acesso. Antes de usar o cadastro comercial, aplicar também `supabase/migrations/20260926190000_equipe_atendimento_zlo.sql`.

A ficha da conversa permite escolher ou remover o responsável por uma lista. Somente nomes cadastrados e ativos podem assinar respostas. Um atendente removido continua no histórico, mas precisa ser substituído para novos envios. As listas de loja e da ZLO são independentes.

As respostas manuais enviadas pelo painel recebem `*Nome do responsável:*` na primeira linha, seguido da mensagem. O servidor obtém o nome salvo, valida a equipe e grava/envia exatamente o mesmo texto. No histórico, essa primeira linha aparece em negrito. Mensagens automáticas da IA e mensagens enviadas diretamente pelo celular não recebem essa assinatura pelo sistema.

Verificação adicional: `node scripts/testar-assinatura-atendimento.mjs`. A validação do navegador cobriu seleção, falha de atribuição, bloqueio sem responsável, assinatura, preservação do rascunho e celular, sem envio externo.
