/**
 * Halaman mana yang tidak boleh memuat tag pemasaran (GTM, dan lewat itu GA4
 * serta Meta Pixel). Dipakai app/components/Gtm.tsx.
 *
 * Murni supaya bisa diuji: satu awalan yang terlewat berarti kredensial
 * seseorang kembali mengalir ke laporan iklan tanpa tanda apa pun.
 */

/**
 * Halaman yang alamatnya sendiri adalah kredensial, atau yang memegang kunci
 * panitia di localStorage.
 *
 * GA4 dan Meta Pixel mengirim alamat halaman lengkap (`page_location`) secara
 * bawaan. Di /tiket, alamat itu memuat satu-satunya bukti masuk peserta; di
 * /akses, token akses pembeli; di /pesanan, order ID yang membuka tautan akses.
 * Semuanya dulu ikut tersimpan di laporan Google dan Meta, terbaca siapa pun
 * yang punya akses ke akun iklan. Referrer-Policy tidak menahan ini, karena tag
 * membaca `location` langsung, bukan header Referer.
 *
 * /checkin dan /admin tidak membawa kredensial di alamatnya, tapi menyimpan
 * kunci panitia di localStorage. Skrip apa pun yang dipublikasikan lewat
 * container GTM berjalan di origin yang sama dan bisa membacanya.
 */
const TANPA_PELACAK = ['/tiket', '/akses', '/pesanan', '/sertifikat', '/checkin', '/admin', '/studio'];

export function tanpaPelacak(pathname: string, search: string): boolean {
  if (TANPA_PELACAK.some((awalan) => pathname === awalan || pathname.startsWith(`${awalan}/`))) {
    return true;
  }
  // Halaman sertifikat menautkan ke /e-course/[slug]?klaim=<nomor sertifikat>.
  // Nomornya sendiri bukan rahasia, tapi ia separuh dari syarat penukaran
  // hadiah, jadi tidak ikut dikirim ke laporan iklan juga.
  return new URLSearchParams(search).has('klaim');
}
