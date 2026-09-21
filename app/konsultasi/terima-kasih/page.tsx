import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import StickyHeader from '../../components/StickyHeader';
import Footer from '../../components/Footer';
import { KONSULTASI_COOKIE } from '../../lib/konsultasi';

export const metadata: Metadata = {
  title: 'Terima Kasih | Sekolah Digital Bisnis Indonesia (SDBI)',
  // Halaman ini tidak punya isi yang berguna bagi pencari di Google, dan kalau
  // terindeks ia mengirim orang ke ucapan terima kasih untuk formulir yang
  // belum pernah mereka isi.
  robots: { index: false, follow: true },
};

// Penjaganya membaca cookie, jadi halaman ini tidak boleh ikut dirender saat
// build dan disajikan dari cache: hasilnya akan sama untuk semua orang.
export const dynamic = 'force-dynamic';

export default async function KonsultasiTerimaKasihPage() {
  // Hanya bisa dicapai tepat setelah /api/konsultasi menerima satu kiriman
  // (route itu yang memasang cookie-nya). Tanpa penjaga ini, orang yang menebak
  // URL-nya membaca ucapan terima kasih untuk data yang tidak pernah terkirim.
  const cookieStore = await cookies();
  if (!cookieStore.get(KONSULTASI_COOKIE)) {
    redirect('/konsultasi');
  }

  return (
    <>
      <StickyHeader />
      <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f9ff] px-4 py-16">
        <div className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5 sm:p-10">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#10B981]/10">
            <svg className="h-8 w-8 text-[#10B981]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <h1 className="text-2xl font-bold text-[#0A1E3F]">Terima kasih, data Anda sudah masuk</h1>
          <p className="mt-3 text-sm leading-relaxed text-gray-600">
            Tim Sekolah Digital Bisnis Indonesia akan menghubungi Anda lewat WhatsApp atau email
            untuk menjadwalkan sesi konsultasi, biasanya dalam 1x24 jam kerja.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className="rounded-lg bg-[#0A1E3F] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1A365D]"
            >
              Kembali ke Beranda
            </Link>
            <Link
              href="/blog"
              className="rounded-lg bg-gray-100 px-6 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-200"
            >
              Baca Artikel Kami
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
