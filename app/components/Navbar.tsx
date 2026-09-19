'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { lockPageScroll } from '../lib/scrollLock';
import { hrefWhatsappTombol } from '../lib/pesanWhatsapp';

interface NavbarProps {
  className?: string;
  onOpenChange?: (open: boolean) => void;
}

export default function Navbar({ className = '', onOpenChange }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const [closeBtnPos, setCloseBtnPos] = useState({ top: 16, right: 16 });

  const menuItems = [
    { label: 'Beranda', href: '/#beranda' },
    { label: 'Layanan', href: '/layanan' },
    { label: 'E-Course', href: '/e-course' },
    { label: 'Portofolio', href: '/profil-yoso-lukito' },
    { label: 'Artikel', href: '/blog' },
    { label: 'Hubungi Kami', href: '/hubungi' },
  ];

  const toggleMobile = (next: boolean) => {
    setMobileOpen(next);
    onOpenChange?.(next);
  };

  const pathname = usePathname();

  /**
   * Whether a menu item points at the page currently open, so its underline
   * can stay lit instead of only appearing on hover.
   *
   * Beranda's href carries a #beranda hash, so it matches the root path and
   * nothing else. The rest match on prefix, which is what keeps "E-Course"
   * marked while the buyer is on a product page at /e-course/<slug> rather
   * than only on the listing.
   *
   * Articles are the one gap: they live at /<slug>, not /blog/<slug>, so from
   * here they are indistinguishable from any other root-level page. Marking
   * "Artikel" on them would need the slug list the Navbar does not have.
   */
  const isActive = (href: string): boolean => {
    if (href.startsWith('/#')) return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        setScrolled(window.scrollY > 12);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    return lockPageScroll();
  }, [mobileOpen]);

  useEffect(() => {
    if (mobileOpen && hamburgerRef.current) {
      const rect = hamburgerRef.current.getBoundingClientRect();
      setCloseBtnPos({
        top: rect.top,
        right: window.innerWidth - rect.right,
      });
    }
  }, [mobileOpen]);

  return (
    <nav
      className={`sticky top-0 z-[65] bg-white transition-shadow duration-300 ${scrolled ? 'shadow-md' : 'shadow-none'
        } ${className}`}
    >
      <style>{`
        .nav-link {
          position: relative;
        }
        .nav-link::after {
          content: '';
          position: absolute;
          left: 0;
          bottom: -4px;
          width: 0%;
          height: 2px;
          background-color: #F5821F;
          transition: width 0.25s ease;
        }
        .nav-link:hover::after,
        .nav-link-active::after {
          width: 100%;
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative z-[80] flex justify-between items-center py-1.5 md:py-2">
          {/* Logo */}
          <div className="flex-shrink-0 flex items-center">
            <Link
              href="/"
              className="relative block w-[170px] md:w-[220px] lg:w-[260px] h-[42px] md:h-[58px] lg:h-[70px] overflow-hidden"
            >
              <Image
                src="/logos-navbar/logo-sdbi-new.webp"
                alt="Sekolah Digital Bisnis Indonesia"
                fill
                sizes="(max-width: 768px) 170px, (max-width: 1024px) 220px, 260px"
                className="object-cover object-center mix-blend-multiply"
                priority
              />
            </Link>
          </div>

          {/* Menu Desktop & CTA */}
          <div className="hidden lg:flex items-center">
            <div className="flex items-center space-x-6">
              {menuItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className={`nav-link transition-colors font-medium text-sm hover:text-[#0A1E3F] ${
                    isActive(item.href)
                      ? 'nav-link-active text-[#0A1E3F]'
                      : 'text-gray-700'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <Link
              href={hrefWhatsappTombol('navbar')}
              data-wa="navbar"
              target="_blank"
              rel="noopener noreferrer"
              className="animate-cta-pulse bg-[#0A1E3F] text-white px-6 py-2.5 rounded-xl font-medium hover:bg-[#0A1E3F]/90 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 text-sm shadow-md whitespace-nowrap ml-4"
            >
              Konsultasi Sekarang
            </Link>
          </div>

          {/* Mobile/tablet hamburger */}
          <button
            ref={hamburgerRef}
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
            onClick={() => toggleMobile(!mobileOpen)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <svg className="w-6 h-6 text-[#0A1E3F]" viewBox="0 0 24 24" fill="none">
                <line x1="5" y1="5" x2="19" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="19" y1="5" x2="5" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg className="w-6 h-6 text-[#0A1E3F]" viewBox="0 0 24 24" fill="none">
                <line x1="4" y1="6" x2="20" y2="6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="4" y1="12" x2="20" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="4" y1="18" x2="20" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile full-screen menu.
            No `mounted` guard needed: mobileOpen only ever becomes true from a
            click, so this never runs during SSR or the hydration pass, which
            is the only thing createPortal needs protecting from. */}
        {mobileOpen && createPortal(
          <div className="lg:hidden fixed inset-0 z-[9999] bg-white overscroll-contain">
            <button
              className="fixed p-2 rounded-lg hover:bg-gray-100 transition-colors"
              style={{ top: closeBtnPos.top, right: closeBtnPos.right }}
              onClick={() => toggleMobile(false)}
              aria-label="Close menu"
            >
              <svg className="w-6 h-6 text-[#0A1E3F]" viewBox="0 0 24 24" fill="none">
                <line x1="5" y1="5" x2="19" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="19" y1="5" x2="5" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            {/* overscroll-contain: kalau daftar menu mentok di ujung (layar
                pendek/landscape), gulirannya tidak merambat ke halaman. */}
            <div className="flex flex-col h-full px-6 pt-28 pb-10 overflow-y-auto overscroll-contain">
              <div className="flex-1 flex flex-col gap-10">
                {menuItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive(item.href) ? 'page' : undefined}
                    className={`inline-block w-fit pb-1.5 text-2xl font-bold border-b-2 transition-colors hover:text-[#F5821F] hover:border-[#F5821F] ${
                      isActive(item.href)
                        ? 'text-[#F5821F] border-solid border-[#F5821F]'
                        : 'text-[#0A1E3F] border-dashed border-gray-300'
                    }`}
                    onClick={() => toggleMobile(false)}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              <div className="pt-6">
                <Link
                  href={hrefWhatsappTombol('navbar_mobile')}
                  data-wa="navbar_mobile"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="animate-cta-pulse block bg-[#0A1E3F] text-white px-6 py-3.5 rounded-xl font-medium text-center hover:bg-[#0A1E3F]/90 transition-colors text-sm shadow-md"
                  onClick={() => toggleMobile(false)}
                >
                  Konsultasi Sekarang
                </Link>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    </nav>
  );
}