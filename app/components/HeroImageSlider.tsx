'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

const SLIDES = [
  {
    src: '/hero-images/hero-slide-1.webp',
    alt: 'Karyawan Iconnet berbusana adat daerah mengikuti sesi pelatihan',
  },
  {
    src: '/hero-images/hero-slide-2.webp',
    alt: 'Foto bersama peserta pelatihan PLN Icon Plus dan Danantara Indonesia',
  },
  {
    src: '/hero-images/hero-slide-3.webp',
    alt: 'Foto bersama peserta Pendampingan Program Pemberdayaan Ekonomi Keluarga, Kementerian Kependudukan dan Pembangunan Keluarga/BKKBN',
  },
  {
    src: '/hero-images/hero-slide-4.webp',
    alt: 'Rapat bersama Deputi Bidang Usaha Mikro, Kementerian UMKM RI',
  },
];

const INTERVAL_MS = 4000;

export default function HeroImageSlider() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  // Slides 2-4 sit in the viewport from the start, stacked under slide 1 at
  // opacity 0. `loading="lazy"` does not hold them back there: the browser
  // loads anything that intersects the viewport, so all four raced on first
  // paint at High priority, 286 KB of which 206 KB is invisible for the next
  // four seconds. Rendering only slide 1 until the main thread goes idle keeps
  // that bandwidth for the hero background, which is the LCP element.
  const [restMounted, setRestMounted] = useState(false);
  // Begitu pengunjung memilih gambar sendiri, putaran otomatis berhenti.
  // Tombol indikator inilah cara menghentikan gerakan yang berulang tanpa
  // akhir, tanpa menambah tombol jeda terpisah di atas foto.
  const [dipilihSendiri, setDipilihSendiri] = useState(false);

  useEffect(() => {
    const mount = () => setRestMounted(true);
    if (typeof requestIdleCallback === 'function') {
      // The timeout is the ceiling, not the target: on a busy main thread the
      // callback still has to fire well before the first rotation at 4s.
      const handle = requestIdleCallback(mount, { timeout: 2000 });
      return () => cancelIdleCallback(handle);
    }
    const handle = setTimeout(mount, 1500);
    return () => clearTimeout(handle);
  }, []);

  // Rotating before the other slides exist would fade slide 1 out to nothing,
  // so the timer waits for them.
  useEffect(() => {
    const el = ref.current;
    if (!el || !restMounted || dipilihSendiri) return;

    // Aturan reduced-motion di globals.css cuma memendekkan transisinya, jadi
    // tanpa pemeriksaan ini gambarnya tetap berganti tiap 4 detik, malah
    // mendadak tanpa fade. Yang meminta gerakan dikurangi mendapat slide 1
    // diam, dan tetap bisa berpindah lewat tombol indikator.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Berputar hanya selama slider terlihat dan tabnya aktif. Selebihnya
    // tidak ada yang menonton, dan tiap putaran tetap memicu render ulang.
    let terlihat = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    const perbarui = () => {
      const jalan = terlihat && document.visibilityState === 'visible';
      if (jalan && !timer) {
        timer = setInterval(() => setActive((prev) => (prev + 1) % SLIDES.length), INTERVAL_MS);
      } else if (!jalan && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      terlihat = entry.isIntersecting;
      perbarui();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', perbarui);
    perbarui();

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', perbarui);
      clearInterval(timer);
    };
  }, [restMounted, dipilihSendiri]);

  const pilih = (index: number) => {
    setRestMounted(true);
    setDipilihSendiri(true);
    setActive(index);
  };

  return (
    <div ref={ref} className="relative w-full aspect-[4/3]">
      {SLIDES.slice(0, restMounted ? SLIDES.length : 1).map((slide, index) => (
        <Image
          key={slide.src}
          src={slide.src}
          alt={slide.alt}
          // Gambar yang sedang tersembunyi (opacity 0) tidak ikut dibacakan.
          aria-hidden={index !== active}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className={`object-cover transition-opacity duration-1000 ease-in-out ${
            index === active ? 'opacity-100' : 'opacity-0'
          }`}
          priority={index === 0}
        />
      ))}

      {/* Slide indicators. Padding tombol menggantikan gap-1.5 yang dulu
          (3px kiri + 3px kanan = jarak 6px yang sama) dan bottom-1.5 + py-1.5
          menaruh titiknya di bottom-3 seperti sebelumnya: tampilannya tidak
          bergeser, tapi bidang ketuknya lebih besar dari titiknya. */}
      <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex z-10">
        {SLIDES.map((slide, index) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => pilih(index)}
            aria-label={`Tampilkan foto ${index + 1} dari ${SLIDES.length}`}
            aria-current={index === active}
            className="px-[3px] py-1.5 rounded-full focus-visible:outline-2 focus-visible:outline-white"
          >
            <span
              className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                index === active ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
