'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Bike, CarFront, ChevronRight, Loader2, Search, TrendingDown, TrendingUp, Truck, X } from 'lucide-react';

// Consulta a Tabela FIPE pela API pública do fipeX (sem chave, CORS aberto,
// limite de 10 requisições por segundo por IP). Roda direto no navegador de
// quem consulta, então o limite é de cada usuário, não da loja.
const API = 'https://api.fipex.com.br/v1';
const POR_PAGINA = 20;

type Resultado = {
  price_id: string; model_id: string; model_name: string; make_name: string;
  fuel_id: string; fuel_name: string; model_year: number | null; is_zero_km?: boolean;
  latest_market_price_cents: number; fipe_code: string; body_type_name: string;
  ref_month: number; ref_year: number;
};
type Ponto = { year: number; month: number; market_price_cents: number };

const tipos = [
  { id: '01988fb7-d43e-73f7-8164-a038033e943c', rotulo: 'Carros', icone: CarFront },
  { id: '01988fb7-d43e-78a0-bfda-0700645fe1ad', rotulo: 'Motos', icone: Bike },
  { id: '01988fb7-d43e-78ee-a69c-3cd96a118396', rotulo: 'Caminhões', icone: Truck },
];
const ordens = { relevancia: 'Mais relevantes', price: 'Menor preço', '-price': 'Maior preço', '-year': 'Mais novos', year: 'Mais antigos' } as const;
type Ordem = keyof typeof ordens;
const periodos = { 12: '12 meses', 60: '5 anos', 0: 'Tudo' } as const;

