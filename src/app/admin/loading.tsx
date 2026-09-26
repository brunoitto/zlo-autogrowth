import { LoaderCircle } from 'lucide-react';

/** Rotas do admin são dinâmicas (consultam o Supabase a cada requisição).
 * Sem este fallback o Next não pré-carrega nada e o clique no menu fica
 * parado até a página inteira chegar do servidor. */
export default function CarregandoAdmin() {
  return <div className="ws-carregando" role="status" aria-live="polite">
    <div className="ws-esqueleto titulo"/>
    <div className="ws-esqueleto-grade">{[0, 1, 2, 3].map(i => <div className="ws-esqueleto cartao" key={i}/>)}</div>
    <div className="ws-esqueleto bloco"/>
    <span className="ws-carregando-texto"><LoaderCircle size={15} className="ws-girando"/> Carregando…</span>
  </div>;
}
