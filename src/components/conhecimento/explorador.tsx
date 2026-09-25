'use client';

import { useMemo, useState, useTransition } from 'react';
import { Check, ChevronDown, ChevronRight, FileText, Folder, FolderOpen, Loader2, Lock, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { apagarArquivoAdmin, salvarArquivoAdmin } from '@/lib/acoes/admin';
import { salvarArquivoLoja } from '@/lib/acoes/conhecimento';
import { caminhoValido, niveis, nomeDe, pastaDe, pastas, type ArquivoConhecimento, type Nivel } from '@/lib/conhecimento';
import { Markdown } from './markdown';

type Props =
  | { modo: 'admin'; lojaId: string; arquivos: ArquivoConhecimento[] }
  | { modo: 'loja'; podeEditar: boolean; arquivos: ArquivoConhecimento[] };

type Rascunho = { id: string | null; caminho: string; conteudo: string; nivel: Nivel };

const origens: Record<string, string> = { modelo: 'Esqueleto', ia: 'Gerado por IA', admin: 'Editado pela ZLO', lojista: 'Editado pela loja' };
const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const topo = (caminho: string) => caminho.split('/')[0];

export function Explorador(props: Props) {
  const admin = props.modo === 'admin';
  const [arquivos, setArquivos] = useState(props.arquivos);
  const [selecionado, setSelecionado] = useState<string | null>(() => props.arquivos.find(a => a.caminho === '00_memory/resumo.md')?.id ?? props.arquivos[0]?.id ?? null);
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set(['00_memory', '01_contexto']));
  const [busca, setBusca] = useState('');
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, iniciar] = useTransition();

  const termo = busca.trim().toLowerCase();
  const visiveis = termo ? arquivos.filter(a => a.caminho.includes(termo) || a.conteudo.toLowerCase().includes(termo)) : arquivos;

  // Pastas padrão sempre aparecem (mesmo vazias); pastas criadas pelo admin
  // entram no fim, pela ordem do nome.
  const grupos = useMemo(() => {
    const extras = [...new Set(arquivos.map(a => topo(a.caminho)))].filter(p => !pastas.some(x => x.id === p)).sort();
    return [...pastas, ...extras.map(id => ({ id, nome: id, descricao: 'Pasta criada pela equipe ZLO.' }))];
  }, [arquivos]);

  const atual = arquivos.find(a => a.id === selecionado) ?? null;
  const podeEditar = (a: ArquivoConhecimento) => admin || (props.modo === 'loja' && props.podeEditar && a.nivel === 'basico');

  function alternar(pasta: string) {
    setAbertas(prev => { const n = new Set(prev); if (n.has(pasta)) n.delete(pasta); else n.add(pasta); return n; });
  }

  function abrir(a: ArquivoConhecimento) {
    if (rascunho && !confirm('Descartar as alterações não salvas?')) return;
    setRascunho(null); setErro(''); setSelecionado(a.id);
  }

  function novo() {
    if (rascunho && !confirm('Descartar as alterações não salvas?')) return;
    const pasta = atual ? pastaDe(atual.caminho) : '00_memory';
    setErro('');
    setRascunho({ id: null, caminho: `${pasta}/novo_arquivo.md`, conteudo: '# Título\n\n', nivel: 'profundo' });
  }

  function salvar() {
    if (!rascunho) return;
    const r = rascunho;
    setErro('');
    iniciar(async () => {
      if (props.modo === 'admin') {
        const caminho = r.caminho.trim().toLowerCase();
        if (!caminhoValido(caminho)) { setErro('Caminho inválido. Use pasta/arquivo.md, só letras minúsculas, números, _ e -.'); return; }
        const res = await salvarArquivoAdmin(props.lojaId, r.id, caminho, r.conteudo, r.nivel);
        if (!res.ok) { setErro(res.erro); return; }
        const id = res.id ?? r.id!;
        const salvo: ArquivoConhecimento = { id, caminho, conteudo: r.conteudo, nivel: r.nivel, origem: 'admin', atualizado_em: new Date().toISOString() };
        setArquivos(prev => [...prev.filter(a => a.id !== id), salvo].sort((a, b) => a.caminho.localeCompare(b.caminho)));
        setAbertas(prev => new Set(prev).add(topo(caminho)));
        setSelecionado(id);
      } else {
        const res = await salvarArquivoLoja(r.id!, r.conteudo);
        if (!res.ok) { setErro(res.erro); return; }
        setArquivos(prev => prev.map(a => (a.id === r.id ? { ...a, conteudo: r.conteudo, origem: 'lojista', atualizado_em: new Date().toISOString() } : a)));
      }
      setRascunho(null);
    });
  }

  function apagar(a: ArquivoConhecimento) {
    if (props.modo !== 'admin' || !confirm(`Apagar ${a.caminho}? Não dá para desfazer.`)) return;
    const { lojaId } = props;
    iniciar(async () => {
      const res = await apagarArquivoAdmin(lojaId, a.id);
      if (!res.ok) { setErro(res.erro); return; }
      setArquivos(prev => prev.filter(x => x.id !== a.id));
      setSelecionado(null);
    });
  }

  return <div className="kb-explorador">
    <aside className="ws-card kb-arvore" aria-label="Pastas">
      <div className="kb-arvore-topo">
        <label className="ws-search"><Search size={15}/><input placeholder="Buscar nos arquivos…" value={busca} onChange={e => setBusca(e.target.value)}/></label>
        {admin && <button type="button" className="ws-button secondary" onClick={novo}><Plus size={15}/> Novo</button>}
      </div>
      <ul>
        {grupos.map(p => {
          const dentro = visiveis.filter(a => topo(a.caminho) === p.id);
          if (termo && !dentro.length) return null;
          const aberta = abertas.has(p.id) || Boolean(termo);
          return <li key={p.id}>
            <button type="button" className="kb-pasta" aria-expanded={aberta} title={p.descricao} onClick={() => alternar(p.id)}>
              {aberta ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}
              {aberta ? <FolderOpen size={15}/> : <Folder size={15}/>}
              <span>{p.id}</span><small>{dentro.length}</small>
            </button>
            {aberta && <ul>
              {dentro.map(a => <li key={a.id}>
                <button type="button" className={`kb-arquivo ${a.id === selecionado ? 'selected' : ''}`} aria-current={a.id === selecionado} onClick={() => abrir(a)}>
                  <FileText size={14}/><span>{a.caminho.slice(p.id.length + 1)}</span>
                  {a.nivel !== 'basico' && <Lock size={12} aria-label={niveis[a.nivel].rotulo}/>}
                </button>
              </li>)}
              {!dentro.length && <li className="kb-vazio">{p.descricao}</li>}
            </ul>}
          </li>;
        })}
      </ul>
    </aside>

    <section className="ws-card kb-painel">
      {rascunho ? <div className="kb-editor">
        <div className="kb-cabecalho">
          {admin ? <input className="kb-caminho" aria-label="Caminho" value={rascunho.caminho} onChange={e => setRascunho({ ...rascunho, caminho: e.target.value })}/> : <h2>{nomeDe(rascunho.caminho)}</h2>}
          {admin && <select aria-label="Nível" value={rascunho.nivel} onChange={e => setRascunho({ ...rascunho, nivel: e.target.value as Nivel })}>
            {(Object.keys(niveis) as Nivel[]).map(n => <option key={n} value={n}>{niveis[n].rotulo}</option>)}
          </select>}
        </div>
        {admin && <p className="ws-hint">{niveis[rascunho.nivel].descricao}</p>}
        <textarea className="kb-texto" aria-label="Conteúdo em Markdown" value={rascunho.conteudo} onChange={e => setRascunho({ ...rascunho, conteudo: e.target.value })} spellCheck/>
        {erro && <p className="ws-erro" role="alert">{erro}</p>}
        <div className="kb-acoes">
          <button type="button" className="ws-button secondary" onClick={() => { setRascunho(null); setErro(''); }}><X size={15}/> Cancelar</button>
          <button type="button" className="ws-button" disabled={salvando} onClick={salvar}>{salvando ? <Loader2 size={15} className="ws-girando"/> : <Check size={15}/>} Salvar</button>
        </div>
      </div>
        : atual ? <>
          <div className="kb-cabecalho">
            <div>
              <p className="kb-trilha">{pastaDe(atual.caminho)}/</p>
              <h2>{nomeDe(atual.caminho)}</h2>
              <div className="kb-meta">
                <span className={`ws-tag ${atual.nivel === 'basico' ? 'green' : atual.nivel === 'interno' ? 'red' : ''}`}>{niveis[atual.nivel].rotulo}</span>
                <small>{origens[atual.origem]} · {dataHora(atual.atualizado_em)}</small>
              </div>
            </div>
            <div className="kb-acoes">
              {podeEditar(atual) && <button type="button" className="ws-button secondary" onClick={() => setRascunho({ id: atual.id, caminho: atual.caminho, conteudo: atual.conteudo, nivel: atual.nivel })}><Pencil size={15}/> Editar</button>}
              {admin && <button type="button" className="ws-icon" aria-label={`Apagar ${atual.caminho}`} disabled={salvando} onClick={() => apagar(atual)}><Trash2 size={15}/></button>}
            </div>
          </div>
          {!podeEditar(atual) && props.modo === 'loja' && <p className="ws-hint kb-aviso"><Lock size={13}/> {atual.nivel === 'profundo' ? 'Arquivo mantido pela equipe ZLO. Para mudar algo, abra uma solicitação.' : 'Só o dono ou o gestor editam.'}</p>}
          {erro && <p className="ws-erro" role="alert">{erro}</p>}
          <Markdown texto={atual.conteudo}/>
        </>
          : <div className="kb-nada"><FolderOpen size={28}/><p>{arquivos.length ? 'Escolha um arquivo à esquerda.' : admin ? 'Nenhum arquivo ainda. Crie a estrutura de pastas ou gere a base a partir da entrevista.' : 'A equipe ZLO está montando a base de conhecimento da sua loja.'}</p></div>}
    </section>
  </div>;
}
