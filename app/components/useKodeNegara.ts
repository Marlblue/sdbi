'use client';

import { useEffect, useRef, useState } from 'react';
import { cariNegara, countries, type Country } from './countryCodes';

/**
 * Perilaku dropdown kode telepon: buka/tutup, kotak cari, navigasi papan ketik,
 * dan klik di luar.
 *
 * Diangkat dari CTAForm waktu formulir konsultasi butuh dropdown yang sama.
 * Yang dibagi sengaja cuma logikanya, bukan tampilannya: kedua formulir itu
 * beda gaya isian (garis bawah di CTAForm, kotak di /konsultasi), jadi satu
 * komponen bersama akan berakhir sebagai daftar prop gaya yang panjang. Yang
 * mahal untuk disalin dua kali justru bagian ini: urutan tombol panah, Enter
 * yang tidak boleh ikut mengirim form, dan pembersihan kueri saat ditutup.
 *
 * Nilai negara yang terpilih TIDAK disimpan di sini, melainkan tetap milik
 * pemanggil lewat `iso2` dan `onPilih`. Di CTAForm nilai itu satu paket dengan
 * isian lain di dalam satu state form, dan menariknya ke sini akan memaksa
 * formulir itu diubah lebih jauh dari yang perlu.
 */
export function useKodeNegara(iso2: string, onPilih: (iso2: string) => void) {
  const [terbuka, setTerbuka] = useState(false);
  const [kueri, setKueri] = useState('');
  const [aktif, setAktif] = useState(0);
  const wadahRef = useRef<HTMLDivElement>(null);
  const pemicuRef = useRef<HTMLButtonElement>(null);
  const daftarRef = useRef<HTMLUListElement>(null);

  const hasilCari = cariNegara(countries, kueri);
  const terpilih: Country =
    countries.find((c) => c.iso2 === iso2) ?? countries.find((c) => c.iso2 === 'ID')!;

  // Kueri dikosongkan setiap kali ditutup: membuka lagi lalu melihat daftar
  // yang masih tersaring sisa ketikan tadi terasa seperti negaranya hilang.
  const tutup = () => {
    setTerbuka(false);
    setKueri('');
    setAktif(0);
  };

  const pilih = (kode: string) => {
    onPilih(kode);
    tutup();
    pemicuRef.current?.focus();
  };

  useEffect(() => {
    if (!terbuka) return;
    const klikDiLuar = (e: MouseEvent) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target as Node)) {
        // Setter langsung, bukan tutup(): fungsi itu dibuat ulang tiap render
        // dan akan memaksa listener ini dipasang ulang terus.
        setTerbuka(false);
        setKueri('');
        setAktif(0);
      }
    };
    document.addEventListener('mousedown', klikDiLuar);
    return () => document.removeEventListener('mousedown', klikDiLuar);
  }, [terbuka]);

  useEffect(() => {
    if (!terbuka) return;
    daftarRef.current
      ?.querySelector<HTMLElement>(`[data-index="${aktif}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [terbuka, aktif]);

  const tekanTombol = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAktif((i) => Math.min(i + 1, hasilCari.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAktif((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      // Tanpa preventDefault, Enter di kotak cari ikut mengirim form.
      e.preventDefault();
      const c = hasilCari[aktif];
      if (c) pilih(c.iso2);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      tutup();
      pemicuRef.current?.focus();
    }
  };

  return {
    terbuka,
    setTerbuka,
    kueri,
    setKueri,
    aktif,
    setAktif,
    wadahRef,
    pemicuRef,
    daftarRef,
    hasilCari,
    terpilih,
    tutup,
    pilih,
    tekanTombol,
  };
}
