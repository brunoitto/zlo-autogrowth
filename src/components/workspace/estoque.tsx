'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type RefObject } from 'react';
import { CarFront, Check, Gauge, ImagePlus, Loader2, Pencil, Search, Star, Trash2, X } from 'lucide-react';
import { MAX_FOTOS, fotoUrl, fuels, money, transmissions, vehicleStatus, type Vehicle, type VehicleStatus } from './data';
import { descartarFotos, enviarFoto } from './fotos';
import { marcas, modelosDa, versoesDa, type Versoes } from './catalogo';
import { CampoSugestao } from './sugestao';
import { removerVeiculo, salvarVeiculo, type Resultado } from '@/lib/acoes/workspace';

export type DialogoVeiculo = Vehicle | 'novo' | null;
type Salvar = (next: Vehicle[], mensagem: string, acao: () => Promise<Resultado>) => void;

const km = (valor: number) => `${valor.toLocaleString('pt-BR')} km`;
const anoAtual = new Date().getFullYear();

export function Estoque({ lojaId, vehicles, salvar, dialogo, setDialogo }: {
  lojaId: string; vehicles: Vehicle[]; salvar: Salvar; dialogo: DialogoVeiculo; setDialogo: (v: DialogoVeiculo) => void;
}) {
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<VehicleStatus | 'todos'>('todos');
  const termo = busca.trim().toLowerCase();
  const lista = vehicles.filter(v => (filtro === 'todos' || v.status === filtro)
    && (!termo || `${v.brand} ${v.model} ${v.version} ${v.plate} ${v.color} ${v.yearModel}`.toLowerCase().includes(termo)));
  const disponiveis = vehicles.filter(v => v.status === 'disponivel');

  function mudarStatus(v: Vehicle, status: VehicleStatus) {
    const novo = { ...v, status };
    salvar(vehicles.map(x => x.id === v.id ? novo : x), `${v.brand} ${v.model} marcado como ${vehicleStatus[status].toLowerCase()}.`, () => salvarVeiculo(novo));
  }

  return <>
    <div className="ws-toolbar ws-estoque-toolbar">
      <label className="ws-search"><Search size={17}/><input placeholder="Buscar marca, modelo, placa ou ano…" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Buscar veículos"/></label>
      <div className="ws-filtros" role="group" aria-label="Filtrar por status">
        {(['todos', ...Object.keys(vehicleStatus)] as (VehicleStatus | 'todos')[]).map(s => <button key={s} type="button" className={filtro === s ? 'selected' : ''} aria-pressed={filtro === s} onClick={() => setFiltro(s)}>
          {s === 'todos' ? 'Todos' : vehicleStatus[s]} <small>{s === 'todos' ? vehicles.length : vehicles.filter(v => v.status === s).length}</small>
        </button>)}
      </div>
    </div>
    <p className="ws-hint">{disponiveis.length} {disponiveis.length === 1 ? 'veículo disponível' : 'veículos disponíveis'} · {money(disponiveis.reduce((n, v) => n + v.price, 0))} em estoque para venda</p>

    {lista.length ? <div className="ws-estoque-grid">{lista.map(v => <article className={`ws-card ws-veiculo is-${v.status}`} key={v.id}>
      <button type="button" className="ws-veiculo-capa" onClick={() => setDialogo(v)} aria-label={`Editar ${v.brand} ${v.model}`}>
        {/* URL pública do Storage; next/image exigiria passar cada foto pelo
            otimizador do servidor sem ganho, já que o upload já reduz a imagem. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {v.photos[0] ? <img src={fotoUrl(v.photos[0])} alt="" loading="lazy"/> : <span><CarFront size={30}/><small>Sem foto</small></span>}
        {v.photos.length > 1 && <small className="ws-veiculo-contagem">{v.photos.length} fotos</small>}
      </button>
      <div className="ws-veiculo-corpo">
        <div className="ws-veiculo-topo">
          <h3>{v.brand} {v.model}</h3>
          <select aria-label={`Status de ${v.brand} ${v.model}`} value={v.status} onChange={e => mudarStatus(v, e.target.value as VehicleStatus)}>
            {Object.entries(vehicleStatus).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}
          </select>
        </div>
        <p className="ws-veiculo-versao">{v.version || 'Versão não informada'}</p>
        <p className="ws-veiculo-specs"><span>{v.yearMade}/{v.yearModel}</span><span><Gauge size={12}/>{km(v.km)}</span><span>{v.fuel}</span><span>{v.transmission}</span></p>
        <div className="ws-veiculo-base">
          <strong className="ws-money">{money(v.price)}</strong>
          <button type="button" className="ws-icon" aria-label={`Editar ${v.brand} ${v.model}`} onClick={() => setDialogo(v)}><Pencil size={15}/></button>
        </div>
        {(v.color || v.plate) && <small className="ws-veiculo-extra">{[v.color, v.plate].filter(Boolean).join(' · ')}</small>}
      </div>
    </article>)}</div>
      : <div className="ws-card ws-empty"><CarFront size={26}/><h3>{vehicles.length ? 'Nenhum veículo encontrado' : 'Seu estoque está vazio'}</h3><p>{vehicles.length ? 'Ajuste a busca ou o filtro.' : 'Cadastre os veículos da loja para acompanhar o que está disponível e usar nas oportunidades.'}</p>{!vehicles.length && <button type="button" className="ws-button" onClick={() => setDialogo('novo')}>Cadastrar primeiro veículo</button>}</div>}

    <JanelaVeiculo lojaId={lojaId} dialogo={dialogo} setDialogo={setDialogo} vehicles={vehicles} salvar={salvar}/>
  </>;
}

function JanelaVeiculo({ lojaId, dialogo, setDialogo, vehicles, salvar }: {
  lojaId: string; dialogo: DialogoVeiculo; setDialogo: (v: DialogoVeiculo) => void; vehicles: Vehicle[]; salvar: Salvar;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // O formulário registra aqui a limpeza das fotos enviadas e não salvas. Fica
  // num ref porque Esc e clique fora fecham pelo <dialog>, fora do formulário.
  const aoFecharRef = useRef<(() => void) | null>(null);
  const editando = dialogo !== 'novo' ? dialogo : null;

  useEffect(() => { if (dialogo) ref.current?.showModal(); else ref.current?.close(); }, [dialogo]);

  function fechar() {
    aoFecharRef.current?.();
    aoFecharRef.current = null;
    setDialogo(null);
  }

  return <dialog className="ws-dialog" ref={ref} onCancel={fechar} onClick={e => { if (e.target === e.currentTarget) fechar(); }} aria-labelledby="ws-veiculo-titulo">
    <div className="ws-dialog-heading"><div><p className="ws-overline">ESTOQUE</p><h2 id="ws-veiculo-titulo">{editando ? 'Editar veículo' : 'Novo veículo'}</h2></div><button className="ws-icon" onClick={fechar} aria-label="Fechar janela"><X size={20}/></button></div>
    {dialogo && <FormVeiculo key={editando?.id ?? 'novo'} lojaId={lojaId} editando={editando} vehicles={vehicles} salvar={salvar} aoFecharRef={aoFecharRef}
      concluir={() => { aoFecharRef.current = null; setDialogo(null); }} cancelar={fechar}/>}
  </dialog>;
}

function FormVeiculo({ lojaId, editando, vehicles, salvar, aoFecharRef, concluir, cancelar }: {
  lojaId: string; editando: Vehicle | null; vehicles: Vehicle[]; salvar: Salvar;
  aoFecharRef: RefObject<(() => void) | null>; concluir: () => void; cancelar: () => void;
}) {
  // O id nasce aqui, antes de salvar, porque as fotos já sobem para a pasta
  // do veículo enquanto o formulário está aberto.
  const [id] = useState(() => editando?.id ?? crypto.randomUUID());
  const [fotos, setFotos] = useState<string[]>(editando?.photos ?? []);
  const [enviadas, setEnviadas] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(0);
  const [erro, setErro] = useState('');
  const [marca, setMarca] = useState(editando?.brand ?? '');
  const [modelo, setModelo] = useState(editando?.model ?? '');
  const [versao, setVersao] = useState(editando?.version ?? '');
  const [versoes, setVersoes] = useState<Versoes>({});

  useEffect(() => {
    import('./versoes.json').then(m => setVersoes(m.default as Versoes)).catch(() => {});
  }, []);

  // Cancelar descarta tudo que foi enviado nesta abertura: nada disso chegou
  // a ser gravado no veículo.
  useEffect(() => {
    aoFecharRef.current = () => { void descartarFotos(enviadas); };
  }, [aoFecharRef, enviadas]);

  async function adicionar(e: ChangeEvent<HTMLInputElement>) {
    const arquivos = [...(e.target.files ?? [])].slice(0, MAX_FOTOS - fotos.length);
    e.target.value = '';
    if (!arquivos.length) { if (fotos.length >= MAX_FOTOS) setErro(`Use no máximo ${MAX_FOTOS} fotos.`); return; }
    setErro('');
    setEnviando(n => n + arquivos.length);
    // Uma por vez mantém a ordem escolhida e não satura a conexão do celular.
    for (const arquivo of arquivos) {
      try {
        const caminho = await enviarFoto(lojaId, id, arquivo);
        setFotos(f => [...f, caminho]);
        setEnviadas(f => [...f, caminho]);
      } catch (falha) {
        setErro(falha instanceof Error ? falha.message : 'Não foi possível enviar a foto.');
      } finally {
        setEnviando(n => n - 1);
      }
    }
  }

  const tornarCapa = (caminho: string) => setFotos(f => [caminho, ...f.filter(x => x !== caminho)]);
  const tirar = (caminho: string) => setFotos(f => f.filter(x => x !== caminho));

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) { setErro('Aguarde o envio das fotos terminar.'); return; }
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? '').trim();
    const veiculo: Vehicle = {
      id,
      brand: get('brand'), model: get('model'), version: get('version'),
      yearMade: Number(get('yearMade')), yearModel: Number(get('yearModel')),
      km: Number(get('km') || 0), price: Number(get('price') || 0),
      color: get('color'), fuel: get('fuel'), transmission: get('transmission'),
      plate: get('plate').replace(/[^a-z0-9]/gi, '').toUpperCase(),
      status: get('status') as VehicleStatus, description: get('description'),
      photos: fotos,
    };
    if (veiculo.yearModel !== veiculo.yearMade && veiculo.yearModel !== veiculo.yearMade + 1) { setErro('O ano-modelo deve ser o de fabricação ou o seguinte.'); return; }
    // Enviadas agora e retiradas antes de salvar: o servidor não as conhece
    // (compara com a lista do banco), então a limpeza é daqui.
    void descartarFotos(enviadas.filter(c => !fotos.includes(c)));
    salvar(editando ? vehicles.map(v => v.id === editando.id ? veiculo : v) : [veiculo, ...vehicles], editando ? 'Veículo atualizado.' : 'Veículo adicionado ao estoque.', () => salvarVeiculo(veiculo));
    concluir();
  }

  function excluir() {
    if (!editando || !confirm(`Excluir ${editando.brand} ${editando.model} do estoque? As fotos também serão apagadas.`)) return;
    salvar(vehicles.filter(v => v.id !== editando.id), 'Veículo excluído.', () => removerVeiculo(editando.id));
    concluir();
  }

  return <form className="ws-form" onSubmit={enviar}>
    <div className="ws-fotos">
      {fotos.map((caminho, i) => <figure key={caminho} className={i === 0 ? 'is-capa' : ''}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fotoUrl(caminho)} alt={`Foto ${i + 1}`}/>
        {i === 0 ? <figcaption>Capa</figcaption> : <button type="button" className="ws-foto-capa" onClick={() => tornarCapa(caminho)} aria-label={`Usar foto ${i + 1} como capa`}><Star size={13}/></button>}
        <button type="button" className="ws-foto-tirar" onClick={() => tirar(caminho)} aria-label={`Remover foto ${i + 1}`}><X size={13}/></button>
      </figure>)}
      {Array.from({ length: enviando }, (_, i) => <figure key={`enviando-${i}`} className="is-enviando"><Loader2 size={20} className="ws-girando"/></figure>)}
      {fotos.length + enviando < MAX_FOTOS && <label className="ws-foto-adicionar">
        <ImagePlus size={20}/><span>Adicionar fotos</span><small>{fotos.length}/{MAX_FOTOS}</small>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={adicionar}/>
      </label>}
    </div>

    <div className="ws-form-row">
      <label>Marca<CampoSugestao name="brand" required maxLength={60} autoFocus placeholder="Toyota" opcoes={marcas} value={marca} onChange={setMarca}/></label>
      <label>Modelo<CampoSugestao name="model" required maxLength={80} placeholder="Corolla" opcoes={modelosDa(marca)} value={modelo} onChange={setModelo}/></label>
    </div>
    <label>Versão<CampoSugestao name="version" maxLength={120} placeholder="XEi 2.0 Flex 16V Aut." opcoes={versoesDa(versoes, marca, modelo)} value={versao} onChange={setVersao}/></label>
    <div className="ws-form-row">
      <label>Ano de fabricação<input name="yearMade" type="number" required min={1950} max={anoAtual + 1} defaultValue={editando?.yearMade ?? anoAtual}/></label>
      <label>Ano-modelo<input name="yearModel" type="number" required min={1950} max={anoAtual + 2} defaultValue={editando?.yearModel ?? anoAtual}/></label>
    </div>
    <div className="ws-form-row">
      <label>Quilometragem<input name="km" type="number" required min={0} max={3000000} step={1} defaultValue={editando?.km ?? 0}/></label>
      <label>Preço (R$)<input name="price" type="number" required min={0} step="0.01" defaultValue={editando?.price ?? ''}/></label>
    </div>
    <div className="ws-form-row">
      <label>Combustível<select name="fuel" defaultValue={editando?.fuel ?? 'Flex'}>{fuels.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Câmbio<select name="transmission" defaultValue={editando?.transmission ?? 'Automático'}>{transmissions.map(c => <option key={c}>{c}</option>)}</select></label>
    </div>
    <div className="ws-form-row">
      <label>Cor<input name="color" maxLength={40} placeholder="Prata" defaultValue={editando?.color}/></label>
      <label>Placa<input name="plate" maxLength={8} placeholder="ABC1D23" pattern="[A-Za-z]{3}-?[0-9][A-Za-z0-9][0-9]{2}" title="Formato ABC1D23 ou ABC-1234." defaultValue={editando?.plate}/></label>
    </div>
    <label>Status<select name="status" defaultValue={editando?.status ?? 'disponivel'}>{Object.entries(vehicleStatus).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}</select></label>
    <label>Descrição e opcionais<textarea name="description" rows={4} maxLength={4000} placeholder="Único dono, revisões na concessionária, teto solar…" defaultValue={editando?.description}/></label>
    {erro && <p className="ws-erro" role="alert">{erro}</p>}
    <div className="ws-dialog-actions">
      {editando && <button type="button" className="ws-delete" onClick={excluir}><Trash2 size={15}/> Excluir</button>}
      <button type="button" className="ws-button secondary" onClick={cancelar}>Cancelar</button>
      <button type="submit" className="ws-button" disabled={enviando > 0}>{enviando ? <Loader2 size={16} className="ws-girando"/> : <Check size={16}/>} Salvar</button>
    </div>
  </form>;
}
