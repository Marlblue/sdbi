import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const CANONICAL_HOST = 'sekolahdigitalbisnis.com';

// The www host and the bare domain both answer, so Google indexes every page
// twice. The redirect in next.config.ts folds www into the bare domain for
// every route except one: `/` is a prerendered page served straight from the
// full-route cache, which short-circuits the routing layer the redirect rules
// live in. The cache is keyed by host, so www kept serving its own stale copy
// — a year of `s-maxage` away from ever picking the canonical tag up.
//
// The proxy runs ahead of that cache, so it is the one place the root can be
// caught. Everything else it would duplicate is harmless: the next.config rule
// simply never sees a www request any more.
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
  // Static assets are served straight off disk and never carry ranking, so
  // they stay out of the matcher rather than paying for a host check each.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
