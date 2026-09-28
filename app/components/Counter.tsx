'use client';

import { useEffect, useRef } from 'react';

const DURATION_MS = 2000;

function format(n: number) {
  return n.toLocaleString('id-ID');
}

/**
 * Angka statistik yang menghitung naik saat pertama terlihat.
 *
 * Server me-render angka AKHIR, bukan 0. Versi sebelumnya mulai dari 0 dan
 * baru naik setelah JS jalan, jadi mesin pencari, pratinjau tautan, dan HP
 * yang lambat memuat JS melihat "0 Klien" di statistik.
 *
 * Animasinya menulis langsung ke node teks, bukan lewat state: 2 detik
 * setState per frame me-render ulang komponen ~120 kali untuk angka yang
 * cuma dekorasi.
 */
export default function Counter({ end, prefix = '', suffix = '' }: { end: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const angkaRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    // Node teks milik React sendiri, diubah nilainya di tempat. Mengganti
    // textContent akan membuang node itu dan membuat React memegang node
    // yang sudah lepas dari halaman.
    const teks = angkaRef.current?.firstChild;
    if (!el || !teks) return;

    // Hitungan JS tidak ikut diredam aturan reduced-motion di globals.css,
    // yang hanya menjangkau animasi dan transisi CSS.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Angka yang sudah terlihat dibiarkan: menurunkannya ke 0 lalu menghitung
    // naik lagi terbaca sebagai kedip, alasan yang sama seperti di
    // AnimateOnScroll. Yang boleh direset hanya yang belum pernah dilihat
    // orang: masih di bawah layar, atau masih disembunyikan animasi masuk
    // `.reveal` di hero (opacity 0 sampai jedanya habis). checkVisibility
    // yang tidak didukung dianggap "sudah terlihat", jadi jatuhnya ke angka
    // diam, bukan ke kedip.
    const diBawahLayar = el.getBoundingClientRect().top >= window.innerHeight;
    const masihTersembunyi =
      typeof el.checkVisibility === 'function' && !el.checkVisibility({ opacityProperty: true });
    if (!diBawahLayar && !masihTersembunyi) return;

    teks.nodeValue = format(0);
    let frame = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();

        let mulai: number | undefined;
        const step = (timestamp: number) => {
          mulai ??= timestamp;
          const progress = Math.min((timestamp - mulai) / DURATION_MS, 1);
          const easeOut = progress * (2 - progress);
          teks.nodeValue = format(progress < 1 ? Math.floor(easeOut * end) : end);
          if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      teks.nodeValue = format(end);
    };
  }, [end]);

  // Pembaca layar mendapat angka akhirnya sekali, bukan setiap angka antara
  // yang lewat selama hitungan berjalan.
  return (
    <span ref={ref}>
      <span aria-hidden="true">
        {prefix}
        <span ref={angkaRef}>{format(end)}</span>
        {suffix}
      </span>
      <span className="sr-only">
        {prefix}
        {format(end)}
        {suffix}
      </span>
    </span>
  );
}
