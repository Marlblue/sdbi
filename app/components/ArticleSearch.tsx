'use client';

import { useEffect, useEffectEvent, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { buildBlogHref } from '../lib/blogUrl';

interface ArticleSearchProps {
  /** Kata kunci yang sedang aktif di URL. */
  query: string;
  /** Filter lain yang harus ikut terbawa saat kata kunci berubah. */
  kategori?: string;
  tag?: string;
}

const JEDA_KETIK_MS = 450;

export default function ArticleSearch({ query, kategori, tag }: ArticleSearchProps) {
  const [nilai, setNilai] = useState(query);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Kata kunci hidup di URL, bukan di state, supaya hasilnya bisa di-bookmark
  // dan pagination tetap bekerja. Input tetap dikendalikan lokal agar tidak
  // tersendat menunggu server. Pola "menyesuaikan state saat prop berubah" ini
  // yang menyamakan isi kotak ketika URL berpindah dari luar: tombol back atau
  // "Hapus filter". Chip kategori dan pagination selalu membawa ?q= yang sama,
  // jadi tidak pernah menimpa ketikan yang sedang berjalan.
  const [queryTerpasang, setQueryTerpasang] = useState(query);
  if (query !== queryTerpasang) {
    setQueryTerpasang(query);
    setNilai(query);
  }

  const cari = (kataKunci: string) => {
    if (kataKunci.trim() === query.trim()) return;
    startTransition(() => {
      router.push(buildBlogHref({ q: kataKunci, kategori, tag }), { scroll: false });
    });
  };

  // Jeda ketik hanya boleh diulang oleh ketikan. Kalau `query`, `kategori`,
  // atau `tag` ikut jadi dependensi, setiap perpindahan URL (termasuk hasil
  // pencarian ini sendiri) memasang ulang timer. Effect Event membaca nilai
  // terbarunya tanpa menjadikannya pemicu. `cari` sendiri tetap fungsi biasa
  // karena onSubmit juga memanggilnya, dan Effect Event tidak boleh dipanggil
  // dari event handler.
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
        id="cari-artikel"
        name="q"
        type="search"
        value={nilai}
        onChange={(e) => setNilai(e.target.value)}
        placeholder="Cari artikel, topik, atau kata kunci..."
        // Tombol silang bawaan WebKit disembunyikan supaya tidak dobel dengan
        // tombol hapus milik kita sendiri di sebelah kanan.
        className="w-full pl-12 pr-12 py-3.5 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:bg-white focus:text-[#0A1E3F] focus:placeholder:text-gray-400 focus:ring-2 focus:ring-[#F5821F] focus:border-[#F5821F] outline-none transition-colors text-sm [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden"
      />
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

      {isPending ? (
        <span
          className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-gray-400 border-t-[#F5821F] animate-spin"
          aria-hidden="true"
        />
      ) : nilai ? (
        <button
          type="button"
          onClick={() => setNilai('')}
          aria-label="Hapus pencarian"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full text-gray-400 hover:text-[#F5821F] hover:bg-black/5 transition-colors"
        >
          ×
        </button>
      ) : null}
    </form>
  );
}
