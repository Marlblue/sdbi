'use client';

import Link from 'next/link';
import { whatsappHref } from '../lib/support';
import { pesanMarquee } from '../lib/pesanWhatsapp';
import type { MasaLebaran } from '../lib/lebaran';

interface MarqueeItem {
  text: string;
  cta?: { label: string; href: string };
}

interface MarqueeBarProps {
  items?: MarqueeItem[];
  speed?: number; // seconds for one full loop
  className?: string;
  /** Berhenti dan tak terlihat, misalnya selama menu HP terbuka. */
  paused?: boolean;
  /** Selama masa Lebaran, ucapannya jadi item pertama. */
  lebaran?: MasaLebaran | null;
}

const defaultItems: MarqueeItem[] = [
  {
    text: 'Free Business Consultation',
    cta: { label: 'Konsultasi Sekarang', href: whatsappHref(pesanMarquee('Free Business Consultation')) },
  },
  {
    text: 'Social Media Specialist Academy',
    cta: { label: 'Hubungi Kami', href: whatsappHref(pesanMarquee('Social Media Specialist Academy')) },
  },
  {
    text: 'Corporate Training',
    cta: { label: 'Hubungi Kami', href: whatsappHref(pesanMarquee('Corporate Training')) },
  },
  {
    text: 'Business Speaker',
    cta: { label: 'Hubungi Kami', href: whatsappHref(pesanMarquee('Business Speaker')) },
  },
  {
    text: 'Digital Marketing Workshop',
    cta: { label: 'Hubungi Kami', href: whatsappHref(pesanMarquee('Digital Marketing Workshop')) },
  },
  {
    text: 'Business Seminar',
    cta: { label: 'Hubungi Kami', href: whatsappHref(pesanMarquee('Business Seminar')) },
  },
];

export default function MarqueeBar({ items = defaultItems, speed = 28, className = '', paused = false, lebaran = null }: MarqueeBarProps) {
  const semuaItem: MarqueeItem[] = lebaran
    ? [{ text: `Selamat Hari Raya Idulfitri ${lebaran.hijriah} H. Mohon maaf lahir dan batin.` }, ...items]
    : items;
  // Durasinya ikut bertambah, supaya item tambahan tidak mempercepat gulirannya.
  const durasi = (speed * semuaItem.length) / items.length;
  // Item digandakan supaya putarannya bersambung
  const loopItems = [...semuaItem, ...semuaItem];

  return (
    <div className={`relative z-[60] bg-[#0A1E3F] text-white overflow-hidden ${className}`}>
      <style>{`
        @keyframes marqueeScroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .marquee-track {
          display: flex;
          width: max-content;
          animation: marqueeScroll ${durasi}s linear infinite;
        }
        /* focus-within: pengguna keyboard yang men-Tab ke salah satu tautan
           harus bisa membacanya sebelum tautan itu bergeser keluar layar. */
        .marquee-wrapper:hover .marquee-track,
        .marquee-wrapper:focus-within .marquee-track {
          animation-play-state: paused;
        }
      `}</style>

      {/* invisible, bukan hidden/unmount: tinggi bar tetap sama (spacer
          StickyHeader tidak bergeser) dan posisi gulirnya lanjut dari titik
          yang sama saat menu ditutup. */}
      <div className={`marquee-wrapper ${paused ? 'invisible' : ''}`}>
        <div
          className="marquee-track py-2.5"
          style={paused ? { animationPlayState: 'paused' } : undefined}
        >
          {loopItems.map((item, index) => {
            // Salinan kedua hanya ada supaya putarannya tersambung mulus. Bagi
            // pembaca layar dan tombol Tab ia duplikat: tanpa ini keenam item
            // dibacakan dua kali dan ada dua belas tautan untuk dilewati.
            const salinan = index >= semuaItem.length;
            return (
              <div
                key={index}
                className="flex items-center flex-shrink-0 px-6"
                aria-hidden={salinan || undefined}
              >
                <span className="text-xs md:text-sm font-medium whitespace-nowrap">
                  {item.text}
                </span>
                {item.cta && (
                  <Link
                    href={item.cta.href}
                    tabIndex={salinan ? -1 : undefined}
                    {...(item.cta.href.startsWith('http')
                      ? { target: '_blank', rel: 'noopener noreferrer' }
                      : {})}
                    className="ml-4 inline-flex items-center gap-1 bg-transparent border border-[#F5821F] text-[#F5821F] hover:bg-[#F5821F] hover:text-white transition-colors rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap"
                  >
                    {item.cta.label}
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17L17 7M7 7h10v10" />
                    </svg>
                  </Link>
                )}
                <span className="mx-6 text-white/20" aria-hidden="true">•</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}