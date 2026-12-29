'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Counter from './Counter';
import HeroImageSlider from './HeroImageSlider';
import { hrefWhatsappTombol } from '../lib/pesanWhatsapp';
import { localImageVersions } from '../lib/localImageVariants';

// Latar ini dipanggil langsung lewat CSS, jadi tidak melewati image loader yang
// biasanya menempelkan ?v=. Semua gambar di-cache immutable setahun, dan tanpa
// penanda versi pengunjung lama tidak pernah melihat latar yang diganti.
const LATAR_HERO = `/bg-hero/background-hero.webp?v=${localImageVersions['/bg-hero/background-hero.webp'] ?? ''}`;

interface HeroProps {
  /**
   * Ada SambutanLebaran di atasnya. Gambar Hero tidak lagi di layar pertama, jadi tidak
   * boleh berebut bandwidth dengan gambar ucapan; dan di tablet kolom kirinya butuh
   * ruang lebih supaya labelnya tidak tertutup tepi janur.
   */
  dibawahUcapan?: boolean;
}

export default function Hero({ dibawahUcapan = false }: HeroProps) {
  const [sparkInView, setSparkInView] = useState(false);
  const [lineLength, setLineLength] = useState<number | null>(null);
  const sparkRef = useRef<SVGSVGElement>(null);
  const lineRef = useRef<SVGPolylineElement>(null);

  useLayoutEffect(() => {
    if (lineRef.current) setLineLength(lineRef.current.getTotalLength());
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setSparkInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (sparkRef.current) observer.observe(sparkRef.current);
    return () => observer.disconnect();
  }, []);

  const stats = [
    {
      end: 500,
      suffix: '+',
      label: 'Perusahaan & Institusi',
    },
    {
      end: 10000,
      suffix: '+',
      label: 'Peserta Terlatih',
    },
    {
      end: 15,
      suffix: '+',
      label: 'Tahun Pengalaman',
    },
    {
      end: 98,
      suffix: '%',
      label: 'Kepuasan Klien',
    },
  ];

  return (
    <section
      className={`relative pt-[30px] ${dibawahUcapan ? 'md:pt-[72px] xl:pt-[50px]' : 'md:pt-[50px]'} pb-12 md:pb-20 overflow-hidden`}
      style={{
        backgroundImage: `url('${LATAR_HERO}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Latar section ini elemen LCP, dan latar CSS baru ditemukan browser setelah
          style terbaca. React mengangkat preload ini ke <head>, jadi gambarnya mulai
          diunduh selagi HTML masih diurai. */}
      {!dibawahUcapan && (
        <link
          rel="preload"
          as="image"
          href={LATAR_HERO}
          fetchPriority="high"
        />
      )}

      {/* White overlay */}
      <div className="absolute inset-0 bg-white/40 z-0" />
      <style>{`
        @keyframes fadeArea {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(24px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.94);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .spark-area {
          opacity: 0;
        }
        .spark-area.in-view {
          animation: fadeArea 2s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0s forwards;
        }
        .reveal {
          opacity: 0;
          animation: fadeInUp 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .reveal-scale {
          opacity: 0;
          animation: scaleIn 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .cta-btn {
          transition: transform 0.25s ease, box-shadow 0.25s ease, background-color 0.25s ease;
        }
        .cta-btn:hover {
          transform: translateY(-2px) scale(1.02);
        }
        .cta-btn:active {
          transform: translateY(0) scale(0.98);
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-12 items-center">
          {/* Kolom Kiri - Content */}
          {/* Tarikan ke atas baru mulai xl. Di bawah itu kolom ini bisa setinggi atau lebih
              tinggi dari kolom gambar, jadi tidak ada ruang kosong di atasnya: margin negatif
              akan mendorong label dan judul ke balik header. */}
          <div className="md:col-span-5 space-y-5 lg:space-y-6 xl:-mt-24">
            {/* Label */}
            <div
              className="flex items-center space-x-2 reveal"
              style={{ animationDelay: '0.05s' }}
            >
              <span className="relative flex w-1.5 h-1.5">
                <span className="animate-ping absolute inline-flex w-full h-full rounded-full bg-[#F5821F] opacity-75"></span>
                <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-[#F5821F]"></span>
              </span>
              <span className="text-[#AE5D16] font-semibold text-xs uppercase tracking-wider">
                The partner of digital Marketing
              </span>
            </div>

            {/* Ukuran sm sengaja lebih besar daripada md: di 640-767 teksnya masih selebar
                layar, sedangkan mulai md ia masuk kolom sempit di samping gambar. */}
            <h1
              className="text-[1.75rem] sm:text-4xl md:text-[1.625rem] lg:text-3xl xl:text-[2.5rem] font-bold leading-[1.15] tracking-tight reveal"
              style={{ animationDelay: '0.15s' }}
            >
              {/* Satu bungkus nowrap: di tablet kolomnya lebih sempit dari baris ini, dan tanpa
                  bungkus bersama tanda & jatuh sendirian ke baris berikutnya. */}
              <span className="md:whitespace-nowrap">
                <span className="text-[#F5821F]">Your Strategic Growth</span>{' '}
                <span className="text-[#0A1E3F]">&</span>
              </span>
              <br />
              <span className="text-[#0A1E3F] md:whitespace-nowrap">Digital Transformation</span>
              <br />
              <span className="text-[#0A1E3F] md:whitespace-nowrap">Partner</span>
            </h1>

            {/* Subheadline */}
            <p
              className="text-[13px] sm:text-[15px] md:text-[14px] leading-[1.7] max-w-[420px] sm:max-w-[560px] md:max-w-[420px] reveal"
              style={{ animationDelay: '0.3s' }}
            >
              <strong className="text-black font-bold">Untuk Perusahaan, Institusi, dan Organisasi di Indonesia</strong>
              <br />
              <span className="text-[#6B7280]">Melalui Strategic Consulting, Corporate Training, Digital Marketing, SEO, AI Search Optimization, dan Digital Transformation untuk meningkatkan revenue, efisiensi operasional, serta pertumbuhan bisnis yang terukur.</span>
            </p>

            {/* CTA Buttons */}
            <div
              className="flex flex-row flex-wrap gap-3 md:gap-4 pt-2 reveal"
              style={{ animationDelay: '0.45s' }}
            >
              <Link
                href={hrefWhatsappTombol('hero')}
                target="_blank"
                rel="noopener noreferrer"
                // flex-1 + basis yang sama: kedua tombol selebar, berdampingan kalau muat,
                // satu per baris kalau tidak. Border transparan menyamakan tingginya dengan
                // tombol bergaris di bawah (tanpa itu tombol ini 4px lebih pendek).
                className="cta-btn flex-1 basis-[180px] bg-[#0A1E3F] border-2 border-transparent text-white px-3 md:px-5 py-3 rounded-lg font-bold text-center hover:bg-[#0A1E3F]/90 shadow-md text-[11px] md:text-[12px]"
              >
                Konsultasi Gratis Sekarang
              </Link>
              <Link
                href="#portofolio"
                className="cta-btn flex-1 basis-[180px] bg-transparent text-[#F5821F] border-2 border-[#F5821F] px-3 md:px-5 py-3 rounded-lg font-bold text-center hover:bg-[#F5821F] hover:text-white shadow-md text-[11px] md:text-[12px]"
              >
                Lihat Portofolio Kami
              </Link>
            </div>
          </div>

          {/* Kolom Kanan - Image & Stats */}
          <div className="md:col-span-7 space-y-10 lg:pl-8">
            {/* Selebar penuh di HP, tempat gambar ada di bawah teks; batas 90% baru
                berlaku mulai md, saat kolom ini berdiri sendiri di sisi grid. */}
            <div className="relative max-w-full md:max-w-[90%] mx-auto md:ml-auto md:mr-0">
              <div
                className="relative rounded-3xl overflow-hidden shadow-2xl reveal-scale"
                style={{ animationDelay: '0.2s' }}
              >
                <HeroImageSlider priority={!dibawahUcapan} />
              </div>

              {/* Floating Card */}
              <div
                className="absolute bottom-2 right-2 bg-white rounded-xl shadow-2xl p-2 md:p-3 min-w-[110px] md:min-w-[140px] z-10 border border-gray-100 reveal"
                style={{ animationDelay: '0.6s' }}
              >
                <div className="text-left relative">
                  <p className="text-[10px] text-[#6B7280] font-semibold mb-0.5">
                    Business Growth
                  </p>
                  {/* Bukan hijau WhatsApp #25D366: sebagai teks kecil di atas putih
                      kontrasnya cuma 1.98:1. Warna yang sama digelapkan sampai 4.8:1. */}
                  <div className="text-[#17833F] text-sm md:text-xl font-extrabold flex items-center gap-1 mb-0.5">
                    <Counter end={300} prefix="+" suffix="%" /> <span className="text-xs md:text-sm">↑</span>
                  </div>
                  <p className="text-[9px] text-[#6B7280] mb-1">
                    Avg. Increase in Leads
                  </p>
                  {/* Mini sparkline */}
                  <svg ref={sparkRef} className="w-full h-5 md:h-8 mt-1" viewBox="0 0 100 30" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="gradient-hero" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#0A1E3F" stopOpacity="0.2" />
                        <stop offset="100%" stopColor="#0A1E3F" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <polyline
                      ref={lineRef}
                      points="0,25 15,20 30,22 45,15 60,18 75,8 90,10 100,2"
                      fill="none"
                      stroke="#0A1E3F"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{
                        strokeDasharray: lineLength ?? 150,
                        strokeDashoffset: sparkInView ? 0 : lineLength ?? 150,
                        transition: lineLength
                          ? 'stroke-dashoffset 2s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
                          : 'none',
                      }}
                    />
                    <polyline
                      className={`spark-area ${sparkInView ? 'in-view' : ''}`}
                      points="0,25 15,20 30,22 45,15 60,18 75,8 90,10 100,2 100,30 0,30"
                      fill="url(#gradient-hero)"
                    />
                  </svg>

                  {/* Orange circle icon */}
                  <div className="hidden md:flex absolute md:-bottom-8 md:-right-8 bg-[#F5821F] w-10 h-10 md:w-12 md:h-12 rounded-full items-center justify-center shadow-lg border-4 border-white">
                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats below image */}
            <div className="flex justify-between items-start gap-2">
              {stats.map((stat, index) => (
                <div
                  key={index}
                  className="text-center reveal"
                  style={{ animationDelay: `${0.7 + index * 0.1}s` }}
                >
                  <p className="text-2xl md:text-3xl lg:text-[2.5rem] font-bold text-[#0A1E3F] mb-1">
                    <Counter end={stat.end} suffix={stat.suffix} />
                  </p>
                  <p className="text-[10px] md:text-xs lg:text-sm text-[#6B7280] font-medium tracking-wide">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}