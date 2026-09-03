import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import StsHeader from '../components/StsHeader';
import StsHero from '../components/StsHero';
import StsKonsultasiForm from '../components/StsKonsultasiForm';
import StsSolusi from '../components/StsSolusi';
import StsReels from '../components/StsReels';
import StsFooter from '../components/StsFooter';

/**
 * Landing page Sinergi Tuntas Solusi.
 *
 * Berdiri sendiri: header, footer, tipografi, dan paletnya milik merek ini,
 * bukan milik SDBI. Yang dibagi cuma kerangka app-nya. Token warnanya ada di
 * globals.css dengan awalan `sts-`, isinya di app/lib/stsLanding.ts.
 *
 * Inter dimuat di sini, bukan di layout, supaya halaman lain tidak ikut
 * mengunduh font yang tidak mereka pakai. Kelasnya dipasang di pembungkus
 * terluar, jadi seluruh komponen di bawah mewarisinya tanpa perlu tahu-menahu.
 */
const inter = Inter({ weight: ['400', '600', '700'], subsets: ['latin'] });

/**
 * Sengaja tidak diindeks. Ini merek lain yang menumpang domain
 * sekolahdigitalbisnis.com, jadi membiarkannya masuk hasil pencarian
 * mencampurkan sinyal SEO dua bisnis yang berbeda pada satu domain. Kalau
 * nanti halaman ini memang mau dicari orang, hapus blok `robots` di bawah dan
 * daftarkan URL-nya di app/sitemap.ts.
 */
export const metadata: Metadata = {
  title: 'Sinergi Tuntas Solusi - Konsultasi Sistem Bisnis',
  description:
    'Konsultasikan kebutuhan, proses, dan tantangan operasional perusahaan Anda bersama tim Sinergi Tuntas Solusi.',
  robots: { index: false, follow: false },
};

/**
 * Aset lokal, bukan URL alat desain seperti sebelumnya. Dua alasannya:
 *
 * Logo aslinya PNG RGB tanpa kanal alpha, jadi latar putihnya ikut terkirim
 * dan tercetak sebagai kotak yang kelihatan jelas di atas header. Versi di
 * public/ sudah dibuatkan alpha dengan un-premultiply terhadap putih, jadi
 * warnanya persis sama tapi kotaknya hilang.
 *
 * Dan URL lh3.googleusercontent.com milik alat desain bisa mati kapan saja,
 * yang artinya logo dan hero halaman produksi ikut mati tanpa peringatan.
 * Di public/ keduanya juga lewat pipeline `pnpm images:variants`.
 */
const LOGO_SRC = '/sts/logo.webp';
const HERO_SRC = '/sts/hero.webp';

export default function StsLandingPage() {
  return (
    <div className={`${inter.className} bg-white text-sts-on-surface`}>
      {/* Ikon Material Symbols dipakai di kartu reels. Dimuat lewat <link> dan
          bukan next/font karena ini font ikon variabel yang next/font belum
          bisa pangkas; presedennya sama seperti halaman /tiket/[kode]. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        rel="stylesheet"
      />

      <StsHeader logoSrc={LOGO_SRC} />

      {/* Sama persis dengan tinggi header yang `fixed` (h-14 / md:h-16). */}
      <main className="pt-14 md:pt-16">
        <StsHero latarSrc={HERO_SRC} />

        <section className="bg-white px-4 py-16 md:px-16 md:py-24" id="konsultasi">
          <div className="mx-auto max-w-[850px]">
            <StsKonsultasiForm />
          </div>
        </section>

        <StsSolusi />
        <StsReels />
      </main>

      <StsFooter logoSrc={LOGO_SRC} />
    </div>
  );
}
