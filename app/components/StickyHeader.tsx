'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import MarqueeBar from './MarqueeBar';
import KetupatGantung from './KetupatGantung';
import type { MasaLebaran } from '../lib/lebaran';

// Id section yang dituju tautan jangkar di seluruh situs (Navbar, MarqueeBar, Hero, ...).
const ANCHOR_IDS = ['beranda', 'layanan', 'portofolio', 'artikel', 'konsultasi'];

// Halaman yang mendapat ketupat kecil di bawah header selama Lebaran. Didaftar satu per
// satu, bukan "semua kecuali", supaya tiket, invoice, sertifikat, checkout, dan artikel
// tidak pernah tertimpa hiasan. Beranda punya SambutanLebaran sendiri.
const HALAMAN_BERKETUPAT = ['/layanan', '/blog', '/e-course', '/karir', '/hubungi', '/profil-yoso-lukito'];

export default function StickyHeader({ lebaran }: { lebaran: MasaLebaran | null }) {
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

  // Header fixed (di luar alur dokumen), jadi tingginya dicadangkan dengan spacer supaya
  // konten tidak tertutup.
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

  // Gulir sampai atas section tepat di bawah header. Lewat JS, bukan scroll-margin-top, supaya
  // jaraknya benar dari mana pun navigasinya dipicu.
  const scrollToId = useCallback((id: string, behavior: ScrollBehavior = 'smooth') => {
    const target = document.getElementById(id);
    if (!target) return;
    const top = target.getBoundingClientRect().top + window.scrollY - headerHeightRef.current;
    // behavior eksplisit menimpa reset reduced-motion di globals.css, jadi preferensinya
    // dihormati ulang di sini.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: Math.max(top, 0), behavior: reduceMotion ? 'auto' : behavior });
  }, []);

  // Klik tautan #hash di seluruh situs (termasuk "/#id" dari halaman lain) ditangani di sini
  // supaya tinggi header ikut dihitung.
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

      // Section-nya tidak ada di halaman ini (mis. "Beranda" dari /blog). Link Next merusak
      // URL jadi hash ganda ("/#beranda#beranda") kalau berpindah rute, jadi dipakai navigasi
      // biasa; efek di bawah menangkap hash-nya di halaman tujuan.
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

  // Hash yang sudah ada saat halaman dimuat (tautan langsung, refresh).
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
        <MarqueeBar className="order-1" paused={menuOpen} lebaran={lebaran} />
        <Navbar className="order-2" onOpenChange={setMenuOpen} />
      </div>
      {/* Kelas ini tinggi header sebenarnya per breakpoint (marquee 46px + navbar
          54/74/86px), supaya ruangnya sudah benar sejak render server; mulai dari 0
          membuat halaman bergeser saat hidrasi (CLS 0.12). Nilai terukur mengambil alih
          setelah ada, kalau marquee terlipat atau font terlambat. */}
      <div
        className={headerHeight ? undefined : 'h-[100px] md:h-[120px] lg:h-[132px]'}
        style={headerHeight ? { height: headerHeight } : undefined}
      />
      {/* Di luar header yang fixed, jadi ketupatnya ikut tergulir. Ukurannya dijaga
          supaya ujung ekornya berhenti di atas judul halaman (judul E-Course hampir selebar layar). */}
      {lebaran && HALAMAN_BERKETUPAT.includes(pathname) && (
        <div aria-hidden="true" className="pointer-events-none relative z-20 [--k:60px] md:[--k:96px] xl:[--k:122px]">
          <div className="absolute top-0 right-1 w-(--k) md:right-[1.5%]">
            <KetupatGantung src="/lebaran/ketupat-2.webp" lebar="var(--k)" naik={0.62} sizes="122px" />
          </div>
        </div>
      )}
    </>
  );
}
