import type { Metadata } from "next";
import localFont from "next/font/local";
import Gtm from "./components/Gtm";
import HeaderSitus from "./components/HeaderSitus";
import { GAMBAR_BAGIKAN } from "./lib/gambarBagikan";
import { masaLebaran } from "./lib/lebaran";
import "./globals.css";

// Poppins disimpan di repo (subset latin dari Google Fonts, lisensi OFL), bukan next/font/google:
// varian google mengunduh font saat `next build`, dan deploy kalih-signature 30 Oktober 2026 gagal
// karena runner tidak bisa menjangkau Google Fonts. Karakter di luar latin jatuh ke font cadangan.
const poppins = localFont({
  variable: "--font-poppins",
  src: [
    { path: "./fonts/poppins-400-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/poppins-500-latin.woff2", weight: "500", style: "normal" },
    { path: "./fonts/poppins-600-latin.woff2", weight: "600", style: "normal" },
    { path: "./fonts/poppins-700-latin.woff2", weight: "700", style: "normal" },
    { path: "./fonts/poppins-800-latin.woff2", weight: "800", style: "normal" },
    { path: "./fonts/poppins-900-latin.woff2", weight: "900", style: "normal" },
  ],
});

/**
 * Umur cache halaman statis, dan ini bukan soal kesegaran konten.
 *
 * Tanpa nilai ini Next mengirim `s-maxage=31536000` untuk setiap halaman yang
 * diprerender penuh. `s-maxage` adalah arahan untuk cache BERSAMA, dan di
 * depan aplikasi ini ada nginx milik DomaiNesia yang menurutinya. Artinya
 * aplikasi ini sendiri yang menyuruh nginx menyimpan HTML selama setahun.
 *
 * Akibatnya dua kali menggigit. Pertama, `www` pernah menyajikan salinan basi
 * yang tidak pernah melihat tag canonical (lihat proxy.ts). Kedua, dan ini yang
 * membuat pengunjung melihat situs rusak: deploy mengunggah build baru, HTML
 * lama yang tersimpan di nginx masih menunjuk nama berkas JS dan CSS build
 * sebelumnya, dan nama itu berhasil dihapus rsync. Browser memintanya, dapat
 * 404, halaman tampil tanpa gaya sama sekali.
 *
 * Satu jam adalah angka yang sama dengan yang sudah dipakai /blog dan artikel,
 * jadi tidak ada aturan baru yang perlu diingat. Halaman yang menyetel sendiri
 * (`force-dynamic` di /akses, /tiket, /pesanan dan kawan-kawan) tidak terpengaruh.
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  metadataBase: new URL("https://sekolahdigitalbisnis.com"),
  title: "SDBI - Sekolah Digital Bisnis Indonesia | Digital Marketing Agency",
  description:
    "Your Strategic Growth & Digital Transformation Partner untuk Perusahaan, Institusi, dan Organisasi di Indonesia.",
  openGraph: {
    title: "SDBI - Sekolah Digital Bisnis Indonesia",
    description:
      "Your Strategic Growth & Digital Transformation Partner untuk Perusahaan, Institusi, dan Organisasi di Indonesia.",
    url: "https://sekolahdigitalbisnis.com",
    siteName: "SDBI",
    images: [GAMBAR_BAGIKAN],
    locale: "id_ID",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SDBI - Sekolah Digital Bisnis Indonesia",
    description:
      "Your Strategic Growth & Digital Transformation Partner untuk Perusahaan, Institusi, dan Organisasi di Indonesia.",
    images: [GAMBAR_BAGIKAN.url],
  },
  // Bukti kepemilikan domain untuk Meta Business (Pixel/CAPI dan pratinjau
  // link). Meta hanya memeriksa beranda, tapi dipasang di layout supaya tidak
  // hilang kalau metadata app/page.tsx diubah. Jangan dihapus walau sudah
  // terverifikasi: Meta memeriksa ulang secara berkala dan mencabut status
  // verifikasi kalau tag-nya hilang.
  verification: {
    other: {
      "facebook-domain-verification": "7jxykimp7j8f089tlc7bxvxhykzhtk",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${poppins.variable} font-sans h-full antialiased scroll-smooth`}
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full flex flex-col">
        {/* GTM tidak lagi dipasang langsung di sini: halaman yang alamatnya
            kredensial (tiket, akses, pesanan) harus bisa dikecualikan, dan
            path hanya terbaca dari komponen klien. Lihat Gtm.tsx.

            Iframe <noscript> bawaan GTM ikut dibuang. Ia hanya jalan untuk
            pengunjung tanpa JavaScript, yang memang tidak diukur GA4, dan dari
            server tidak ada cara mengecualikannya per halaman. */}
        <Gtm />
        {/* Header bertahan antar-navigasi, jadi marquee tidak mulai ulang di
            setiap halaman. Lihat HeaderSitus.tsx. */}
        <HeaderSitus lebaran={masaLebaran()} />
        {children}
      </body>
    </html>
  );
}
