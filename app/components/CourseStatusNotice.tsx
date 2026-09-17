'use client';

import { useEffect, useState } from 'react';
import PaymentSuccessDialog from './PaymentSuccessDialog';
import { kirimEventDataLayer } from '../lib/dataLayer';
import { bacaPembelianTertunda, KUNCI_PEMBELIAN_TERTUNDA } from '../lib/pembelianTertunda';

/**
 * Kabar hasil pembayaran yang dibawa `?status=` saat Snap memulangkan pembeli
 * ke halaman kelas.
 *
 * Dibaca di browser, bukan lewat `searchParams` di server, supaya halaman kelas
 * tetap boleh dirender sekali saat build. Satu `await searchParams` di page.tsx
 * cukup untuk membuat seluruh rute dinamis, dan itu yang selama ini terjadi:
 * `generateStaticParams` di sana tidak pernah terpakai, jadi setiap kunjungan ke
 * halaman produk dirender ulang di shared host padahal katalognya ada di kode
 * dan tidak berubah antar permintaan.
 *
 * Tanpa Suspense, jadi markup halaman tetap utuh di HTML statis. Yang muncul
 * belakangan setelah hidrasi cuma blok ini, dan itu tidak menggeser apa pun:
 * pengunjung biasa tidak pernah melihatnya sama sekali, karena `?status=` hanya
 * dibawa pembeli yang baru selesai dari Snap.
 */
export default function CourseStatusNotice({
  slug,
  price,
  courseTitle,
  isEbook,
}: {
  slug: string;
  price: number;
  courseTitle: string;
  isEbook?: boolean;
}) {
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- membaca URL browser, bukan menurunkan state dari props
    setStatus(new URLSearchParams(window.location.search).get('status'));

    // Dibaca dari penanda yang ditinggalkan onSuccess Snap, bukan dari
    // `?status=`, dan langsung dihapus: memuat ulang halaman ini tidak boleh
    // menghitung pembelian yang sama dua kali. Lihat pembelianTertunda.ts.
    let pembelian = null;
    try {
      pembelian = bacaPembelianTertunda(window.sessionStorage.getItem(KUNCI_PEMBELIAN_TERTUNDA), slug);
      if (pembelian) window.sessionStorage.removeItem(KUNCI_PEMBELIAN_TERTUNDA);
    } catch {
      // Penyimpanan yang diblokir: tidak ada penanda, tidak ada event.
    }
    if (pembelian) {
      kirimEventDataLayer({
        event: 'purchase',
        event_id: pembelian.id,
        ecommerce: {
          transaction_id: pembelian.id,
          value: price,
          currency: 'IDR',
          items: [{ item_id: slug, item_name: courseTitle, price, quantity: 1 }],
        },
      });
    }
  }, [slug, price, courseTitle]);

  const berhasil = status === 'berhasil' || status === 'selesai';
  const banner = berhasil
    ? 'Terima kasih! Kami sedang memverifikasi pembayaran Anda. Cek email Anda dalam beberapa menit untuk link akses kelas.'
    : status === 'pending'
      ? 'Pembayaran Anda sedang diproses. Kami akan mengirim link akses kelas ke email Anda setelah pembayaran dikonfirmasi.'
      : null;

  if (!banner) return null;

  return (
    <>
      {/* Dialognya adalah momennya; banner di belakangnya adalah catatannya,
          jadi menutup yang satu tidak menghilangkan yang lain. */}
      {berhasil && <PaymentSuccessDialog courseTitle={courseTitle} isEbook={isEbook} />}
      <div className="mb-8 bg-[#0A1E3F]/5 border border-[#0A1E3F]/10 text-[#0A1E3F] text-sm font-medium rounded-2xl px-6 py-4 text-center">
        {banner}
      </div>
    </>
  );
}
