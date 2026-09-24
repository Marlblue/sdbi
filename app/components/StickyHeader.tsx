'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import MarqueeBar from './MarqueeBar';

// Section ids that anchor links across the site jump to (Navbar, MarqueeBar,
// Hero, FounderProfile, Portfolio, ...)
const ANCHOR_IDS = ['beranda', 'layanan', 'portofolio', 'artikel', 'konsultasi'];

export default function StickyHeader() {
  const [headerHeight, setHeaderHeight] = useState(0);
  const headerRef = useRef<HTMLDivElement>(null);
  const headerHeightRef = useRef(0);

  // Marquee dihentikan dan disembunyikan selama menu HP terbuka. Menu layar
  // penuh semestinya menutupinya, tapi di sebagian browser HP elemen yang
  // sedang dianimasikan transform tetap tergambar di atas lapisan lain, dan
  // pengunjung melihat marquee berjalan di atas menu.
  const [menuOpen, setMenuOpen] = useState(false);
  // Navbar menutup menunya sendiri saat halaman berganti tanpa lewat
  // onOpenChange, jadi keadaan di sini ikut direset dengan pola yang sama.
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  // Header is fixed (out of document flow), so reserve its height with a
  // spacer to keep the page content from rendering underneath it.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    const updateHeight = () => {
      const height = el.offsetHeight;
      setHeaderHeight(height);
      headerHeightRef.current = height;
    };
    updateHeight();

    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Scroll so the target section's top lands just below the fixed header.
  // Done in JS (rather than CSS scroll-margin-top) so the offset is always
  // correct regardless of how the navigation was triggered.
  const scrollToId = useCallback((id: string, behavior: ScrollBehavior = 'smooth') => {
    const target = document.getElementById(id);
    if (!target) return;
    const top = target.getBoundingClientRect().top + window.scrollY - headerHeightRef.current;
    // An explicit behavior here overrides the CSS reduced-motion reset in
    // globals.css, so the preference has to be honoured again in JS.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: Math.max(top, 0), behavior: reduceMotion ? 'auto' : behavior });
  }, []);

  // Intercept clicks on any #hash link across the site (including "/#id"
  // links used to jump home from other pages) so the fixed header is
  // accounted for, instead of relying on the framework's default scroll.
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement)?.closest?.('a[href*="#"]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      const hashIndex = href.indexOf('#');
      if (hashIndex === -1) return;
      const path = href.slice(0, hashIndex);
      const id = href.slice(hashIndex + 1);
      if (path && path !== '/' && path !== window.location.pathname) return;
      if (!id || !ANCHOR_IDS.includes(id)) return;

      if (document.getElementById(id)) {
        e.preventDefault();
        history.pushState(null, '', `#${id}`);
        scrollToId(id);
        return;
      }

      // Target section isn't on this page (e.g. clicking "Beranda" from
      // /blog). Next's Link mangles the URL into a double hash ("/#beranda#beranda")
      // when a hash-only href also crosses routes, so force a plain
      // navigation instead: the destination page's own mount effect
      // below picks up the clean hash and applies the header offset.
      if (window.location.pathname !== '/') {
        // Menu Navbar (data-navbar) menangani sendiri perpindahan ini lewat
        // router, tanpa muat ulang penuh: lebih cepat, marquee tidak mulai
        // ulang, dan di HP animasi garisnya tidak terpotong.
        if (anchor.hasAttribute('data-navbar')) return;
        e.preventDefault();
        // Navigasi biasa memang yang dituju di sini, jadi saran lint untuk
        // memakai router.push() justru mengembalikan bug hash ganda yang
        // dijelaskan di komentar atas.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = `/#${id}`;
      }
    };
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [scrollToId]);

  // Handle a hash already present on initial load (direct link, refresh).
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id || !ANCHOR_IDS.includes(id)) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => scrollToId(id, 'auto'));
    });
  }, [scrollToId]);

  return (
    <>
      <div ref={headerRef} className="fixed top-0 left-0 right-0 z-[100] flex flex-col">
        <MarqueeBar className="order-1" paused={menuOpen} />
        <Navbar className="order-2" onOpenChange={setMenuOpen} />
      </div>
      {/* The spacer's height is only known after the effect above measures the
          header, and starting at 0 pushed the whole page up on first paint and
          back down on hydration: a 0.12 layout shift, the site's entire CLS.
          These classes are the header's real height per breakpoint (marquee 46px
          + navbar 54/74/86px), so the reserved space is right from the server
          render; the measured value takes over once it exists, in case the
          marquee wraps or a font lands late. */}
      <div
        className={headerHeight ? undefined : 'h-[100px] md:h-[120px] lg:h-[132px]'}
        style={headerHeight ? { height: headerHeight } : undefined}
      />
    </>
  );
}
