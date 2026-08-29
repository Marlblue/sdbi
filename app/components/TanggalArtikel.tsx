"use client";

import { useEffect, useState } from "react";
import { formatTanggalPanjang, formatWaktuRelatif } from "../lib/tanggal";

/**
 * Halaman blog di-cache satu jam (ISR), jadi "12 jam lalu" yang ikut ter-render
 * di HTML bisa basi. `relatifAwal` dipakai untuk render pertama supaya cocok
 * dengan server (tidak ada hydration mismatch), lalu angkanya dihitung ulang
 * begitu komponen mount dan disegarkan tiap menit.
 */
export default function TanggalArtikel({
  date,
  publishedAt,
  relatifAwal,
}: {
  date: string;
  publishedAt?: string;
  relatifAwal: string;
}) {
  const [relatif, setRelatif] = useState(relatifAwal);

  useEffect(() => {
    const perbarui = () => setRelatif(formatWaktuRelatif(date, publishedAt));
    perbarui();
    const id = setInterval(perbarui, 60_000);
    return () => clearInterval(id);
  }, [date, publishedAt]);

  return (
    <>
      {formatTanggalPanjang(date)} | {relatif}
    </>
  );
}
