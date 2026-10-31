import type { Metadata } from 'next';
import { GAMBAR_BAGIKAN } from '../lib/gambarBagikan';
import Footer from '../components/Footer';
import KonsultasiForm from '../components/KonsultasiForm';

// Judul tab sengaja lebih pendek daripada h1 di halaman: yang ini bersaing di
// hasil pencarian, dan Google memotongnya sekitar 60 karakter.
const judul = 'Konsultasi Strategi Marketing | Sekolah Digital Bisnis Indonesia (SDBI)';
const deskripsi =
  'Diskusikan strategi digital marketing sesuai kebutuhan Anda bersama tim SDBI. Untuk personal brand, UMKM, perusahaan, sekolah, dan institusi.';

export const metadata: Metadata = {
  alternates: { canonical: '/konsultasi' },
  title: judul,
  description: deskripsi,
  openGraph: {
    title: judul,
    description: deskripsi,
    url: '/konsultasi',
    images: [GAMBAR_BAGIKAN],
    type: 'website',
    locale: 'id_ID',
  },
  twitter: { card: 'summary_large_image', title: judul, description: deskripsi, images: [GAMBAR_BAGIKAN.url] },
};

export default function KonsultasiPage() {
  return (
    <>
      {/* Kerangkanya sengaja sama persis dengan CTAForm di beranda dan /layanan:
          satu kartu yang dibelah dua, sisi gelap untuk judul, sisi putih untuk
          formulir. Halaman ini tujuan iklan, jadi orang yang mendarat di sini
          sudah pernah melihat susunan itu di halaman lain. */}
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
              {/* Kiri: judul dan penjelasannya */}
              <div className="flex min-w-0 flex-col justify-center p-8 md:p-12 lg:p-14">
                {/* Kuningnya sama dengan CTAForm, termasuk font-extrabold-nya.
                    Yang disorot cuma satu frasa: judul di sini pendek, dan dua
                    sorotan dalam tiga baris berebut perhatian sampai tidak ada
                    yang menonjol.

                    text-balance membagi panjang barisnya rata. Tanpa itu baris
                    terakhir sering menyisakan satu atau dua kata sendirian, dan
                    frasa kuningnya patah di tengah, jadi sorotan yang mestinya
                    satu kesatuan terbaca sebagai dua potongan.

                    leading-snug, bukan leading-tight: pada teks setebal ini
                    baris yang terlalu rapat terbaca menumpuk. */}
                <h1 className="text-balance text-2xl font-bold leading-snug text-white md:text-[28px] lg:text-[32px]">
                  Diskusikan <span className="font-extrabold text-[#FFD54F]">Strategi Marketing</span>{' '}
                  Sesuai Kebutuhan Anda
                </h1>
                <p className="mt-5 text-sm leading-relaxed text-gray-300 md:text-base">
                  Tim kami siap membantu personal brand, UMKM, perusahaan, sekolah, dan institusi
                  untuk menemukan strategi digital marketing yang tepat dan berdampak nyata bagi
                  pertumbuhan Anda.
                </p>

                {/* Tinggi kolom ini ditentukan formulir di sebelahnya, dan sejak
                    fotonya dilepas isinya tinggal dua blok teks pendek yang
                    mengambang di tengah ruang gelap. Tiga baris ini yang
                    mengisinya.

                    Tanpa ikon centang, dan itu keputusan sadar: daftar
                    bercentang sudah jadi penanda paling khas teks yang
                    ditempel apa adanya dari generator, jadi justru melemahkan
                    klaim yang dibawanya. Garis rambut di antara barisnya sudah
                    cukup memisahkan, dan hasilnya terbaca sebagai pernyataan
                    merek, bukan daftar fitur. */}
                <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">
                  {[
                    'Dipercaya oleh ratusan organisasi',
                    'Pendekatan strategis dan solutif',
                    'Berpengalaman lintas industri di Indonesia',
                  ].map((poin) => (
                    <li key={poin} className="py-4 text-sm font-medium text-gray-200 md:text-base">
                      {poin}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Kanan: formulir */}
              <div className="flex min-w-0 flex-col justify-center rounded-t-3xl bg-white p-8 md:rounded-t-none md:rounded-r-3xl md:p-10 lg:p-12">
                {/* Pengantar formulir. Ditaruh di sini, bukan di dalam
                    KonsultasiForm, supaya komponen itu tetap murni formulir dan
                    teks pemasaran gampang ditemukan tim non-teknis di satu
                    berkas halaman. */}
                <div className="mb-6">
                  <h2 className="text-lg font-bold text-[#0A1E3F]">Mulai Konsultasi dengan Tim Kami</h2>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">
                    Isi formulir berikut dan tim kami akan menghubungi Anda untuk memahami kebutuhan
                    dan memberikan solusi yang paling relevan.
                  </p>
                </div>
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
