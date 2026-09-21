import type { Metadata } from 'next';
import Image from 'next/image';
import StickyHeader from '../components/StickyHeader';
import Footer from '../components/Footer';
import KonsultasiForm from '../components/KonsultasiForm';

const judul = 'Jadwalkan Konsultasi Strategi | Sekolah Digital Bisnis Indonesia (SDBI)';
const deskripsi =
  'Jadwalkan sesi konsultasi strategi bisnis bersama praktisi SDBI. Tersedia untuk perorangan maupun perusahaan, mulai dari strategi pemasaran digital sampai pendampingan pertumbuhan usaha.';

export const metadata: Metadata = {
  alternates: { canonical: '/konsultasi' },
  title: judul,
  description: deskripsi,
  openGraph: {
    title: judul,
    description: deskripsi,
    url: 'https://sekolahdigitalbisnis.com/konsultasi',
    type: 'website',
    locale: 'id_ID',
  },
  twitter: { card: 'summary_large_image', title: judul, description: deskripsi },
};

export default function KonsultasiPage() {
  return (
    <>
      <StickyHeader />
      {/* Kerangkanya sengaja sama persis dengan CTAForm di beranda dan /layanan:
          satu kartu yang dibelah dua, sisi gelap untuk judul dan foto, sisi
          putih untuk formulir. Halaman ini tujuan iklan, jadi orang yang
          mendarat di sini sudah pernah melihat susunan itu di halaman lain. */}
      {/* Latar terang, bukan gelap seperti CTAForm di beranda.
          Di beranda, bagian itu satu pita gelap yang diapit bagian terang di
          atas dan bawahnya, jadi batasnya jelas. Di sini ia jadi latar satu
          halaman penuh, dan akibatnya dua: tepi kartu nyaris tidak terlihat
          karena #1C1C1C di atas #1A1A2E hampir tidak berbeda, dan bagian bawah
          halaman menyatu tanpa batas dengan footer yang juga gelap.

          Kartunya tetap gelap, dan justru itu gunanya latar terang: yang gelap
          sekarang cuma satu benda di halaman, jadi mata langsung jatuh ke sana
          lalu ke formulir di sebelahnya. */}
      <main className="bg-[#f8f9ff] py-12 md:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Bayangan ini yang menjaga separuh putih kartu tetap terbaca
              sebagai kartu: tanpa itu ia melebur ke latar yang sama terangnya. */}
          <div className="overflow-hidden rounded-3xl bg-[#1C1C1C] shadow-xl shadow-[#0A1E3F]/10">
            <div className="grid gap-0 md:grid-cols-2">
              {/* Kiri: judul lalu foto alumni */}
              <div className="flex min-w-0 flex-col justify-center p-8 md:p-12 lg:p-14">
                {/* Kuningnya sama dengan CTAForm, termasuk font-extrabold-nya.
                    Yang disorot cuma satu frasa, bukan dua seperti di beranda:
                    judul di sini lebih pendek, dan dua sorotan di dalam empat
                    baris berebut perhatian sampai tidak ada yang menonjol.

                    text-balance membagi panjang barisnya rata. Tanpa itu baris
                    terakhir sering menyisakan satu atau dua kata sendirian, dan
                    frasa kuningnya patah di tengah, jadi sorotan yang mestinya
                    satu kesatuan terbaca sebagai dua potongan.

                    leading-snug, bukan leading-tight: pada teks setebal ini
                    baris yang terlalu rapat terbaca menumpuk. */}
                <h1 className="mb-6 text-balance text-2xl font-bold leading-snug text-white md:text-[28px] lg:text-[32px]">
                  Jadwalkan <span className="font-extrabold text-[#FFD54F]">Konsultasi Strategi</span>{' '}
                  bersama praktisi yang mendampingi perusahaan dan institusi di Indonesia.
                </h1>
                <div className="relative mt-2 w-full">
                  <Image
                    src="/ctaform-image/Website SDBI (3).webp"
                    alt="Alumni Sekolah Digital Bisnis Indonesia"
                    width={600}
                    height={400}
                    className="h-auto w-full object-contain"
                  />
                </div>
              </div>

              {/* Kanan: formulir */}
              <div className="flex min-w-0 flex-col justify-center rounded-t-3xl bg-white p-8 md:rounded-t-none md:rounded-r-3xl md:p-10 lg:p-12">
                <KonsultasiForm />
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
