"use client";

import { useEffect } from "react";
import Link from "next/link";

// Batas error untuk semua halaman. Ada di bawah root layout, jadi HeaderSitus tetap
// tampil dan pengunjung masih bisa pindah halaman. Footer sengaja tidak dipasang:
// file ini komponen klien, dan yang dibutuhkan saat ada yang rusak cuma jalan keluar.
// Tampilannya mengikuti not-found.tsx.
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  // `digest` sama dengan kode yang dicatat server, jadi laporan pengunjung bisa
  // dicocokkan dengan log Passenger di cPanel.
  useEffect(() => {
    console.error("[error boundary]", error.digest ?? "(tanpa digest)", error);
  }, [error]);

  return (
    <main className="bg-white flex-1 flex items-center">
      <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
        <div className="h-px w-16 bg-gradient-to-r from-[#F5821F] to-[#0A1E3F]" />

        <h1 className="mt-8 text-3xl md:text-4xl font-[800] text-[#0A1E3F] tracking-tight">
          Terjadi kesalahan
        </h1>
        <p className="mt-6 text-sm md:text-base text-gray-500 leading-relaxed max-w-xl">
          Halaman ini gagal dimuat. Coba lagi sebentar. Kalau masih bermasalah, hubungi tim
          SDBI dan sebutkan kode di bawah.
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          {/* retry, bukan reset: retry mengambil ulang data dari server sebelum
              menggambar ulang, jadi error sesaat benar-benar bisa pulih. */}
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-full bg-[#0A1E3F] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#AE5D16]"
          >
            Coba lagi
          </button>
          <Link href="/hubungi" className="text-sm font-medium text-[#AE5D16] underline-offset-4 hover:underline">
            Hubungi kami
          </Link>
          <Link href="/" className="text-sm font-medium text-[#AE5D16] underline-offset-4 hover:underline">
            Kembali ke beranda
          </Link>
        </div>

        {error.digest && <p className="mt-8 text-xs text-gray-400">Kode kesalahan: {error.digest}</p>}
      </div>
    </main>
  );
}
