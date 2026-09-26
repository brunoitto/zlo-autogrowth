export const navigation = [
  { label: 'WORKSPACE', items: [{ id: 'inicio', label: 'Início', icon: 'home' }, { id: 'memoria', label: 'Memória', icon: 'database' }, { id: 'assistente', label: 'Assistente ZLO', icon: 'sparkles' }, { id: 'assistente-whatsapp', label: 'Assistente no WhatsApp', icon: 'phone' }, { id: 'agentes', label: 'Agentes de IA', icon: 'bot' }] },
  { label: 'OPERAÇÃO', items: [{ id: 'atendimento', label: 'Atendimento', icon: 'message' }, { id: 'pipeline', label: 'Pipeline CRM', icon: 'kanban' }, { id: 'contatos', label: 'Contatos', icon: 'users' }, { id: 'estoque', label: 'Estoque', icon: 'car' }, { id: 'fipe', label: 'Tabela FIPE', icon: 'tag' }, { id: 'agenda', label: 'Agenda', icon: 'calendar' }, { id: 'configuracoes', label: 'Configurações', icon: 'settings' }] },
  { label: 'MARKETING', items: [{ id: 'ads', label: 'Ads', icon: 'chart' }, { id: 'planejador', label: 'Planejador social', icon: 'send' }, { id: 'calendario', label: 'Calendário', icon: 'calendar' }] },
  { label: 'GESTÃO', items: [{ id: 'conexoes', label: 'Conexões', icon: 'plug' }, { id: 'equipes', label: 'Equipes', icon: 'team' }, { id: 'solicitacoes', label: 'Solicitações', icon: 'inbox' }, { id: 'plano', label: 'Plano e uso', icon: 'chart' }] },
];
export const stages = ['Novo lead', 'Em atendimento', 'Qualificado', 'Visita agendada', 'Negociação', 'Venda concluída', 'Perdido'];
import type { Tables } from '@/lib/supabase/types';
import type { ArquivoConhecimento, Entrevista } from '@/lib/conhecimento';

export type Contact = { hasTradeIn?: boolean | null; tradeInVehicle?: string; downPayment?: number | null; id: string; name: string; phone: string; vehicle: string; value: number; source: string; stage: string; owner: string; notes: string; iaPaused: boolean; iaPausedAt?: string | null; iaPausedBy?: string | null };
export type MessageType = 'texto' | 'audio' | 'imagem' | 'video' | 'documento' | 'figurinha' | 'localizacao' | 'contato' | 'outro';
/** status: 'pendente' = aguardando a IA; 'falhou' = não enviada (loja) ou IA desistiu (cliente).
 * delivery: recibo do WhatsApp do cliente; ausente = só enviada. */
