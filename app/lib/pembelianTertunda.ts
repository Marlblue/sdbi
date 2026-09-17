/**
 * Penanda "pembayaran barusan sukses di Snap" yang dibawa dari tombol beli ke
 * halaman kelas, supaya event `purchase` didorong TEPAT SEKALI per pembayaran.
 *
 * Kenapa bukan alamat `?status=berhasil` saja. Trigger berbasis alamat ikut
 * terpicu setiap kali halaman itu dimuat ulang atau dibuka lagi dari riwayat,
 * dan tidak membawa nominal maupun id transaksi, jadi GA4 dan Meta tidak bisa
 * membuang yang dobel. Penanda ini dihapus begitu dibaca, jadi pemuatan ulang
 * tidak menemukan apa pun.
 *
 * Isinya sengaja bukan order ID. Order ID membuka tombol akses di
 * /pesanan/[orderId] selama satu jam setelah lunas (lihat orderExpiry.ts), dan
 * event ini berakhir di laporan GA4 dan Meta. Id acak cukup untuk deduplikasi.
 *
 * sessionStorage, bukan localStorage: onSuccess dan halaman tujuannya ada di tab
 * yang sama, dan penanda yang tertinggal tidak boleh ikut hidup ke kunjungan lain.
 */

export const KUNCI_PEMBELIAN_TERTUNDA = 'sdbi:pembelian-tertunda';

export interface PembelianTertunda {
  slug: string;
  id: string;
}

/** Penanda yang sah untuk kelas `slug`, atau null untuk apa pun selain itu. */
export function bacaPembelianTertunda(raw: string | null, slug: string): PembelianTertunda | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { slug: s, id } = parsed as Record<string, unknown>;
    if (typeof s !== 'string' || typeof id !== 'string' || !id) return null;
    return s === slug ? { slug: s, id } : null;
  } catch {
    return null;
  }
}
