import type { Metadata } from 'next';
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
      {/* Animasi centangnya ditulis sebagai CSS, bukan dipasang lewat React:
          halaman ini server component, dan menjadikannya client component demi
          satu animasi berarti mengirim JavaScript ke browser untuk sesuatu yang
          sudah bisa dikerjakan CSS sendirian.

          Garis centangnya digambar dengan stroke-dashoffset. pathLength="1" di
          SVG-nya yang membuat ini rapi: tanpa itu panjang lintasan harus
          dihitung manual dari koordinat path dan angkanya salah begitu
          path-nya diubah sedikit saja. Dengan pathLength, panjangnya dinyatakan
          ulang sebagai 1, jadi dasharray dan dashoffset-nya cukup 1 ke 0.

          Lingkarannya muncul duluan, garisnya menyusul 0,25 detik kemudian,
          supaya terbaca sebagai satu gerakan yang berurutan. */}
      <style>{`
        @keyframes konsultasiCentangMasuk {
          from { opacity: 0; transform: scale(0.85); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes konsultasiCentangGaris {
          to { stroke-dashoffset: 0; }
        }
        .konsultasi-centang {
          animation: konsultasiCentangMasuk 0.35s ease-out both;
        }
        .konsultasi-centang path {
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          animation: konsultasiCentangGaris 0.45s 0.25s ease-out forwards;
        }
        /* Yang menyetel sistemnya mengurangi gerak tetap harus melihat
           centangnya utuh, bukan lingkaran kosong: animasinya dimatikan DAN
           garisnya dikembalikan ke keadaan akhir. */
        @media (prefers-reduced-motion: reduce) {
          .konsultasi-centang,
          .konsultasi-centang path { animation: none; }
          .konsultasi-centang path { stroke-dashoffset: 0; }
        }
      `}</style>

      <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f9ff] px-4 py-16">
        <div className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5 sm:p-10">
          <div className="konsultasi-centang mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#10B981]/10">
            <svg className="h-8 w-8 text-[#10B981]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                pathLength="1"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={3}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>

          {/* Judulnya saja. Janji "dihubungi lewat WhatsApp" sudah tertulis di
              bawah tombol kirim, dan mengulangnya di sini cuma menambah teks
              yang baru saja dibaca orangnya beberapa detik lalu.

              Tanpa tombol ke halaman lain: yang sampai di sini sudah selesai
              dengan urusannya, dan menyodorkan tujuan baru membuat halaman
              penutup terasa seperti awal tugas berikutnya. Navigasi tetap
              tersedia lewat menu di atas. */}
          <h1 className="text-2xl font-bold text-[#0A1E3F]">Terima kasih, data Anda sudah masuk</h1>
        </div>
      </main>
      <Footer />
    </>
  );
}
