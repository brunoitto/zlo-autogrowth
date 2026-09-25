'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Database, FileText, FolderTree, MessageCircle } from 'lucide-react';
import { Entrevista } from '@/components/conhecimento/entrevista';
import { EntrevistaChat } from '@/components/conhecimento/entrevista-chat';
import { Explorador } from '@/components/conhecimento/explorador';
import type { ArquivoConhecimento, Entrevista as DadosEntrevista } from '@/lib/conhecimento';

type Aba = 'arquivos' | 'entrevista' | 'respostas';

/** Depois de enviada, a base é gerada no servidor: recarrega o painel de
 * tempos em tempos até os arquivos aparecerem (o key do componente muda). */
const INTERVALO_ATUALIZACAO = 20_000;
const ATUALIZACOES_MAXIMAS = 12;

export function Memoria({ arquivos, entrevista, podeEditar }: { arquivos: ArquivoConhecimento[]; entrevista: DadosEntrevista; podeEditar: boolean }) {
  // Chat e formulário mexem nas mesmas respostas: o estado fica aqui para
  // um enxergar o que o outro gravou.
  const [dados, setDados] = useState(entrevista);
  const pendente = dados.status === 'pendente';
  const router = useRouter();

  useEffect(() => {
    if (dados.status !== 'enviada') return;
    let vezes = 0;
    const id = setInterval(() => { if (++vezes > ATUALIZACOES_MAXIMAS) clearInterval(id); else router.refresh(); }, INTERVALO_ATUALIZACAO);
    return () => clearInterval(id);
  }, [dados.status, router]);
  const [aba, setAba] = useState<Aba>(!arquivos.length || dados.status === 'enviada' ? 'entrevista' : 'arquivos');
  const abas: { id: Aba; rotulo: string; icone: typeof FolderTree; extra?: string }[] = [
    { id: 'arquivos', rotulo: 'Arquivos', icone: FolderTree, extra: String(arquivos.length) },
    { id: 'entrevista', rotulo: 'Entrevista', icone: MessageCircle, extra: pendente ? 'pendente' : undefined },
    { id: 'respostas', rotulo: 'Respostas', icone: FileText, extra: String(Object.keys(dados.respostas).length) },
  ];

  return <>
    <div className="ws-info">
      <Database size={18}/>
      <div>
        <strong>O que a Assistente ZLO sabe sobre a sua loja</strong>
        <p>{pendente
          ? 'Comece pela entrevista: a Assistente conversa com você e, com as suas respostas, monta as pastas e arquivos que ela usa para responder sobre o seu negócio.'
          : 'Arquivos básicos (dados da loja, equipe, identidade visual) você edita aqui. Os demais são mantidos pela equipe ZLO — peça ajustes em Solicitações.'}</p>
      </div>
    </div>

    <div className="adm-filtros kb-abas" role="tablist" aria-label="Base de conhecimento">
      {abas.map(({ id, rotulo, icone: Icone, extra }) => <button key={id} type="button" role="tab" aria-selected={aba === id} className={aba === id ? 'selected' : ''} onClick={() => setAba(id)}><Icone size={15}/> {rotulo} {extra && <small>{extra}</small>}</button>)}
    </div>

    {aba === 'arquivos' && <Explorador modo="loja" podeEditar={podeEditar} arquivos={arquivos}/>}
    {aba === 'entrevista' && <EntrevistaChat inicial={dados} podeEditar={podeEditar} onAtualizar={novo => setDados(d => ({ ...d, ...novo }))} onVerRespostas={() => setAba('respostas')}/>}
    {aba === 'respostas' && <Entrevista modo="loja" podeEditar={podeEditar} inicial={dados} onSalvo={(respostas, status) => setDados(d => ({ ...d, respostas, status }))}/>}
  </>;
}
