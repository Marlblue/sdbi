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

          {/* Bukan sekadar "data Anda sudah masuk", yang terbaca seperti
              tanda terima loket. Yang menenangkan orang di titik ini bukan
              konfirmasi tersimpannya data, melainkan tahu apa yang terjadi
              berikutnya dan siapa yang bergerak duluan. */}
          <h1 className="text-balance text-2xl font-bold leading-snug text-[#0A1E3F]">
            Terima Kasih, Permintaan Konsultasi Anda Sudah Kami Terima
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-gray-600">
            Tim Sekolah Digital Bisnis Indonesia akan mempelajari kebutuhan yang Anda sampaikan dan
            menghubungi Anda untuk mendiskusikan strategi serta solusi yang paling sesuai.
          </p>

          {/* Dipisah dari paragraf di atas dan diberi latar sendiri, karena ini
              satu-satunya baris yang meminta pembacanya melakukan sesuatu.
              Nomor salah ketik adalah cara paling umum lead hangus, dan di sini
              orangnya masih ingat nomor apa yang barusan dia tulis. */}
          <p className="mt-6 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-600">
            Mohon pastikan nomor WhatsApp yang didaftarkan aktif.
          </p>

          <Link
            href="/"
            className="mt-8 inline-block rounded-xl bg-[#0A1E3F] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1A365D]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
