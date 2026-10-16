'use client';

import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { BATAS_PANJANG_PENCARIAN, buildBlogHref } from '../lib/blogUrl';
import { JEDA_KETIK_MS, catatKiriman, terimaUrl } from '../lib/pencarianArtikel';

interface ArticleSearchProps {
  /** Kata kunci yang sedang aktif di URL. */
  query: string;
  /** Filter lain yang harus ikut terbawa saat kata kunci berubah. */
  kategori?: string;
  tag?: string;
}

export default function ArticleSearch({ query, kategori, tag }: ArticleSearchProps) {
  const [nilai, setNilai] = useState(query);
  const [tertunda, setTertunda] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  // Kolom mengikuti URL hanya untuk navigasi dari luar (Back, tautan "Semua"), bukan untuk
  // hasil pencarian kolom ini sendiri, yang bisa tiba saat pengunjung sudah mengetik lebih
  // jauh dan akan menimpa ketikannya. Lihat lib/pencarianArtikel.ts.
  const [queryTerpasang, setQueryTerpasang] = useState(query);
  if (query !== queryTerpasang) {
    setQueryTerpasang(query);
    const hasil = terimaUrl(tertunda, query);
    setTertunda(hasil.tertunda);
    if (hasil.ikuti) setNilai(query);
  }

  const cari = (kataKunci: string) => {
    if (kataKunci.trim() === query.trim()) return;
    setTertunda((t) => catatKiriman(t, kataKunci));
    // replace, bukan push: tiap jeda ketik tidak boleh menambah entri riwayat, supaya Back
    // langsung kembali ke halaman sebelumnya.
    startTransition(() => {
      router.replace(buildBlogHref({ q: kataKunci, kategori, tag }), { scroll: false });
    });
  };

  const kosongkan = () => {
    setNilai('');
    cari('');
    inputRef.current?.focus();
  };

  // Jeda ketik cuma diulang oleh ketikan; Effect Event membaca query/kategori/tag terbaru
  // tanpa menjadikannya pemicu, supaya perpindahan URL tidak memasang ulang timer.
  const cariSetelahJeda = useEffectEvent((kataKunci: string) => cari(kataKunci));

  useEffect(() => {
    const id = setTimeout(() => cariSetelahJeda(nilai), JEDA_KETIK_MS);
    return () => clearTimeout(id);
  }, [nilai]);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        cari(nilai);
      }}
      className="relative mt-8 max-w-xl mx-auto"
    >
      <label htmlFor="cari-artikel" className="sr-only">
        Cari artikel
      </label>
      <input
        ref={inputRef}
        id="cari-artikel"
        name="q"
        type="search"
        value={nilai}
        onChange={(e) => setNilai(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && nilai) {
            e.preventDefault();
            kosongkan();
          }
        }}
        maxLength={BATAS_PANJANG_PENCARIAN}
        placeholder="Cari artikel, topik, atau kata kunci..."
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        // Tombol silang bawaan WebKit disembunyikan supaya tidak dobel dengan tombol hapus di kanan.
        className="w-full pl-12 pr-12 py-3.5 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:bg-white focus:text-[#0A1E3F] focus:placeholder:text-gray-400 focus:ring-2 focus:ring-[#F5821F] focus:border-[#F5821F] outline-none transition-colors text-sm [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden"
      />

      {/* Ikon kiri berganti jadi indikator memuat, supaya tombol hapus di kanan tidak hilang. */}
      {isPending ? (
        <span
          className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-gray-300 border-t-[#F5821F] animate-spin pointer-events-none"
          aria-hidden="true"
        />
      ) : (
        <svg
          className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z"
          />
        </svg>
      )}

      {nilai && (
        <button
          type="button"
          onClick={kosongkan}
          aria-label="Hapus pencarian"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-[#F5821F] hover:bg-black/5 transition-colors text-lg"
        >
          ×
        </button>
      )}
    </form>
  );
}