export type Message = { id: string; contactId: string; author: 'cliente' | 'loja' | 'agente'; content: string; type: MessageType; status: string; delivery?: 'entregue' | 'lida'; at: string };
export type Entry = { id: string; title: string; content: string; date: string; type: string };
export type Agent = { activationChangedAt?: string | null; name: string; store: string; tone: string; instructions: string; greeting: string; handoff: string; hours: string; enabled: boolean; released: boolean };
export const vehicleStatus = { disponivel: 'Disponível', reservado: 'Reservado', vendido: 'Vendido' } as const;
export type VehicleStatus = keyof typeof vehicleStatus;
export const fuels = ['Flex', 'Gasolina', 'Etanol', 'Diesel', 'Híbrido', 'Elétrico', 'GNV'];
export const transmissions = ['Automático', 'Manual', 'CVT', 'Automatizado'];
export type Vehicle = { id: string; brand: string; model: string; version: string; yearMade: number; yearModel: number; km: number; price: number; color: string; fuel: string; transmission: string; plate: string; status: VehicleStatus; description: string; photos: string[] };
export const MAX_FOTOS = 12;
/** Bucket público: a URL é montada direto, sem ida ao servidor. */
export const fotoUrl = (caminho: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/veiculos/${caminho.split('/').map(encodeURIComponent).join('/')}`;
/** Número autorizado a conversar com a assistente pelo WhatsApp. canEdit: pode cadastrar e alterar dados, não só consultar. */
export type AssistantNumber = { id: string; name: string; phone: string; canEdit: boolean };
/** Pedido da loja para a equipe da ZLO, respondido em até 48h. */
export type Solicitacao = { id: string; category: string; title: string; description: string; priority: 'normal' | 'urgente'; status: string; answer: string; deadline: string; createdAt: string; doneAt: string | null };
export const categoriasSolicitacao: Record<string, string> = { agente_ia: 'Agente de IA', site: 'Site', trafego: 'Tráfego pago', social: 'Social media', criativos: 'Criativos', sistema: 'Sistema / painel', outro: 'Outro' };
export const statusSolicitacao: Record<string, string> = { aberta: 'Aberta', em_andamento: 'Em andamento', concluida: 'Concluída', cancelada: 'Cancelada' };
export type Conexao = { instance: string; status: 'desconectado' | 'aguardando_qr' | 'conectado'; numero: string };
export type State = { lojaId: string; role: string; knowledge: ArquivoConhecimento[]; interview: Entrevista; assistantNumbers: AssistantNumber[]; requests: Solicitacao[]; contacts: Contact[]; vehicles: Vehicle[]; memories: Entry[]; events: Entry[]; posts: Entry[]; team: Entry[]; messages: Record<string, Message[]>; agent: Agent; settings: { store: string; email: string; timezone: string }; evolution: Conexao };
export const initialState: State = {
  lojaId: '',
  role: '',
  assistantNumbers: [],
  knowledge: [],
  interview: { respostas: {}, conversa: [], status: 'pendente', enviada_em: null, gerada_em: null },
  requests: [],
  vehicles: [],
  contacts: [
    { id: '1', name: 'Marcos Costa', phone: '(11) 99999-0101', vehicle: 'Jeep Compass 2023', value: 148900, source: 'Meta Ads', stage: stages[0], owner: 'Pedro', iaPaused: false, notes: 'Busca SUV para a família. Tem veículo na troca.' },
    { id: '2', name: 'Ana Souza', phone: '(11) 99999-0102', vehicle: 'Volkswagen T-Cross 2024', value: 129900, source: 'Instagram', stage: stages[1], owner: 'Juliana', iaPaused: false, notes: 'Prefere atendimento no período da tarde.' },
    { id: '3', name: 'Rafael Alves', phone: '(11) 99999-0103', vehicle: 'Toyota Corolla 2022', value: 119900, source: 'WhatsApp', stage: stages[2], owner: 'Pedro', iaPaused: false, notes: 'Interessado em financiamento.' },
    { id: '4', name: 'Lucas Freitas', phone: '(11) 99999-0104', vehicle: 'Chevrolet S10 2023', value: 209900, source: 'Meta Ads', stage: stages[3], owner: 'Juliana', iaPaused: false, notes: 'Confirmar test-drive antes da visita.' },
    { id: '5', name: 'João Pedro', phone: '(11) 99999-0105', vehicle: 'Honda HR-V 2023', value: 154900, source: 'WhatsApp', stage: stages[4], owner: 'Pedro', iaPaused: false, notes: 'Aguardando avaliação do veículo de troca.' },
    { id: '6', name: 'Carla Mendes', phone: '(11) 99999-0106', vehicle: 'Fiat Pulse 2023', value: 99900, source: 'Instagram', stage: stages[5], owner: 'Juliana', iaPaused: false, notes: 'Venda demonstrativa concluída.' },
  ],
  memories: [{ id: 'm1', title: 'Sobre a loja', content: 'Atendemos clientes interessados em veículos seminovos. Confirme disponibilidade, valores e condições com a equipe comercial.', date: '', type: 'Empresa' }, { id: 'm2', title: 'Diretrizes de atendimento', content: 'Pergunte o nome, o veículo de interesse e se há um carro na troca. Nunca prometa aprovação de crédito ou descontos sem confirmação.', date: '', type: 'Atendimento' }],
  events: [], posts: [], team: [{ id: 't1', title: 'Pedro', content: 'pedro@example.com', date: '', type: 'Vendedor' }, { id: 't2', title: 'Juliana', content: 'juliana@example.com', date: '', type: 'Gestor' }], messages: {},
  agent: { name: 'ZLO Assist', store: 'Minha loja', tone: 'Consultivo e acolhedor', greeting: 'Olá! Sou o assistente virtual da loja. Como posso ajudar você a encontrar seu próximo carro?', instructions: 'Qualifique o interesse pelo veículo, orçamento e possibilidade de troca. Consulte a memória da loja. Não invente preços, estoque ou condições de financiamento.', handoff: 'Transferir quando o cliente solicitar uma pessoa, negociar valores ou apresentar uma reclamação.', hours: '24 horas', enabled: false, released: false },
  settings: { store: 'Minha loja', email: '', timezone: 'America/Sao_Paulo' }, evolution: { instance: '', status: 'desconectado', numero: '' },
};
export const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

const TIPOS: MessageType[] = ['texto', 'audio', 'imagem', 'video', 'documento', 'figurinha', 'localizacao', 'contato', 'outro'];

/** Linha do banco → formato da tela. Usado no carregamento do servidor e nos
 * eventos do Realtime, que trazem a linha crua. */
export const paraContato = (c: Tables<'contatos'>): Contact => ({
  id: c.id, name: c.nome, phone: c.telefone, vehicle: c.veiculo, value: Number(c.valor), source: c.origem,
  stage: c.etapa, owner: c.responsavel, notes: c.notas, iaPaused: c.ia_pausada, iaPausedAt: c.ia_pausada_em ?? null, iaPausedBy: c.ia_pausada_por ?? null,
  hasTradeIn: c.tem_veiculo_troca ?? null, tradeInVehicle: c.veiculo_troca ?? '', downPayment: c.valor_entrada == null ? null : Number(c.valor_entrada),
});

export const paraMensagem = (m: Pick<Tables<'mensagens'>, 'id' | 'contato_id' | 'autor' | 'conteudo' | 'tipo' | 'status' | 'criada_em'> & { entrega?: string | null }): Message => ({
  id: m.id, contactId: m.contato_id,
  author: m.autor === 'cliente' || m.autor === 'agente' ? m.autor : 'loja',
  content: m.conteudo, type: TIPOS.includes(m.tipo as MessageType) ? m.tipo as MessageType : 'outro',
  status: m.status, at: m.criada_em,
  ...(m.entrega === 'entregue' || m.entrega === 'lida' ? { delivery: m.entrega } : {}),
});

export const paraSolicitacao = (s: Tables<'solicitacoes'>): Solicitacao => ({
  id: s.id, category: s.categoria, title: s.titulo, description: s.descricao,
  priority: s.prioridade === 'urgente' ? 'urgente' : 'normal', status: s.status, answer: s.resposta,
  deadline: s.prazo, createdAt: s.criado_em, doneAt: s.concluida_em,
});
