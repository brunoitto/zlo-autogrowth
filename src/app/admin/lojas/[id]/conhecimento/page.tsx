import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { PainelConhecimento } from '@/components/admin/conhecimento';
import { carregarConhecimento } from '@/lib/admin';

export default async function ConhecimentoAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dados = await carregarConhecimento(id);
  if (!dados) notFound();

  return <>
    <Link href={`/admin/lojas/${dados.loja.id}`} className="ws-text-link adm-voltar"><ChevronLeft size={14}/> {dados.loja.nome}</Link>
    <div className="ws-page-heading"><div><p className="ws-overline">BASE DE CONHECIMENTO</p><h1>{dados.loja.nome}</h1><p>O que a Assistente ZLO sabe sobre esta loja. Arquivos básicos a loja também edita; internos só a ZLO vê.</p></div></div>
    <PainelConhecimento lojaId={dados.loja.id} arquivos={dados.arquivos} entrevista={dados.entrevista}/>
  </>;
}
