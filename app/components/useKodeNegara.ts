'use client';

import { useEffect, useRef, useState } from 'react';
import { cariNegara, countries, negaraAtauIndonesia, type Country } from './countryCodes';

/**
 * Perilaku dropdown kode telepon di PemilihKodeNegara: buka/tutup, kotak cari, navigasi
 * papan ketik (Enter tidak boleh ikut mengirim form), dan klik di luar.
 *
 * Negara yang terpilih TIDAK disimpan di sini, melainkan tetap milik pemanggil lewat `iso2`
 * dan `onPilih`, karena di formulir nilai itu satu paket dengan isian lain.
 */
export function useKodeNegara(iso2: string, onPilih: (iso2: string) => void) {
  const [terbuka, setTerbuka] = useState(false);
  const [kueri, setKueri] = useState('');
  const [aktif, setAktif] = useState(0);
  const wadahRef = useRef<HTMLDivElement>(null);
  const pemicuRef = useRef<HTMLButtonElement>(null);
  const daftarRef = useRef<HTMLUListElement>(null);

  const hasilCari = cariNegara(countries, kueri);
  const terpilih: Country = negaraAtauIndonesia(iso2);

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
