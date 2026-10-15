'use client';

import { useKodeNegara } from './useKodeNegara';

/**
 * Tombol bendera + kode telepon dan dropdown pencarian negaranya, dipakai CTAForm dan
 * KonsultasiForm. Gaya kolom teleponnya (garis bawah, warna galat) tetap milik formulir
 * pemakai; komponen ini cuma mengisi bagian kirinya.
 *
 * Negara yang terpilih tetap disimpan pemanggil lewat `iso2` dan `onPilih`, karena di kedua
 * formulir nilai itu satu paket dengan isian lain.
 */
export default function PemilihKodeNegara({
  iso2,
  onPilih,
  idAwalan,
}: {
  iso2: string;
  onPilih: (iso2: string) => void;
  /** Awalan id daftar dan opsi, supaya tetap unik kalau dua formulir ada di satu halaman. */
  idAwalan: string;
}) {
  // Di-destructure, bukan dipakai sebagai satu objek: ref yang masih menempel di objek hasil
  // membuat setiap pembacaan properti lain terbaca sebagai akses ref saat render oleh aturan
  // react-hooks/refs.
  const {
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
  } = useKodeNegara(iso2, onPilih);

  const idDaftar = `${idAwalan}-daftar-negara`;
  const idOpsi = (kode: string) => `${idAwalan}-negara-${kode}`;

  return (
    <div className="relative shrink-0" ref={wadahRef}>
      <button
        ref={pemicuRef}
        type="button"
        onClick={() => (terbuka ? tutup() : setTerbuka(true))}
        className="flex cursor-pointer items-center gap-1.5 py-3 pl-1 pr-3 text-sm text-gray-600 outline-none"
        // Kode dialnya teks yang terlihat di tombol, jadi harus ikut di nama aksesibelnya:
        // pengguna kendali suara menyebut apa yang dilihatnya ("plus enam dua").
        aria-label={`Pilih kode negara, saat ini +${terpilih.dial}`}
        aria-expanded={terbuka}
      >
        {/* <img> biasa: next/image akan menuntut flagcdn.com masuk remotePatterns dan
            melewatkan SVG 20x14 ke /_next/image, satu permintaan per bendera untuk berkas yang
            lebih kecil daripada perjalanannya. loading="lazy" mencegah React memasang preload
            ke pihak ketiga di <head> untuk gambar yang jauh di bawah lipatan. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`https://flagcdn.com/${terpilih.iso2.toLowerCase()}.svg`}
          alt={terpilih.name}
          loading="lazy"
          decoding="async"
          className="h-3.5 w-5 shrink-0 rounded-sm object-cover"
        />
        <span>+{terpilih.dial}</span>
        <svg
          className={`h-3 w-3 text-gray-400 transition-transform ${terbuka ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {terbuka && (
        <div className="absolute left-0 top-full z-20 mt-2 w-64 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
          <div className="border-b border-gray-100 p-2">
            <input
              type="text"
              // Langsung fokus: orang membuka dropdown ini hampir selalu untuk mencari satu
              // negara di antara ~180 pilihan.
              autoFocus
              value={kueri}
              onChange={(e) => {
                setKueri(e.target.value);
                setAktif(0);
              }}
              onKeyDown={tekanTombol}
              placeholder="Cari negara atau kode, mis. +60"
              aria-label="Cari negara"
              role="combobox"
              aria-expanded
              aria-controls={idDaftar}
              aria-activedescendant={hasilCari[aktif] ? idOpsi(hasilCari[aktif].iso2) : undefined}
              autoComplete="off"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none placeholder:text-gray-400 focus:border-[#0A1E3F]"
            />
          </div>
          <ul
            ref={daftarRef}
            id={idDaftar}
            role="listbox"
            aria-label="Kode negara"
            className="max-h-60 overflow-y-auto py-1"
          >
            {hasilCari.length === 0 && <li className="px-3 py-3 text-sm text-gray-400">Negara tidak ditemukan.</li>}
            {hasilCari.map((c, i) => (
              <li
                key={c.iso2}
                id={idOpsi(c.iso2)}
                data-index={i}
                role="option"
                aria-selected={c.iso2 === iso2}
                onClick={() => pilih(c.iso2)}
                onMouseEnter={() => setAktif(i)}
                className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${
                  i === aktif ? 'bg-gray-100' : ''
                } ${c.iso2 === iso2 ? 'font-semibold' : ''}`}
              >
                {/* Alasan yang sama dengan bendera di tombol. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://flagcdn.com/${c.iso2.toLowerCase()}.svg`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-3.5 w-5 shrink-0 rounded-sm object-cover"
                />
                <span className="flex-1 truncate text-gray-700">{c.name}</span>
                <span className="text-gray-500">+{c.dial}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
