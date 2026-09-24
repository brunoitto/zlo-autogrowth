import type { Metadata } from 'next';
import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/schibsted-grotesk';
import './globals.css';
export const metadata: Metadata = { title: 'ZLO | AutoGrowth — Do anúncio à venda. Tudo conectado.', description: 'Infraestrutura de aquisição, vendas e inteligência para lojas de veículos e concessionárias. Conecte marketing, IA, CRM, estoque e equipe comercial.', openGraph: { title: 'ZLO | AutoGrowth', description: 'Do anúncio à venda. Tudo conectado.', locale: 'pt_BR', type: 'website' }, robots: {index:true,follow:true} };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body>{children}</body></html>}
