import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import StickyHeader from '../../components/StickyHeader';
import Footer from '../../components/Footer';
import { getOrderByAccessToken } from '../../lib/orders';
import { halamanDibatasi } from '../../lib/pageRateLimit';
import { isAccessExpired } from '../../lib/orderExpiry';
import { getCourseBySlug } from '../../lib/courses';
import { folderDriveKelas, getCourseDriveUrl } from '../../lib/courseDrive';
import { maskEmail, whatsappHref } from '../../lib/support';

export const dynamic = 'force-dynamic';

// robots.txt already disallows /akses, but that is only advisory and does not
// cover a URL a crawler reaches from a shared link. This header/meta is the
// part search engines actually honour, so the buyer's delivery page stays out
// of the index even if their token URL escapes.
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

const WHATSAPP_SUPPORT_HREF = whatsappHref(
  'Halo, saya butuh bantuan terkait akses kelas e-course saya.'
);

/** Layar penolakan yang dipakai gerbang laju di bawah. */
function TerlaluBanyak() {
  return (
    <>
      <StickyHeader />
      <main className="bg-white min-h-[70vh]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-40 pb-24 text-center">
          <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">
            Terlalu Banyak Permintaan
          </h1>
          <p className="text-[#6B7280] mb-8">
            Halaman ini dibuka terlalu sering dari jaringan Anda. Tunggu beberapa menit, lalu
            muat ulang. Tautan akses Anda tidak berubah dan tetap berlaku.
          </p>
          <Link
            href={WHATSAPP_SUPPORT_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block bg-[#0A1E3F] text-white px-8 py-4 rounded-xl font-bold hover:bg-[#0A1E3F]/90 transition-all shadow-md"
          >
            Hubungi Admin via WhatsApp
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default async function AksesPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Dihitung sebelum Supabase disentuh: itulah gunanya. Lihat pageRateLimit.ts.
  if (await halamanDibatasi('akses')) {
    return <TerlaluBanyak />;
  }

  let course = null;
  let folderDrive: string | undefined;
  let isExpired = false;
  let maskedEmail: string | null = null;
  // Database yang tidak terjawab bukan berarti tautannya salah. Dulu keduanya
  // jatuh ke layar yang sama, "Link Akses Tidak Ditemukan", yang membuat
  // pembeli sah mengira pembayarannya hilang.
  let lookupFailed = false;

  try {
    const order = await getOrderByAccessToken(token);
    if (order && order.status === 'paid') {
      maskedEmail = maskEmail(order.customerEmail);
      isExpired = isAccessExpired(order);
      if (!isExpired) {
        course = getCourseBySlug(order.slug) ?? null;
        folderDrive = folderDriveKelas(order.slug);
      }
    }
  } catch (err) {
    console.error('Gagal mengambil data akses:', err);
    lookupFailed = true;
  }

  return (
    <>
      <StickyHeader />
      <main className="bg-white min-h-[70vh]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-40 pb-24 text-center">
          {course && folderDrive ? (
            <>
              <div className="relative w-full max-w-xs aspect-video mx-auto mb-6 rounded-2xl overflow-hidden shadow-md bg-gray-100">
                <Image src={course.image} alt={course.title} fill className="object-contain" />
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">{course.title}</h1>
              <p className="text-[#6B7280] mb-4">
                {course.isEbook
                  ? 'Terima kasih telah membeli ebook ini. Klik tombol di bawah untuk mulai membaca.'
                  : 'Terima kasih telah membeli kelas ini. Klik tombol di bawah untuk mulai belajar.'}
              </p>
              {maskedEmail && (
                <div className="text-sm text-[#0A1E3F] bg-[#0A1E3F]/5 border border-[#0A1E3F]/10 rounded-xl px-5 py-4 mb-6 text-left">
                  <p className="font-bold mb-1">Penting sebelum membuka materi:</p>
                  <p className="text-[#6B7280]">
                    {course.isEbook ? 'Materi ini' : 'Video ini'} hanya bisa diakses jika Anda login Google dengan
                    email <strong className="text-[#0A1E3F]">{maskedEmail}</strong>. Jika belum login dengan
                    email tersebut, silakan buka{' '}
                    <a
                      href="https://accounts.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-medium"
                    >
                      accounts.google.com
                    </a>{' '}
                    dan login dulu sebelum klik tombol di bawah. Materi untuk penggunaan pribadi, mohon
                    tidak disebarluaskan.
                  </p>
                </div>
              )}
              <a
                href={getCourseDriveUrl(folderDrive)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-[#F5821F] text-white px-8 py-4 rounded-xl font-bold hover:bg-[#F5821F]/90 hover:-translate-y-0.5 transition-all shadow-md"
              >
                Akses Materi Kelas
              </a>
            </>
          ) : lookupFailed ? (
            <>
              <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">Akses Belum Bisa Ditampilkan</h1>
              <p className="text-[#6B7280] mb-8">
                Kami sedang tidak bisa membaca data pesanan. Akses Anda tidak hilang. Silakan muat
                ulang halaman ini beberapa saat lagi.
              </p>
              <Link
                href={WHATSAPP_SUPPORT_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-[#0A1E3F] text-white px-8 py-4 rounded-xl font-bold hover:bg-[#0A1E3F]/90 transition-all shadow-md"
              >
                Hubungi Admin via WhatsApp
              </Link>
            </>
          ) : isExpired ? (
            <>
              <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">Akses Anda Sudah Kedaluwarsa</h1>
              <p className="text-[#6B7280] mb-8">
                Akses kelas ini sudah melewati batas waktu berlaku. Hubungi admin kami untuk bantuan
                lebih lanjut.
              </p>
              <Link
                href={WHATSAPP_SUPPORT_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-[#0A1E3F] text-white px-8 py-4 rounded-xl font-bold hover:bg-[#0A1E3F]/90 transition-all shadow-md"
              >
                Hubungi Admin via WhatsApp
              </Link>
            </>
          ) : (
            <>
              <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">Link Akses Tidak Ditemukan</h1>
              <p className="text-[#6B7280] mb-8">
                Kami tidak dapat menemukan akses kelas untuk tautan ini, atau pembayaran Anda belum
                kami konfirmasi. Jika Anda merasa sudah membayar, mohon tunggu beberapa menit atau
                hubungi tim kami untuk dibantu.
              </p>
              <Link
                href={WHATSAPP_SUPPORT_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-[#0A1E3F] text-white px-8 py-4 rounded-xl font-bold hover:bg-[#0A1E3F]/90 transition-all shadow-md"
              >
                Hubungi Admin via WhatsApp
              </Link>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
