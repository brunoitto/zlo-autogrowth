import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/** Next 16 renomeou `middleware` para `proxy`. Roda antes de cada rota para
 * renovar o token do Supabase, que expira em uma hora. Sem isto o usuário é
 * deslogado no meio do uso.
 *
 * O redirecionamento aqui é conveniência, não segurança: quem protege os dados
 * é o RLS no banco mais a checagem de sessão em cada página. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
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

  if (!user && pathname.startsWith('/dashboard')) {
    const destino = request.nextUrl.clone();
    destino.pathname = '/entrar';
    destino.searchParams.set('proximo', pathname);
    return NextResponse.redirect(destino);
  }

  if (user && (pathname === '/entrar' || pathname === '/criar-conta')) {
    const destino = request.nextUrl.clone();
    destino.pathname = '/dashboard';
    destino.search = '';
    return NextResponse.redirect(destino);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)'],
};
