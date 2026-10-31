/**
 * Gambar pratinjau saat link dibagikan (WhatsApp, Facebook, X, LinkedIn).
 *
 * Next tidak menggabungkan `openGraph` milik halaman dengan milik layout: begitu
 * sebuah halaman menulis `openGraph` sendiri, seluruh isian layout dibuang,
 * termasuk gambarnya. Jadi halaman yang menulis `openGraph` tanpa gambar khusus
 * wajib menyertakan konstanta ini, kalau tidak link-nya tampil tanpa gambar.
 */
export const GAMBAR_BAGIKAN = {
  url: '/hero-images/hero-slide-1.webp',
  width: 1672,
  height: 941,
};
