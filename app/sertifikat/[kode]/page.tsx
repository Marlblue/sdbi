import type { Metadata } from 'next';
import Link from 'next/link';
import { Montserrat } from 'next/font/google';
import QRCode from 'qrcode';
import StickyHeader from '../../components/StickyHeader';
import Footer from '../../components/Footer';
import PrintInvoiceButton from '../../components/PrintInvoiceButton';
import BootcampCertificate from '../../components/BootcampCertificate';
import { BOOTCAMP_EVENT } from '../../lib/bootcampEvent';
import { certificateUrl, normalizeCertificateCode } from '../../lib/bootcampCertificate';
import { getRegistrantByCertificateCode, type Registrant } from '../../lib/bootcampSheet';

const montserrat = Montserrat({ weight: ['400', '600', '700'], subsets: ['latin'] });

// Halaman ini menyebut nama seseorang. Header robots inilah yang benar-benar
// dipatuhi mesin pencari kalau tautannya dibagikan ke media sosial — robots.txt
// sifatnya cuma anjuran.
export const metadata: Metadata = {
  title: 'E-Sertifikat Bootcamp - Sekolah Digital Bisnis Indonesia',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

const WHATSAPP_ADMIN_HREF = `https://wa.me/${BOOTCAMP_EVENT.whatsappAdmin}?text=${encodeURIComponent(
  'Halo, saya butuh bantuan terkait e-sertifikat bootcamp saya.'
)}`;

export default async function SertifikatPage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const code = normalizeCertificateCode(kode);

  let registrant: Registrant | null = null;
  let lookupFailed = false;

  if (code) {
    try {
      registrant = await getRegistrantByCertificateCode(code);
    } catch (err) {
      // Sheet tidak terbaca (kuota, izin dicabut, env kosong) bukan berarti
      // sertifikatnya tidak ada — dua pesan yang sangat berbeda buat peserta.
      console.error('Gagal membaca sheet sertifikat bootcamp:', err);
      lookupFailed = true;
    }
  }

  const valid = Boolean(code && registrant?.nomorSertifikat);
  const qrSvg = valid
    ? await QRCode.toString(certificateUrl(code as string), {
        type: 'svg',
        margin: 0,
        errorCorrectionLevel: 'M',
        color: { dark: '#01072b', light: '#ffffff' },
      })
    : null;

  return (
    <>
      <div className="print:hidden">
        <StickyHeader />
      </div>
      {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        rel="stylesheet"
      />
      <style>{`
        .material-symbols-outlined { font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; }
      `}</style>

      <main
        className={`${montserrat.className} bg-[#f8f9ff] print:bg-white text-[#0b1c30] min-h-screen`}
      >
        <div className="max-w-5xl mx-auto px-4 md:px-8 pt-32 md:pt-40 pb-20 print:p-0 print:max-w-none">
          {valid && registrant ? (
            <>
              {/* Di bawah ~560px, lembar A4 mendatar mengecil sampai teksnya
                  tidak terbaca. Digulir ke samping lebih jujur daripada
                  menampilkannya utuh tapi buram. */}
              <div className="overflow-x-auto print:overflow-visible -mx-4 px-4 md:mx-0 md:px-0">
                <div className="min-w-[560px] print:min-w-0">
                  <BootcampCertificate
                    nama={registrant.nama}
                    nomor={registrant.nomorSertifikat}
                    code={code as string}
                    qrSvg={qrSvg as string}
                  />
                </div>
              </div>

              <p className="mt-4 text-sm leading-5 text-[#46464e] text-center md:hidden print:hidden">
                Geser ke samping untuk melihat sertifikat utuh, atau unduh PDF-nya di bawah.
              </p>

              <div className="mt-6 max-w-md mx-auto flex flex-col gap-3 print:hidden">
                <PrintInvoiceButton label="Simpan / Cetak Sertifikat (PDF)" />
                <a
                  href={WHATSAPP_ADMIN_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full text-center text-sm leading-5 text-[#46464e] underline underline-offset-4 hover:text-[#01072b] transition-colors py-2"
                >
                  Ada kendala dengan sertifikat ini? Hubungi panitia
                </a>
              </div>
            </>
          ) : (
            <FailureCard lookupFailed={lookupFailed} />
          )}
        </div>
      </main>

      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}

function FailureCard({ lookupFailed }: { lookupFailed: boolean }) {
  const { icon, title, body } = lookupFailed
    ? {
        icon: 'cloud_off',
        title: 'Sertifikat Belum Bisa Ditampilkan',
        body: 'Kami sedang tidak bisa membaca data peserta. Sertifikat Anda tidak hilang — silakan muat ulang halaman ini beberapa saat lagi, atau hubungi panitia.',
      }
    : {
        icon: 'workspace_premium',
        title: 'Sertifikat Tidak Ditemukan',
        body: 'Kode pada tautan ini tidak cocok dengan sertifikat mana pun. Pastikan Anda membuka tautan terbaru yang dikirim panitia lewat WhatsApp, atau hubungi kami untuk dibantu.',
      };

  return (
    <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm px-6 md:px-10 py-12 text-center max-w-xl mx-auto">
      <span className="material-symbols-outlined text-[#46464e] text-5xl mb-4 block">{icon}</span>
      <h1 className="text-xl md:text-2xl leading-8 font-bold text-[#01072b] mb-3">{title}</h1>
      <p className="text-base leading-6 text-[#46464e] mb-8">{body}</p>
      <Link
        href={WHATSAPP_ADMIN_HREF}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block bg-[#01072b] text-white px-7 py-3.5 rounded-lg font-semibold hover:bg-[#01072b]/90 transition-colors"
      >
        Hubungi Panitia via WhatsApp
      </Link>
    </div>
  );
}
