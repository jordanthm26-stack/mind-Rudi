import { NextResponse, type NextRequest } from 'next/server';

// Premier filtre : sans cookie de session, on renvoie vers la connexion.
// La vraie vérification (session valide, rôle) se fait côté serveur dans chaque page et action.
const PUBLIC = ['/connexion', '/inscription', '/confidentialite', '/mentions-legales', '/cgv', '/api/health'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (!request.cookies.has('mind_session')) {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Non connecté' }, { status: 401 });
    return NextResponse.redirect(new URL('/connexion', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|brand/).*)'],
};
