/**
 * Mendorong satu event ke dataLayer GTM.
 *
 * Ada karena konversi dulu hanya bisa dikenali GTM dari alamat halaman atau
 * dari klik tombol. Form CTA sukses tanpa berpindah halaman, jadi trigger klik
 * menghitung kiriman yang ditolak server (validasi, 429, 500) sama seperti yang
 * diterima. Event ini didorong SETELAH server menjawab sukses.
 *
 * Ditahan sampai GTM mulai. Gtm.tsx memuat container `lazyOnload`, dan GTM
 * memproses isi array ini sesuai urutan. Event yang didorong lebih dulu dari
 * `gtm.js` (seperti `purchase`, yang didorong begitu halaman kelas terhidrasi)
 * diproses SEBELUM tag berpemicu All Pages, termasuk Meta Pixel dasar yang
 * mendefinisikan `fbq`. Tag Purchase Meta yang jalan duluan cuma melempar galat
 * dan event-nya hilang.
 *
 * Di halaman yang dikecualikan pelacak.ts, atau saat GTM diblokir ekstensi,
 * `gtm.js` tidak pernah muncul dan event-nya dibuang setelah batas tunggu.
 */

const BATAS_TUNGGU_MS = 30 * 1000;
const JEDA_PERIKSA_MS = 250;

/** Apakah snippet GTM sudah mendorong `gtm.js`, yaitu awal pemrosesan tag halaman. */
export function gtmSudahMulai(dataLayer: unknown): boolean {
  return (
    Array.isArray(dataLayer) &&
    dataLayer.some(
      (isi) => typeof isi === 'object' && isi !== null && (isi as { event?: unknown }).event === 'gtm.js'
    )
  );
}

export function kirimEventDataLayer(event: Record<string, unknown> & { event: string }): void {
  const mulai = Date.now();
  const coba = () => {
    try {
      const w = window as unknown as { dataLayer?: unknown[] };
      if (gtmSudahMulai(w.dataLayer)) {
        w.dataLayer?.push(event);
        return;
      }
      if (Date.now() - mulai < BATAS_TUNGGU_MS) setTimeout(coba, JEDA_PERIKSA_MS);
    } catch {
      // Pelacakan tidak boleh menggagalkan alur yang sedang dijalankan pengguna.
    }
  };
  coba();
}
