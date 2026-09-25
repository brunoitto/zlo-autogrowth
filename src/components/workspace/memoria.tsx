'use client';

import { useState } from 'react';
import { ClipboardList, Database, FolderTree } from 'lucide-react';
import { Entrevista } from '@/components/conhecimento/entrevista';
import { Explorador } from '@/components/conhecimento/explorador';
import type { ArquivoConhecimento, Entrevista as DadosEntrevista } from '@/lib/conhecimento';

type Aba = 'arquivos' | 'entrevista';

export function Memoria({ arquivos, entrevista, podeEditar }: { arquivos: ArquivoConhecimento[]; entrevista: DadosEntrevista; podeEditar: boolean }) {
  const pendente = entrevista.status === 'pendente';
  const [aba, setAba] = useState<Aba>(pendente && podeEditar && !arquivos.length ? 'entrevista' : 'arquivos');

  return <>
    <div className="ws-info">
      <Database size={18}/>
      <div>
        <strong>O que a Assistente ZLO sabe sobre a sua loja</strong>
        <p>{pendente
          ? 'Comece pela entrevista: com as suas respostas, a equipe ZLO monta as pastas e arquivos que a Assistente usa para responder sobre o seu negócio.'
          : 'Arquivos básicos (dados da loja, equipe, identidade visual) você edita aqui. Os demais são mantidos pela equipe ZLO — peça ajustes em Solicitações.'}</p>
      </div>
    </div>

    <div className="adm-filtros kb-abas" role="tablist" aria-label="Base de conhecimento">
      <button type="button" role="tab" aria-selected={aba === 'arquivos'} className={aba === 'arquivos' ? 'selected' : ''} onClick={() => setAba('arquivos')}><FolderTree size={15}/> Arquivos <small>{arquivos.length}</small></button>
      <button type="button" role="tab" aria-selected={aba === 'entrevista'} className={aba === 'entrevista' ? 'selected' : ''} onClick={() => setAba('entrevista')}><ClipboardList size={15}/> Entrevista {pendente && <small>pendente</small>}</button>
    </div>

    {aba === 'arquivos'
      ? <Explorador modo="loja" podeEditar={podeEditar} arquivos={arquivos}/>
      : <Entrevista modo="loja" podeEditar={podeEditar} inicial={entrevista}/>}
  </>;
}
