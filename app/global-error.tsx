"use client";

import { useEffect } from "react";
import Link from "next/link";
import "./globals.css";

// Cadangan terakhir kalau root layout sendiri yang gagal (misalnya HeaderSitus atau
// Gtm). File ini menggantikan seluruh dokumen, jadi <html>/<body> dan stylesheet
// dipasang sendiri, dan tidak memakai komponen situs apa pun: bisa jadi justru
// bagian itu yang rusak.
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[global error]", error.digest ?? "(tanpa digest)", error);
  }, [error]);

  return (
    <html lang="id">
      <body className="min-h-screen flex items-center bg-white font-sans">
        <title>Terjadi kesalahan | Sekolah Digital Bisnis Indonesia</title>
        <main className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h1 className="text-3xl md:text-4xl font-bold text-[#0A1E3F]">Terjadi kesalahan</h1>
          <p className="mt-6 text-sm md:text-base text-gray-500 max-w-xl">
            Situs sedang bermasalah. Coba lagi sebentar. Kalau masih bermasalah, hubungi tim
            SDBI dan sebutkan kode di bawah.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => retry()}
              className="rounded-full bg-[#0A1E3F] px-6 py-3 text-sm font-semibold text-white"
            >
              Coba lagi
            </button>
            <Link href="/hubungi" className="text-sm font-medium text-[#AE5D16]">
              Hubungi kami
            </Link>
          </div>
          {error.digest && <p className="mt-8 text-xs text-gray-400">Kode kesalahan: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
