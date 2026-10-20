import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const CANONICAL_HOST = 'sekolahdigitalbisnis.com';

// www dialihkan ke domain telanjang supaya Google tidak mengindeks tiap halaman dua kali.
// Redirect di next.config.ts tidak menjangkau `/`: beranda prerender disajikan langsung
// dari cache rute, melewati lapisan redirect. Proxy berjalan sebelum cache itu, jadi di
// sinilah beranda tertangkap; aturan di next.config tinggal cadangan.
export function proxy(request: NextRequest) {
  const host = request.headers.get('host')?.split(':')[0];
  if (host !== `www.${CANONICAL_HOST}`) return NextResponse.next();

  const url = new URL(request.url);
  url.protocol = 'https:';
  url.host = CANONICAL_HOST;
  url.port = '';
  return NextResponse.redirect(url, 308);
}

export const config = {
  // Aset statis tidak membawa peringkat, jadi tidak perlu diperiksa host-nya satu per satu.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
