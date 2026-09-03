import type { ReactNode } from 'react';

/**
 * Deretan yang bergulir tanpa ujung, dipakai tiga kali di /sts-landing-page
 * (logo klien, kartu solusi, reels testimoni).
 *
 * Isinya dirender dua kali karena itulah yang membuat putarannya mulus: begitu
 * animasi menggeser track sejauh -50%, set kedua sudah berada persis di posisi
 * awal set pertama, jadi lompatan balik ke 0 tidak terlihat. Keyframes-nya di
 * globals.css (`.sts-marquee`), termasuk penghentian untuk prefers-reduced-motion.
 *
 * Salinannya `aria-hidden` supaya pembaca layar tidak membacakan seluruh daftar
 * dua kali: bagi mereka gandaan itu tidak menambah informasi apa pun, cuma
 * pengulangan. `display: contents` dipakai supaya pembungkusnya tidak ikut jadi
 * kotak flex dan merusak jarak antar kartu.
 */
export default function StsMarquee({
  durasiDetik,
  jarak = 'gap-6',
  ratakan = 'items-stretch',
  children,
}: {
  durasiDetik: number;
  /** Kelas gap Tailwind; tiap marquee punya kerapatan yang berbeda. */
  jarak?: string;
  /** Kelas items-* Tailwind; bawaan stretch supaya kartu solusi sama tinggi. */
  ratakan?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative w-full overflow-hidden">
      <div
        className={`sts-marquee ${ratakan} py-2 ${jarak}`}
        style={{ animationDuration: `${durasiDetik}s` }}
      >
        {children}
        <div className="contents" aria-hidden>
          {children}
        </div>
      </div>
    </div>
  );
}
