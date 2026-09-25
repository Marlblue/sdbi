import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import QRCode from 'qrcode';
import BootcampCertificate from '../../components/BootcampCertificate';
import PrintInvoiceButton from '../../components/PrintInvoiceButton';
import FontIkon from '../../components/FontIkon';
import { certificateUrl, formatCertificateNumber } from '../../lib/bootcampCertificate';

const montserrat = Montserrat({ weight: ['400', '600', '700'], subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Pratinjau Sertifikat - SDBI',
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Pratinjau desain sertifikat dengan data karangan.
 *
 * Ada supaya desainnya bisa dilihat dan disetel TANPA menyentuh spreadsheet:
 * tidak perlu menerbitkan sertifikat sungguhan ke peserta sungguhan hanya untuk
 * memeriksa apakah bingkainya sudah pas. Konsekuensi lain yang sama pentingnya:
 * halaman ini tidak membaca Sheets sama sekali, jadi ia tetap terbuka di `next
 * dev`: jalur baca spreadsheet sedang bermasalah di Turbopack dan menjatuhkan
 * halaman sertifikat maupun halaman tiket dengan 500 di sana.
 *
 * Lembarannya digambar oleh komponen yang sama persis dengan yang diterima
 * peserta, jadi yang disetujui di sini memang yang terkirim.
 */

export const dynamic = 'force-dynamic';

/** Nama terpanjang yang pernah masuk sheet pendaftar, untuk menguji baris nama. */
const NAMA_CONTOH = 'Reza Ardiansyah Afandi';
const KODE_CONTOH = 'SERT-A2B3C4D5';

export default async function PratinjauSertifikatPage({
  searchParams,
}: {
  searchParams: Promise<{ nama?: string }>;
}) {
  const { nama } = await searchParams;
  // Nama panjang adalah cara termurah menemukan tata letak yang pecah, dan
  // pendaftar dengan gelar di depan dan belakang namanya bukan hal langka.
  const namaPratinjau = (nama ?? '').trim() || NAMA_CONTOH;

  const qrSvg = await QRCode.toString(certificateUrl(KODE_CONTOH), {
    type: 'svg',
    margin: 0,
    errorCorrectionLevel: 'M',
    color: { dark: '#01072b', light: '#ffffff' },
  });


  return (
    <main className={`${montserrat.className} bg-[#f8f9ff] print:bg-white text-[#0b1c30] min-h-screen print:min-h-0`}>
      {/* Tombol cetak di bawah memakai ikon; tanpa font ini yang tampil kata "download". */}
      <FontIkon />
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-10 print:p-0 print:max-w-none">
        <header className="mb-6 print:hidden">
          <p className="text-[11px] leading-4 tracking-[0.18em] font-semibold text-[#46464e] uppercase">
            Panel Panitia
          </p>
          <h1 className="text-2xl leading-8 font-bold text-[#01072b] mt-1">Pratinjau Sertifikat</h1>
          <p className="text-sm leading-5 text-[#46464e] mt-1">
            Desain yang sama persis dengan yang diterima peserta, diisi data karangan.
          </p>
        </header>

        <div className="mb-6 bg-[#ffdeae]/30 border border-[#feba42]/40 rounded-lg px-4 py-3 print:hidden">
          <p className="text-sm leading-5 text-[#604100]">
            <strong>Ini bukan sertifikat siapa pun.</strong> Namanya karangan,
            dan halaman ini tidak membaca spreadsheet. Untuk mencoba nama lain, tambahkan{' '}
            <code className="bg-white/70 px-1 rounded">?nama=Nama%20Panjang%20Sekali</code> di
            alamatnya.
          </p>
        </div>

        <div className="overflow-x-auto print:overflow-visible -mx-4 px-4 md:mx-0 md:px-0 print:mx-0 print:px-0">
          <div className="min-w-[560px] print:min-w-0">
            <BootcampCertificate
              nama={namaPratinjau}
              nomor={formatCertificateNumber(350)}
              qrSvg={qrSvg}
            />
          </div>
        </div>

        <div className="mt-6 max-w-md mx-auto print:hidden">
          <PrintInvoiceButton label="Coba Cetak (PDF)" />
        </div>
      </div>
    </main>
  );
}
