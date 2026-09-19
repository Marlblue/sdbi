import type { Metadata } from 'next';
import Image from 'next/image';
import { Montserrat } from 'next/font/google';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import StickyHeader from '../../components/StickyHeader';
import Footer from '../../components/Footer';
import PrintInvoiceButton from '../../components/PrintInvoiceButton';
import BootcampInvoice from '../../components/BootcampInvoice';
import { BOOTCAMP_EVENT, BOOTCAMP_REGISTERED_COOKIE } from '../../lib/bootcampEvent';

const montserrat = Montserrat({
  weight: ['400', '600', '700', '900'],
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Registration Confirmation & Payment - Sekolah Digital Bisnis Indonesia',
  robots: { index: false, follow: true },
};

export const dynamic = 'force-dynamic';

export default async function BootcampKonfirmasiPage() {
  // Only reachable right after a successful /api/bootcamp-registration submit
  // (that route sets this cookie), which keeps people from landing here, and on
  // its payment instructions, by guessing the URL instead of registering.
  const cookieStore = await cookies();
  const terdaftar = cookieStore.get(BOOTCAMP_REGISTERED_COOKIE);
  if (!terdaftar) {
    redirect('/bootcamp#form-section');
  }

  // Nama dibawa cookie itu, bukan `?nama=` di URL: halaman ini memuat GTM, dan
  // alamat halaman ikut terkirim ke GA4 dan Meta. Alasannya di route pendaftaran.
  // "1" adalah nilai cookie versi lama yang mungkin masih hidup di browser
  // seseorang selama 30 menit setelah deploy.
  const namaCookie = terdaftar.value.trim();
  const namaPeserta = namaCookie && namaCookie !== '1' ? namaCookie : 'Peserta';

  const waMessage = `Halo, saya ${namaPeserta} sudah melakukan pembayaran untuk pendaftaran ${BOOTCAMP_EVENT.title}. Berikut bukti pembayarannya.`;
  const waHref = `https://wa.me/${BOOTCAMP_EVENT.whatsappAdmin}?text=${encodeURIComponent(waMessage)}`;

  return (
    <>
      <div className="print:hidden">
        <StickyHeader />
      </div>
      {/* Scoped here for the same reason as /bootcamp: see the note there.
          display=block stops the literal ligature text flashing before the
          glyphs load. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        rel="stylesheet"
      />
      <style>{`
        .material-symbols-outlined { font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; }
        @keyframes bootcampFadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media print {
          @page { margin: 14mm; }
          body { background: #fff; }
        }
      `}</style>

      <div className={`${montserrat.className} print:hidden bg-[#f8f9ff] text-[#0b1c30] text-base leading-6 min-h-screen flex flex-col`}>
        <main className="flex-grow flex flex-col items-center justify-center py-[48px] md:py-[80px] px-[20px] md:px-[32px] max-w-3xl mx-auto w-full">
          {/* SUCCESS BANNER */}
          <div className="text-center mb-10 w-full" style={{ animation: 'bootcampFadeIn 0.5s ease-out' }}>
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-[#10B981]/10 mb-6">
              <span
                className="material-symbols-outlined text-[#10B981] text-5xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                check_circle
              </span>
            </div>
            <h1 className="text-2xl leading-8 md:text-[32px] md:leading-10 font-bold text-[#01072b] mb-4">
              Pendaftaran Berhasil Dikirim!
            </h1>
            <p className="text-lg leading-7 text-[#46464e] max-w-xl mx-auto">
              Satu langkah lagi untuk mengamankan seat Anda di {BOOTCAMP_EVENT.title}.
            </p>
          </div>

          {/* REGISTRATION SUMMARY CARD */}
          <div className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-6 md:p-8 mb-8 shadow-sm">
            <h2 className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#46464e] mb-6 uppercase border-b border-[#E2E8F0] pb-4">
              Ringkasan Pendaftaran
            </h2>
            <div className="space-y-4 text-base leading-6">
              <div className="flex flex-col md:flex-row md:justify-between pb-3 border-b border-[#E2E8F0]/50">
                <span className="text-[#46464e] mb-1 md:mb-0">Nama Peserta:</span>
                <span className="font-semibold text-[#01072b]">{namaPeserta}</span>
              </div>
              <div className="flex flex-col md:flex-row md:justify-between pb-3 border-b border-[#E2E8F0]/50">
                <span className="text-[#46464e] mb-1 md:mb-0">Bootcamp:</span>
                <span className="font-semibold text-[#01072b] md:text-right">{BOOTCAMP_EVENT.title}</span>
              </div>
              <div className="flex flex-col md:flex-row md:justify-between pb-3 border-b border-[#E2E8F0]/50">
                <span className="text-[#46464e] mb-1 md:mb-0">Lokasi:</span>
                <span className="font-semibold text-[#01072b] md:text-right">{BOOTCAMP_EVENT.location}</span>
              </div>
              <div className="flex flex-col md:flex-row md:justify-between">
                <span className="text-[#46464e] mb-1 md:mb-0">Tanggal:</span>
                <span className="font-semibold text-[#01072b] md:text-right">
                  {BOOTCAMP_EVENT.dayName}, {BOOTCAMP_EVENT.date}
                </span>
              </div>
            </div>
          </div>

          {/* PAYMENT INSTRUCTIONS */}
          <div
            className="w-full bg-white border border-[#01072b]/20 rounded-xl p-6 md:p-10 mb-10 text-center"
            style={{ boxShadow: '0 4px 20px rgba(23, 31, 66, 0.05)' }}
          >
            <div className="mb-8">
              <p className="text-[14px] leading-[16px] tracking-widest font-semibold text-[#46464e] uppercase mb-2">
                Total Pembayaran
              </p>
              <div className="text-[32px] leading-10 md:text-[40px] md:leading-[48px] md:tracking-[-0.02em] text-[#01072b] font-bold bg-[#dde1ff]/30 inline-block px-6 py-3 rounded-lg border border-[#dde1ff]">
                Rp149.000
              </div>
            </div>
            <p className="text-base leading-6 text-[#46464e] mb-3 max-w-lg mx-auto">
              Silakan lakukan pembayaran ke rekening di bawah ini sebelum{' '}
              <strong className="text-[#01072b]">24 Jam</strong> untuk menghindari pembatalan otomatis.
            </p>
            <p className="text-sm leading-5 text-[#46464e] italic mb-8 max-w-lg mx-auto">
              Pembayaran tersebut akan dialokasikan sebagai sedekah / infak program-program kebaikan yang
              dijalankan LAZ Rabbani.
            </p>

            {/* Bank Transfer & QRIS: dua kanal pembayaran berdampingan */}
            <div className="max-w-3xl mx-auto text-left">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-[#E2E8F0] rounded-lg p-5 bg-[#F8FAFC] hover:border-[#01072b]/30 transition-colors">
                  <div className="flex items-center gap-3 mb-4 border-b border-[#E2E8F0] pb-3">
                    <span className="material-symbols-outlined text-[#01072b]">account_balance</span>
                    <h3 className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#01072b]">
                      Bank Transfer
                    </h3>
                  </div>
                  <div className="mb-2">
                    <p className="text-sm leading-5 text-[#46464e] mb-1">Bank {BOOTCAMP_EVENT.bankName}</p>
                    <p className="text-2xl leading-8 font-semibold text-[#01072b] tracking-wide">
                      {BOOTCAMP_EVENT.bankAccountNumber}
                    </p>
                  </div>
                  <p className="text-sm leading-5 text-[#46464e]">a.n. {BOOTCAMP_EVENT.bankAccountName}</p>
                </div>

                <div className="border border-[#E2E8F0] rounded-lg p-5 bg-[#F8FAFC] hover:border-[#01072b]/30 transition-colors flex flex-col">
                  <div className="flex items-center gap-3 mb-4 border-b border-[#E2E8F0] pb-3">
                    <span className="material-symbols-outlined text-[#01072b]">qr_code_2</span>
                    <h3 className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#01072b]">
                      QRIS
                    </h3>
                  </div>
                  <div className="flex-grow flex items-center justify-center">
                    <a
                      href="/bootcamp-konfirmasi/QRIS Infak Bandung.webp"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative w-full aspect-square max-w-[380px] bg-white rounded-md overflow-hidden border border-[#E2E8F0] block cursor-zoom-in hover:border-[#01072b]/30 transition-colors"
                    >
                      <Image
                        src="/bootcamp-konfirmasi/QRIS Infak Bandung.webp"
                        alt="QRIS Infak LAZ Rabbani Bandung"
                        fill
                        sizes="(min-width: 768px) 340px, 80vw"
                        className="object-contain"
                      />
                    </a>
                  </div>
                  <p className="text-sm leading-5 text-[#46464e] text-center mt-3">
                    Scan langsung dengan aplikasi e-wallet / m-banking, atau ketuk untuk mengunduh
                  </p>
                </div>
              </div>

              {/* Nama pendaftar sudah kita ketahui, jadi tunjukkan langsung apa yang harus ditulis di berita transfer, bukan cuma instruksi umum. */}
              <div className="mt-4 flex items-start gap-3 bg-[#ffdeae]/30 border border-[#feba42]/40 rounded-lg p-4">
                <span className="material-symbols-outlined text-[#7f5600] shrink-0">info</span>
                <p className="text-sm leading-5 text-[#604100]">
                  <strong>Catatan Pembayaran:</strong> Mohon cantumkan nama lengkap pendaftar{' '}
                  <strong>&ldquo;{namaPeserta}&rdquo;</strong> pada berita/keterangan transfer (atau saat
                  konfirmasi via WhatsApp untuk QRIS) agar pembayaran mudah diverifikasi.
                </p>
              </div>
            </div>
          </div>

          {/* ACTION BUTTONS */}
          <div className="w-full flex flex-col gap-4">
            <a
              href={waHref}
              data-wa="bootcamp_konfirmasi"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-[#ffdeae] text-[#01072b] text-base leading-6 font-semibold py-4 rounded-lg flex items-center justify-center gap-2 hover:bg-[#feba42] transition-colors duration-200"
            >
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                chat
              </span>
              Konfirmasi Pembayaran via WhatsApp
            </a>
            <PrintInvoiceButton />
          </div>
        </main>
      </div>

      <BootcampInvoice namaPeserta={namaPeserta} />

      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}
