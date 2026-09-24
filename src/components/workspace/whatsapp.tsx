'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, QrCode, RefreshCw, ShieldCheck, Unplug } from 'lucide-react';
import { conectarWhatsapp, desconectarWhatsapp, statusWhatsapp, type StatusConexao } from '@/lib/acoes/conexao';

/** O QR do WhatsApp caduca em cerca de um minuto. Depois disso a tela oferece
 * gerar outro em vez de deixar o lojista apontando a câmera para um código
 * morto. */
const VALIDADE_DO_QR = 60_000;
const INTERVALO_DE_CONSULTA = 3_000;

export type ConexaoInicial = { status: StatusConexao; numero: string; instance: string };

const formatarNumero = (numero: string) => {
  const d = numero.replace(/\D/g, '');
  if (d.length < 12) return numero;
  return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}`;
};

export function ConexaoWhatsapp({ inicial }: { inicial: ConexaoInicial }) {
  const [status, setStatus] = useState<StatusConexao>(inicial.status);
  const [numero, setNumero] = useState(inicial.numero);
  const [qr, setQr] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [expirado, setExpirado] = useState(false);
  // Guarda o pedido em andamento para que uma consulta atrasada não
  // sobrescreva um estado mais novo depois que o usuário já agiu.
  const geracao = useRef(0);

  const gerarQr = useCallback(async () => {
    const minhaGeracao = ++geracao.current;
    setOcupado(true);
    setErro('');
    setExpirado(false);
    setQr('');

    const resposta = await conectarWhatsapp();
    if (minhaGeracao !== geracao.current) return;

    if (!resposta.ok) setErro(resposta.erro);
    else {
      setStatus(resposta.estado.status);
      setNumero(resposta.estado.numero);
      setQr(resposta.estado.qr);
    }
    setOcupado(false);
  }, []);

  const desconectar = useCallback(async () => {
    if (!confirm('Desconectar o WhatsApp da loja? As mensagens deixam de chegar até um novo pareamento.')) return;
    geracao.current++;
    setOcupado(true);
    setErro('');

    const resposta = await desconectarWhatsapp();
    if (!resposta.ok) setErro(resposta.erro);
    else { setStatus('desconectado'); setNumero(''); setQr(''); }
    setOcupado(false);
  }, []);

  // Enquanto o QR está na tela, pergunta à Evolution se o celular já pareou.
  useEffect(() => {
    if (!qr || status === 'conectado') return;
    const minhaGeracao = geracao.current;

    const consulta = setInterval(async () => {
      const resposta = await statusWhatsapp();
      if (minhaGeracao !== geracao.current) return;
      if (resposta.ok && resposta.estado.status === 'conectado') {
        setStatus('conectado');
        setNumero(resposta.estado.numero);
        setQr('');
      }
    }, INTERVALO_DE_CONSULTA);

    const prazo = setTimeout(() => { if (minhaGeracao === geracao.current) setExpirado(true); }, VALIDADE_DO_QR);

    return () => { clearInterval(consulta); clearTimeout(prazo); };
  }, [qr, status]);

  if (status === 'conectado') {
    return <div className="ws-form">
      <div className="ws-qr-ok"><span><Check size={26}/></span><div><strong>WhatsApp conectado</strong><p>{numero ? formatarNumero(numero) : 'Número confirmado pela instância.'}</p></div></div>
      <div className="ws-info"><ShieldCheck size={18}/><p>As conversas deste número passam a chegar ao painel assim que o recebimento de mensagens for ativado. A instância fica na infraestrutura da ZLO; nenhuma credencial é guardada no seu navegador.</p></div>
      {erro && <p className="ws-erro" role="alert">{erro}</p>}
      {/* Com o celular já pareado, conectar de novo não pede QR: só regrava
          o webhook na Evolution. É o conserto para instância que ficou sem
          ele e, por isso, não espelha as conversas. */}
      <button type="button" className="ws-button secondary" onClick={gerarQr} disabled={ocupado}>
        {ocupado ? <Loader2 size={16} className="ws-girando"/> : <RefreshCw size={16}/>} Reativar recebimento
      </button>
      <button type="button" className="ws-button secondary" onClick={desconectar} disabled={ocupado}>
        {ocupado ? <Loader2 size={16} className="ws-girando"/> : <Unplug size={16}/>} Desconectar
      </button>
    </div>;
  }

  return <div className="ws-form">
    <p>Abra o WhatsApp no celular da loja, toque em <strong>Aparelhos conectados</strong> e aponte a câmera para o código.</p>

    <div className="ws-qr" aria-live="polite">
      {ocupado && !qr && <span className="ws-qr-vazio"><Loader2 size={30} className="ws-girando"/><small>Preparando o pareamento…</small></span>}
      {!ocupado && !qr && <span className="ws-qr-vazio"><QrCode size={30}/><small>O código aparece aqui.</small></span>}
      {/* O QR chega como data:image/png;base64. next/image não acrescenta nada
          a uma imagem que já está embutida na resposta, e a CSP do proxy já
          libera data: em img-src. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {qr && <><img src={qr} alt="QR Code para parear o WhatsApp" width={264} height={264} className={expirado ? 'ws-qr-expirado' : ''}/>
        {expirado && <p className="ws-qr-aviso">Este código expirou. Gere outro.</p>}</>}
    </div>

    {erro && <p className="ws-erro" role="alert">{erro}</p>}

    <button type="button" className="ws-button" onClick={gerarQr} disabled={ocupado}>
      {ocupado ? <Loader2 size={16} className="ws-girando"/> : <QrCode size={16}/>}
      {qr ? 'Gerar outro código' : 'Gerar QR Code'}
    </button>

    <div className="ws-info"><ShieldCheck size={18}/><p>A instância roda na infraestrutura da ZLO. Você não precisa informar endereço de servidor nem chave de API — nada disso passa pelo seu navegador.</p></div>
  </div>;
}
