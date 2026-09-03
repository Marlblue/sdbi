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

const LOGO_SRC =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDhdQLvOqlfChuTiV1_0IWiOpVKwXy_85nCcmj7fL2agejELn6Fv_BG1a0UrjjwJ3xLgsKuBbbHSi5g0svahreixSEBCGJw0FTLEk8XSAMQLbLKI5fbGutGufil3CWw_mjvyyb6tVZeeonEpJuNIHdmyrNdsNHEzl6y8OJ3jS6T0Scn_8QjOvgupWVk6X-5NwHPqKPoiwr_ypiRd0fsKZtseJvsI4JRJZSDKAVbr4r0NyGUb4rlAEIPFOnJ-jRma3CJgWihv4ChpKs-7_Q';

const HERO_SRC =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuCV2Kc0MU137JgVwrAJ0dn6MuYIt7AJAB8ju894XsieyGffh1hlQy7mf5HpaVhlRVMWM_B1cTJWLNdnwOALC5IYYn2Pyh3OHynUXxbrcA5Z0x-ycoKsedzY6XEC3gTlxMFOLU3cySmJ6AF7riZg0rFNSvxsUu7qv7YANqyB-ZdCOkBlBpwxK6wQ3_NuNHhmoJ1ugDA6_hKfO1UWFw9geOZP4HPiMicrSleHr-nEYHvbHbRX8v1Bwss_WHneBg_ab6C5ktduzJ6SqiXx_Rw';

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

      {/* Sama tingginya dengan header yang `fixed`, supaya hero tidak tertutup. */}
      <main className="pt-20">
        <StsHero latarSrc={HERO_SRC} />

        <section className="bg-white px-4 py-24 md:px-16" id="konsultasi">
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
