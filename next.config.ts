import type { NextConfig } from 'next';

/** Cabeçalhos que valem para toda resposta e não dependem da requisição.
 * A Content-Security-Policy não está aqui: ela precisa de um nonce novo a cada
 * requisição, então é montada no proxy. */
const seguranca = [
  // Um ano de HTTPS obrigatório. A Vercel já serve só em TLS; isto impede que
  // a primeira visita de um usuário saia em texto puro.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  // Impede o navegador de adivinhar o tipo de um arquivo e executar como script
  // algo que servimos como texto.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Não vaza o caminho interno do painel para sites externos.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // frame-ancestors da CSP já cobre isto; fica para navegadores antigos.
  { key: 'X-Frame-Options', value: 'DENY' },
  // O app não usa nenhuma destas APIs. Negar evita que um script de terceiros
  // que venha a entrar no bundle as use.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  // Não anunciar a versão do framework.
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: seguranca }];
  },
};

export default nextConfig;
