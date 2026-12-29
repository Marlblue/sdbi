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

export default function HeroImageSlider({ priority = true }: { priority?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  // Slide 2-4 ada di viewport sejak awal (bertumpuk dengan opacity 0), jadi `loading="lazy"`
  // tidak menahannya: keempatnya berebut bandwidth saat render pertama, 206 KB di antaranya
  // tak terlihat empat detik. Hanya slide 1 yang dirender sampai browser senggang, supaya
  // bandwidth-nya untuk latar hero (elemen LCP).
  const [restMounted, setRestMounted] = useState(false);
  // Begitu pengunjung memilih gambar sendiri, putaran otomatis berhenti.
  // Tombol indikator inilah cara menghentikan gerakan yang berulang tanpa
  // akhir, tanpa menambah tombol jeda terpisah di atas foto.
  const [dipilihSendiri, setDipilihSendiri] = useState(false);

  useEffect(() => {
    const mount = () => setRestMounted(true);
    if (typeof requestIdleCallback === 'function') {
      // timeout itu batas atas: di thread yang sibuk pun harus jalan sebelum putaran pertama (4 detik).
      const handle = requestIdleCallback(mount, { timeout: 2000 });
      return () => cancelIdleCallback(handle);
    }
    const handle = setTimeout(mount, 1500);
    return () => clearTimeout(handle);
  }, []);

  // Berputar sebelum slide lain ada membuat slide 1 memudar ke kosong, jadi timer menunggunya.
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
    // 16:9 hanya di sm: gambarnya selebar layar di sana, dan dengan 4:3 tingginya
    // mendorong angka statistik keluar dari layar pertama.
    <div ref={ref} className="relative w-full aspect-[4/3] sm:aspect-video md:aspect-[4/3]">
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
          priority={priority && index === 0}
        />
      ))}

      {/* Slide indicators. Padding 9px di sekeliling titik 6px membuat tiap tombol
          24×24px (batas minimum WCAG 2.2 target size); jarak antartitik datang dari
          padding itu, jadi wadahnya tanpa gap. bottom-[3px] + 9px menaruh titiknya di
          bottom-3 seperti sebelumnya. Di bawah lg rata kiri: di tengah, titik terakhir tertutup
          kartu "Business Growth" dan tidak bisa ditekan. */}
      <div className="absolute bottom-[3px] left-4 lg:left-1/2 lg:-translate-x-1/2 flex z-10">
        {SLIDES.map((slide, index) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => pilih(index)}
            aria-label={`Tampilkan foto ${index + 1} dari ${SLIDES.length}`}
            aria-current={index === active}
            className="p-[9px] rounded-full focus-visible:outline-2 focus-visible:outline-white"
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
