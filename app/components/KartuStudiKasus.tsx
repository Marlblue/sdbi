'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

export type StudiKasus = {
  logo: string;
  result: string;
  detail: string;
  resultColor: string;
  /** Cuplikan 8 detik tanpa suara di public/videos-portofolio, dipotong dari video aslinya. */
  cuplikan: string;
  /** Video lengkapnya, dibuka di tab baru saat kartu diklik. */
  reel: string;
};

/**
 * Kartu studi kasus yang memutar cuplikan video saat disorot.
 *
 * Videonya preload="none": tiga cuplikan baru diunduh saat orang benar-benar
 * menyorot kartunya, jadi beranda tidak menanggung beban video di muatan awal.
 * Di layar sentuh tidak ada hover, jadi di sana cuplikan diputar saat kartu
 * kelihatan di layar. Kalau pengguna minta gerak dikurangi, cuplikan tidak
 * diputar sama sekali dan kartu tetap berfungsi sebagai tautan.
 */
export default function KartuStudiKasus({ study }: { study: StudiKasus }) {
  const kartu = useRef<HTMLAnchorElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [aktif, setAktif] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (aktif) {
      // play() ditolak kalau browser memblokir autoplay; kartunya cukup tetap
      // menampilkan logo, tidak perlu ditangani lebih jauh.
      v.play().catch(() => setAktif(false));
    } else {
      v.pause();
    }
  }, [aktif]);

  useEffect(() => {
    const el = kartu.current;
    if (!el) return;
    if (!window.matchMedia('(hover: none)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pengamat = new IntersectionObserver(
      ([entri]) => setAktif(entri.isIntersecting),
      { threshold: 0.6 },
    );
    pengamat.observe(el);
    return () => pengamat.disconnect();
  }, []);

  const nyalakan = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setAktif(true);
  };

  return (
    <a
      ref={kartu}
      href={study.reel}
      target="_blank"
      rel="noopener noreferrer"
      onPointerEnter={(e) => e.pointerType === 'mouse' && nyalakan()}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setAktif(false)}
      onFocus={nyalakan}
      onBlur={() => setAktif(false)}
      aria-label={`${study.result}: tonton videonya di Instagram`}
      className="group relative bg-white rounded-2xl p-6 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843] transition duration-300 h-full flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-center mb-4 h-24">
        <Image
          src={study.logo}
          alt=""
          // Ukuran slot terbesar (h-20, w-auto), bukan ukuran logo
          // rata-rata: srcset dibuat dari angka ini. Dengan 160 logo
          // RS Permata yang 4:1 tampil 310px dari file 384px, buram
          // di layar retina.
          width={320}
          height={80}
          className="h-20 w-auto object-contain"
        />
      </div>
      {/* Selalu memesan dua baris, supaya kotak abu-abu sejajar walau
          judulnya cuma satu baris. */}
      <p
        className={`text-center font-bold text-base ${study.resultColor} mb-2 leading-snug min-h-[2.75rem] flex items-center justify-center`}
      >
        {study.result}
      </p>
      {/* mt-auto menempelkan kotak ke bawah, supaya ketiganya sejajar walau
          ada judul tiga baris. */}
      <div className="bg-gray-50 rounded-lg p-2 mt-auto border border-gray-100">
        <p className="text-xs text-[#6B7280] text-center">{study.detail}</p>
      </div>

      {/* Penanda bahwa kartu ini punya video, terlihat sebelum disorot. */}
      <span
        aria-hidden="true"
        className={`absolute top-3 right-3 w-8 h-8 rounded-full bg-[#0A1E3F]/80 text-white flex items-center justify-center transition-opacity duration-300 ${aktif ? 'opacity-0' : 'opacity-100'}`}
      >
        <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>

      {/* Video menutupi seluruh kartu, bukan cuma area logo: sumbernya vertikal 9:16,
          dan di kotak sekecil logo wajah orangnya terpotong habis. */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 transition-opacity duration-300 ${aktif ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        <video
          ref={video}
          src={study.cuplikan}
          muted
          loop
          playsInline
          preload="none"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-10">
          <p className="text-white text-sm font-bold leading-snug">{study.result}</p>
          <p className="text-white/80 text-xs mt-1 flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
            Tonton video lengkap
          </p>
        </div>
      </div>
    </a>
  );
}
