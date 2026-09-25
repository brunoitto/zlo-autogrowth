import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/** Origem do Supabase, para liberar no connect-src. Sem isto a CSP bloquearia
 * o login e toda leitura feita pelo navegador. */
function origemSupabase() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin;
  } catch {
    return '';
  }
}

/** Uma CSP nova por requisição, porque o nonce não pode se repetir: é ele que
 * autoriza os scripts que o próprio Next injeta na página. O Next lê este
 * cabeçalho da requisição e carimba o nonce nas tags que gera. */
function politicaDeSeguranca(nonce: string) {
  const supabase = origemSupabase();
  const dev = process.env.NODE_ENV === 'development';

  return [
    `default-src 'self'`,
    // strict-dynamic faz o navegador ignorar allowlists de host e confiar só
    // no que o nonce carregou. unsafe-eval só em dev, onde o React usa eval
    // para reconstruir stack traces.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    // Os atributos style={{…}} do React caem em style-src-attr. Liberar aqui
    // não permite carregar folha de estilo externa, só atributo inline.
    `style-src-attr 'unsafe-inline'`,
    // Fotos do estoque vêm do Storage público do Supabase.
    `img-src 'self' blob: data:${supabase ? ` ${supabase}` : ''}`,
    // As fontes são servidas do próprio domínio pelo @fontsource-variable.
    `font-src 'self'`,
    // A Tabela FIPE é consultada direto do navegador na API pública do fipeX.
    `connect-src 'self' https://api.fipex.com.br${supabase ? ` ${supabase} ${supabase.replace('https://', 'wss://')}` : ''}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    // Impede que um formulário injetado poste credenciais em outro domínio.
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `upgrade-insecure-requests`,
  ].join('; ');
}

/** Next 16 renomeou `middleware` para `proxy`. Roda antes de cada rota para
 * renovar o token do Supabase, que expira em uma hora. Sem isto o usuário é
 * deslogado no meio do uso.
 *
 * O redirecionamento aqui é conveniência, não segurança: quem protege os dados
 * é o RLS no banco mais a checagem de sessão em cada página. */
export async function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID().replaceAll('-', '');
  const csp = politicaDeSeguranca(nonce);

  const cabecalhosDaRequisicao = new Headers(request.headers);
  cabecalhosDaRequisicao.set('x-nonce', nonce);
  cabecalhosDaRequisicao.set('Content-Security-Policy', csp);

  const novaResposta = () => NextResponse.next({ request: { headers: cabecalhosDaRequisicao } });
  let response = novaResposta();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = novaResposta();
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          // Impede que um CDN guarde a resposta que carrega o cookie de sessão
          // e a entregue para outro usuário.
          for (const [chave, valor] of Object.entries(headers)) response.headers.set(chave, valor);
        },
      },
    },
  );

  // getUser valida o token no servidor do Supabase. getSession apenas lê o
  // cookie, que o navegador pode forjar — não serve para decidir acesso.
  const { data: { user } } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;

  // Os redirecionamentos saem do proxy sem passar pelos headers do
  // next.config, então a CSP é aplicada em cada resposta aqui.
  const comCsp = <T extends NextResponse>(resposta: T) => {
    resposta.headers.set('Content-Security-Policy', csp);
    return resposta;
  };

  if (!user && (pathname.startsWith('/dashboard') || pathname.startsWith('/admin'))) {
    const destino = request.nextUrl.clone();
    destino.pathname = '/entrar';
    destino.searchParams.set('proximo', pathname);
    return comCsp(NextResponse.redirect(destino));
  }

  if (user && pathname === '/entrar') {
    const destino = request.nextUrl.clone();
    destino.pathname = '/dashboard';
    destino.search = '';
    return comCsp(NextResponse.redirect(destino));
  }

  return comCsp(response);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)'],
};
