'use client';

import { useId, useState, type ReactNode } from 'react';

/**
 * Judul yang melipat isinya di HP saja; mulai md isinya selalu terbuka.
 *
 * Bukan <details>: elemen itu tidak bisa dipaksa terbuka di desktop dengan CSS yang sudah
 * didukung luas, dan membukanya lewat JS membuat halaman bergeser setelah hidrasi. Di sini
 * HTML dari server sudah benar untuk kedua ukuran layar.
 */
export default function LipatanHp({
  judul,
  children,
  classIsi = '',
}: {
  judul: string;
  children: ReactNode;
  classIsi?: string;
}) {
  const [terbuka, setTerbuka] = useState(false);
  const idIsi = useId();

  return (
    <>
      <h3 className="font-semibold text-[#0A1E3F]">
        <button
          type="button"
          aria-expanded={terbuka}
          aria-controls={idIsi}
          onClick={() => setTerbuka(!terbuka)}
          className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left md:hidden"
        >
          {judul}
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`h-5 w-5 shrink-0 transition-transform ${terbuka ? 'rotate-180' : ''}`}
          >
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </button>
        <span className="hidden md:inline">{judul}</span>
      </h3>
      <div id={idIsi} className={`${terbuka ? '' : 'max-md:hidden'} ${classIsi}`}>
        {children}
      </div>
    </>
  );
}
