'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ClipboardList, FolderPlus, FolderTree, Loader2, MessageCircle, Sparkles } from 'lucide-react';
import { Entrevista } from '@/components/conhecimento/entrevista';
import { Bolha } from '@/components/conhecimento/entrevista-chat';
import { Explorador } from '@/components/conhecimento/explorador';
import { criarEstruturaAdmin, gerarBaseAdmin } from '@/lib/acoes/admin';
import { statusEntrevista, type ArquivoConhecimento, type Entrevista as DadosEntrevista } from '@/lib/conhecimento';

type Aba = 'arquivos' | 'entrevista' | 'conversa';

export function PainelConhecimento({ lojaId, arquivos, entrevista }: { lojaId: string; arquivos: ArquivoConhecimento[]; entrevista: DadosEntrevista }) {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>(entrevista.status === 'enviada' || !arquivos.length ? 'entrevista' : 'arquivos');
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const [acao, setAcao] = useState<'estrutura' | 'gerar' | null>(null);
  const [, iniciar] = useTransition();
  const respondidas = Object.keys(entrevista.respostas).length;

  function rodar(qual: 'estrutura' | 'gerar') {
    if (qual === 'gerar' && !confirm('Gerar os arquivos a partir da entrevista? Arquivos editados à mão (pela ZLO ou pela loja) não são sobrescritos.')) return;
    setRetorno(null);
    setAcao(qual);
    iniciar(async () => {
      const r = qual === 'gerar' ? await gerarBaseAdmin(lojaId) : await criarEstruturaAdmin(lojaId);
      setAcao(null);
      if (!r.ok) { setRetorno({ ok: false, texto: r.erro }); return; }
      setRetorno({ ok: true, texto: qual === 'gerar' ? `Base gerada: ${'gravados' in r ? r.gravados : 0} arquivos escritos pela IA. Revise antes de avisar a loja.` : 'Estrutura de pastas criada.' });
      setAba('arquivos');
      router.refresh();
    });
  }

  return <>
    <section className="ws-card adm-secao kb-status">
      <div className="ws-card-header">
        <div>
          <h2>Entrevista: {statusEntrevista[entrevista.status].toLowerCase()}</h2>
          <p>{respondidas ? `${respondidas} respostas.` : 'Nenhuma resposta ainda — a loja conversa com a IA em Memória › Entrevista, ou você preenche as respostas aqui junto com ela.'} {arquivos.length} arquivos na base.</p>
        </div>
        <div className="kb-acoes">
          <button type="button" className="ws-button secondary" disabled={acao !== null} onClick={() => rodar('estrutura')}>{acao === 'estrutura' ? <Loader2 size={15} className="ws-girando"/> : <FolderPlus size={15}/>} Criar pastas</button>
          <button type="button" className="ws-button" disabled={acao !== null || !respondidas} onClick={() => rodar('gerar')}>{acao === 'gerar' ? <Loader2 size={15} className="ws-girando"/> : <Sparkles size={15}/>} {acao === 'gerar' ? 'Gerando…' : 'Gerar arquivos com IA'}</button>
        </div>
      </div>
      {retorno && <p className={retorno.ok ? 'adm-ok kb-ok' : 'ws-erro'} role={retorno.ok ? 'status' : 'alert'}>{retorno.texto}</p>}
    </section>

    <div className="adm-filtros kb-abas" role="tablist" aria-label="Base de conhecimento">
      <button type="button" role="tab" aria-selected={aba === 'arquivos'} className={aba === 'arquivos' ? 'selected' : ''} onClick={() => setAba('arquivos')}><FolderTree size={15}/> Arquivos <small>{arquivos.length}</small></button>
      <button type="button" role="tab" aria-selected={aba === 'entrevista'} className={aba === 'entrevista' ? 'selected' : ''} onClick={() => setAba('entrevista')}><ClipboardList size={15}/> Respostas <small>{respondidas}</small></button>
      <button type="button" role="tab" aria-selected={aba === 'conversa'} className={aba === 'conversa' ? 'selected' : ''} onClick={() => setAba('conversa')}><MessageCircle size={15}/> Conversa com a IA <small>{entrevista.conversa.length}</small></button>
    </div>

    {aba === 'arquivos' && <Explorador key={arquivos.map(a => a.id + a.atualizado_em).join()} modo="admin" lojaId={lojaId} arquivos={arquivos}/>}
    {aba === 'entrevista' && <Entrevista key={entrevista.status} modo="admin" lojaId={lojaId} inicial={entrevista}/>}
    {aba === 'conversa' && <section className="ws-card kb-chat">
      <div className="kb-chat-log kb-chat-leitura">
        {entrevista.conversa.length
          ? entrevista.conversa.map((t, i) => <Bolha key={i} turno={t}/>)
          : <p className="ws-hint">A loja ainda não conversou com a IA.</p>}
      </div>
    </section>}
  </>;
}