const anoAtual = new Date().getFullYear();
const anos = Array.from({ length: anoAtual + 2 - 1985 }, (_, i) => anoAtual + 1 - i);
const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const mes = (m: number, a: number) => `${meses[m - 1]}/${a}`;
const anoDo = (r: Resultado) => r.is_zero_km || !r.model_year ? '0 km' : String(r.model_year);
const porcento = (v: number) => `${v > 0 ? '+' : ''}${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

async function buscarApi<T>(caminho: string, params: URLSearchParams, signal?: AbortSignal): Promise<T> {
  const r = await fetch(`${API}${caminho}?${params}`, { signal });
  if (r.status === 429) throw new Error('Muitas consultas seguidas. Aguarde alguns segundos e tente de novo.');
  if (!r.ok) throw new Error('Não foi possível consultar a Tabela FIPE agora.');
  return r.json();
}

export function TabelaFipe() {
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState(tipos[0].id);
  const [ano, setAno] = useState('');
  const [ordem, setOrdem] = useState<Ordem>('relevancia');
  // A página vale só para a busca em que foi pedida: mudou o filtro, volta à 1.
  const [paginacao, setPaginacao] = useState({ chave: '', pagina: 1 });
  // A resposta guarda a busca a que pertence; o que é de outra busca é ignorado.
  const [resposta, setResposta] = useState<{ chave: string; pagina: number; itens: Resultado[]; total: number; erro: string } | null>(null);
  const [aberto, setAberto] = useState<Resultado | null>(null);
  const termo = busca.trim();
  const chave = JSON.stringify([termo, tipo, ano, ordem]);
  const pagina = paginacao.chave === chave ? paginacao.pagina : 1;
  const atual = termo.length >= 2 && resposta?.chave === chave ? resposta : null;
  const resultados = atual?.itens ?? [];
  const total = atual?.total ?? 0;
  const erro = atual?.erro ?? '';
  const carregando = termo.length >= 2 && atual?.pagina !== pagina;

  useEffect(() => {
    if (termo.length < 2) return;
    const controle = new AbortController();
    const espera = setTimeout(async () => {
      const p = new URLSearchParams({ q: termo, limit: String(POR_PAGINA), page: String(pagina) });
      p.set('filters[0].field', 'type'); p.set('filters[0].op', '='); p.set('filters[0].value', tipo);
      if (ano) { p.set('filters[1].field', 'year'); p.set('filters[1].op', '='); p.set('filters[1].value', ano); }
      if (ordem !== 'relevancia') p.set('order_by', ordem);
      try {
        const r = await buscarApi<{ data: Resultado[]; pagination: { total: number } }>('/search', p, controle.signal);
        setResposta(antes => ({ chave, pagina, total: r.pagination.total, erro: '',
          itens: pagina > 1 && antes?.chave === chave ? [...antes.itens, ...r.data] : r.data }));
      } catch (falha) {
        if (controle.signal.aborted) return;
        const erro = falha instanceof Error ? falha.message : 'Erro na consulta.';
        setResposta(antes => ({ chave, pagina, erro, itens: antes?.chave === chave ? antes.itens : [], total: antes?.chave === chave ? antes.total : 0 }));
      }
    }, pagina === 1 ? 350 : 0);
    return () => { controle.abort(); clearTimeout(espera); };
  }, [termo, tipo, ano, ordem, pagina, chave]);

  const referencia = resultados[0] ? mes(resultados[0].ref_month, resultados[0].ref_year) : '';

  return <>
    <div className="ws-toolbar ws-fipe-toolbar">
      <label className="ws-search"><Search size={17}/><input placeholder="Busque modelo e versão. Ex.: Corolla XEi 2.0" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Buscar na Tabela FIPE" autoFocus/></label>
      <div className="ws-filtros" role="group" aria-label="Tipo de veículo">
        {tipos.map(({ id, rotulo, icone: Icone }) => <button key={id} type="button" className={tipo === id ? 'selected' : ''} aria-pressed={tipo === id} onClick={() => setTipo(id)}><Icone size={14}/>{rotulo}</button>)}
      </div>
    </div>
    <div className="ws-fipe-opcoes">
      <label>Ano<select value={ano} onChange={e => setAno(e.target.value)}>
        <option value="">Todos</option><option value="zero">0 km</option>
        {anos.map(a => <option key={a} value={a}>{a}</option>)}
      </select></label>
      <label>Ordenar<select value={ordem} onChange={e => setOrdem(e.target.value as Ordem)}>
        {Object.entries(ordens).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
      </select></label>
      {termo.length >= 2 && !erro && <span>{carregando && pagina === 1 ? 'Buscando…' : `${total.toLocaleString('pt-BR')} ${total === 1 ? 'resultado' : 'resultados'}${referencia ? ` · referência ${referencia}` : ''}`}</span>}
    </div>

    {erro && <p className="ws-erro" role="alert">{erro}</p>}

    {termo.length < 2
      ? <div className="ws-card ws-empty"><Search size={26}/><h3>Consulte o preço de qualquer veículo</h3><p>Digite o modelo, a versão ou o ano. Os preços vêm da Tabela FIPE e são atualizados todo mês.</p></div>
      : !carregando && !erro && !resultados.length
        ? <div className="ws-card ws-empty"><CarFront size={26}/><h3>Nenhum veículo encontrado</h3><p>Tente outro termo ou tire o filtro de ano.</p></div>
        : <section className="ws-card ws-fipe-lista" aria-busy={carregando}>
          {resultados.map(r => <button type="button" key={r.price_id} className="ws-fipe-item" onClick={() => setAberto(r)}>
            <div>
              <small>{r.make_name}</small>
              <strong>{r.model_name}</strong>
              <p><span className="ws-tag">{anoDo(r)}</span><span className="ws-tag">{r.fuel_name}</span>{r.body_type_name && <span className="ws-tag">{r.body_type_name}</span>}<span className="ws-fipe-codigo">FIPE {r.fipe_code}</span></p>
            </div>
            <b className="ws-money">{reais(r.latest_market_price_cents)}</b>
            <ChevronRight size={16}/>
          </button>)}
          {carregando && <div className="ws-fipe-carregando"><Loader2 size={18} className="ws-girando"/></div>}
        </section>}

    {!carregando && !erro && resultados.length < total && <button type="button" className="ws-button secondary ws-fipe-mais" onClick={() => setPaginacao({ chave, pagina: pagina + 1 })}>Carregar mais</button>}

    <p className="ws-hint ws-fipe-fonte">Dados da Tabela FIPE via fipeX, projeto independente e sem vínculo com a Fundação FIPE. O preço é uma média de mercado; use como referência na avaliação.</p>

    <JanelaHistorico veiculo={aberto} fechar={() => setAberto(null)}/>
  </>;
}

function JanelaHistorico({ veiculo, fechar }: { veiculo: Resultado | null; fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [periodo, setPeriodo] = useState<keyof typeof periodos>(12);
  const [carregado, setCarregado] = useState<{ id: string; pontos: Ponto[] | null; erro: string } | null>(null);
  const doVeiculo = carregado && carregado.id === veiculo?.price_id ? carregado : null;
  const historico = doVeiculo?.pontos ?? null;
  const erro = doVeiculo?.erro ?? '';

  useEffect(() => { if (veiculo) ref.current?.showModal(); else ref.current?.close(); }, [veiculo]);

  useEffect(() => {
    if (!veiculo) return;
    const controle = new AbortController();
    const id = veiculo.price_id;
    const p = new URLSearchParams({ model_id: veiculo.model_id, fuel_id: veiculo.fuel_id, year: veiculo.is_zero_km || !veiculo.model_year ? 'zero' : String(veiculo.model_year) });
    buscarApi<{ data: Ponto[] }>('/prices/history', p, controle.signal)
      .then(r => setCarregado({ id, pontos: r.data, erro: '' }))
      .catch(falha => { if (!controle.signal.aborted) setCarregado({ id, pontos: null, erro: falha instanceof Error ? falha.message : 'Erro ao carregar o histórico.' }); });
    return () => controle.abort();
  }, [veiculo]);

  const pontos = historico ? (periodo ? historico.slice(-periodo) : historico) : [];
  const atual = pontos.at(-1)?.market_price_cents ?? veiculo?.latest_market_price_cents ?? 0;
  const inicio = pontos[0]?.market_price_cents ?? atual;
  const variacao = inicio ? (atual - inicio) / inicio * 100 : 0;

  return <dialog className="ws-dialog ws-fipe-dialog" ref={ref} onCancel={fechar} onClick={e => { if (e.target === e.currentTarget) fechar(); }} aria-labelledby="ws-fipe-titulo">
    <div className="ws-dialog-heading"><div><p className="ws-overline">TABELA FIPE · {veiculo?.make_name.toUpperCase()}</p><h2 id="ws-fipe-titulo">{veiculo?.model_name}</h2></div><button className="ws-icon" onClick={fechar} aria-label="Fechar janela"><X size={20}/></button></div>
    {veiculo && <div className="ws-fipe-detalhe">
      <div className="ws-fipe-resumo">
        <div><small>Preço FIPE · {mes(veiculo.ref_month, veiculo.ref_year)}</small><strong>{reais(veiculo.latest_market_price_cents)}</strong></div>
        <dl>
          <div><dt>Ano</dt><dd>{anoDo(veiculo)}</dd></div>
          <div><dt>Combustível</dt><dd>{veiculo.fuel_name}</dd></div>
          <div><dt>Código FIPE</dt><dd>{veiculo.fipe_code}</dd></div>
        </dl>
      </div>

      <div className="ws-fipe-grafico-topo">
        <h3>Histórico de preço</h3>
        <div className="ws-filtros" role="group" aria-label="Período">
          {(Object.keys(periodos).map(Number) as (keyof typeof periodos)[]).map(p => <button key={p} type="button" className={periodo === p ? 'selected' : ''} aria-pressed={periodo === p} onClick={() => setPeriodo(p)}>{periodos[p]}</button>)}
        </div>
      </div>
      {erro ? <p className="ws-erro" role="alert">{erro}</p>
        : !historico ? <div className="ws-fipe-carregando"><Loader2 size={20} className="ws-girando"/></div>
          : pontos.length < 2 ? <p className="ws-hint">Ainda não há histórico suficiente para este veículo.</p>
            : <>
              <p className={`ws-fipe-variacao ${variacao > 0 ? 'sobe' : variacao < 0 ? 'desce' : ''}`}>
                {variacao >= 0 ? <TrendingUp size={15}/> : <TrendingDown size={15}/>}
                {porcento(variacao)} desde {mes(pontos[0].month, pontos[0].year)}
                <span>{reais(inicio)} → {reais(atual)}</span>
              </p>
              <Grafico pontos={pontos}/>
            </>}
    </div>}
  </dialog>;
}

function Grafico({ pontos }: { pontos: Ponto[] }) {
  const [foco, setFoco] = useState<number | null>(null);
  const L = 600, A = 200, M = 8;
  const valores = pontos.map(p => p.market_price_cents);
  const min = Math.min(...valores), max = Math.max(...valores);
  const faixa = max - min || 1;
  const x = (i: number) => M + i / (pontos.length - 1) * (L - 2 * M);
  const y = (v: number) => M + (1 - (v - min) / faixa) * (A - 2 * M);
  const linha = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.market_price_cents).toFixed(1)}`).join('');
  const area = `${linha}L${x(pontos.length - 1).toFixed(1)},${A}L${M},${A}Z`;
  const ativo = foco ?? pontos.length - 1;
  const p = pontos[ativo];

  function mover(e: PointerEvent<SVGSVGElement>) {
    const caixa = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - caixa.left) / caixa.width * L;
    setFoco(Math.max(0, Math.min(pontos.length - 1, Math.round((rel - M) / (L - 2 * M) * (pontos.length - 1)))));
  }

  return <div className="ws-fipe-grafico">
    <p className="ws-fipe-foco"><b>{reais(p.market_price_cents)}</b> em {mes(p.month, p.year)}</p>
    <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" role="img" aria-label={`Preço de ${reais(valores[0])} a ${reais(valores.at(-1)!)}`}
      onPointerMove={mover} onPointerLeave={() => setFoco(null)}>
      <defs><linearGradient id="ws-fipe-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f5653f" stopOpacity=".28"/><stop offset="1" stopColor="#f5653f" stopOpacity="0"/></linearGradient></defs>
      <path d={area} fill="url(#ws-fipe-area)"/>
      <path d={linha} fill="none" stroke="#f5653f" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>
      <line x1={x(ativo)} x2={x(ativo)} y1={0} y2={A} stroke="#5b5f6b" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>
    </svg>
    <div className="ws-fipe-eixo"><span>{mes(pontos[0].month, pontos[0].year)}</span><span>mín. {reais(min)} · máx. {reais(max)}</span><span>{mes(pontos.at(-1)!.month, pontos.at(-1)!.year)}</span></div>
  </div>;
}
