import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Montserrat } from 'next/font/google';
import QRCode from 'qrcode';
import StickyHeader from '../../components/StickyHeader';
import Footer from '../../components/Footer';
import PrintInvoiceButton from '../../components/PrintInvoiceButton';
import { BOOTCAMP_EVENT } from '../../lib/bootcampEvent';
import { normalizeTicketCode, ticketUrl } from '../../lib/bootcampTicket';
import { getRegistrantByTicketCode, type Registrant } from '../../lib/bootcampSheet';

const montserrat = Montserrat({ weight: ['400', '600', '700', '900'], subsets: ['latin'] });

// Halaman ini adalah tiket masuk seseorang, lengkap dengan namanya. Header
// robots inilah yang benar-benar dipatuhi mesin pencari kalau tautannya bocor
// dari grup WhatsApp — robots.txt sifatnya cuma anjuran.
export const metadata: Metadata = {
  title: 'E-Tiket Bootcamp - Sekolah Digital Bisnis Indonesia',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

const WHATSAPP_ADMIN_HREF = `https://wa.me/${BOOTCAMP_EVENT.whatsappAdmin}?text=${encodeURIComponent(
  'Halo, saya butuh bantuan terkait e-tiket bootcamp saya.'
)}`;

/**
 * Nama peserta ditampilkan utuh — ini tiketnya sendiri, dan panitia
 * mencocokkannya dengan identitas di meja registrasi. Yang dijaga adalah
 * kodenya: tanpa kode yang benar, halaman ini tidak menyebut nama siapa pun.
 */
export default async function TiketPage({ params }: { params: Promise<{ kode: string }> }) {
  const { kode } = await params;
  const code = normalizeTicketCode(kode);

  let registrant: Registrant | null = null;
  let lookupFailed = false;

  if (code) {
    try {
      registrant = await getRegistrantByTicketCode(code);
    } catch (err) {
      // Sheet tidak terbaca (kuota, izin dicabut, env kosong) bukan berarti
      // tiketnya palsu — itu dua pesan yang sangat berbeda buat peserta yang
      // sudah berdiri di depan pintu.
      console.error('Gagal membaca sheet tiket bootcamp:', err);
      lookupFailed = true;
    }
  }

  const valid = Boolean(code && registrant?.paid);
  const qrSvg = valid
    ? await QRCode.toString(ticketUrl(code as string), {
        type: 'svg',
        margin: 0,
        errorCorrectionLevel: 'Q',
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
        @media print {
          @page { margin: 8mm; }
          body { background: #fff; }

          /* Browser membuang warna latar saat mencetak kecuali diminta tegas.
             Tanpa ini kepala tiket yang navy dan strip status yang hijau
             tercetak jadi kotak putih — lengkap dengan teks putih di atasnya,
             yang artinya nama acara dan konfirmasi lunas hilang sama sekali
             dari kertas. */
          .tiket-cetak, .tiket-cetak * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          /* Satu tiket harus muat di satu halaman: yang tersobek di tengah
             tidak bisa ditunjukkan ke panitia.

             Ukuran layar dirancang untuk digulir, jadi apa adanya ia meluber ke
             halaman kedua yang isinya cuma sisa kotak catatan. Semua jarak dan
             ukuran huruf di bawah dipadatkan khusus untuk kertas — !important
             dipakai karena yang dilawan adalah utility Tailwind di markup, yang
             spesifisitasnya sama dan menang karena urutan. */
          .tiket-cetak {
            break-inside: avoid;
            box-shadow: none;
            border-color: #cbd5e1;
            max-width: 430px;
            margin: 0 auto;
          }

          .tiket-kepala { padding: 14px 18px !important; }
          .tiket-kepala > div { margin-bottom: 10px !important; }
          .tiket-kepala img { height: 22px !important; }
          .tiket-kepala h1 { font-size: 14px !important; line-height: 19px !important; }
          .tiket-kepala p { font-size: 10px !important; line-height: 14px !important; }

          .tiket-status { padding: 7px 18px !important; }
          .tiket-status p { font-size: 11px !important; line-height: 15px !important; }
          .tiket-status .material-symbols-outlined { font-size: 16px !important; }

          .tiket-qr-blok { padding: 16px 18px 10px !important; }
          .tiket-qr { width: 158px !important; height: 158px !important; }
          .tiket-qr-blok p:first-of-type { margin-top: 12px !important; font-size: 9px !important; }
          .tiket-qr-blok p:last-of-type { font-size: 16px !important; line-height: 22px !important; }

          .tiket-detail { padding: 12px 18px !important; }
          .tiket-detail > div { padding-bottom: 7px !important; margin-top: 7px !important; }
          .tiket-detail > div:first-child { margin-top: 0 !important; }
          .tiket-detail span:first-child { font-size: 9px !important; line-height: 12px !important; }
          .tiket-detail span:last-child { font-size: 11px !important; line-height: 15px !important; }
          /* Nama peserta tetap yang paling menonjol — itu yang dicocokkan
             panitia dengan identitas di meja registrasi. */
          .tiket-detail .text-lg { font-size: 14px !important; line-height: 19px !important; }

          .tiket-catatan { padding: 9px 18px !important; }
          .tiket-catatan p { font-size: 9px !important; line-height: 13px !important; }
          .tiket-catatan .material-symbols-outlined { font-size: 14px !important; }
        }
      `}</style>

      <main
        className={`${montserrat.className} bg-[#f8f9ff] print:bg-white text-[#0b1c30] min-h-screen`}
      >
        <div className="max-w-xl mx-auto px-5 md:px-8 pt-32 md:pt-40 pb-20 print:p-0">
          {valid && registrant ? (
            <TicketCard registrant={registrant} code={code as string} qrSvg={qrSvg as string} />
          ) : (
            <FailureCard
              lookupFailed={lookupFailed}
              unpaid={Boolean(registrant && !registrant.paid)}
            />
          )}
        </div>
      </main>

      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}

function TicketCard({
  registrant,
  code,
  qrSvg,
}: {
  registrant: Registrant;
  code: string;
  qrSvg: string;
}) {
  const sudahCheckin = Boolean(registrant.waktuCheckin);

  return (
    <>
      <div className="tiket-cetak bg-white rounded-2xl border border-[#01072b]/15 overflow-hidden shadow-[0_4px_24px_rgba(23,31,66,0.07)] print:shadow-none">
        {/* KEPALA TIKET */}
        <div className="tiket-kepala bg-[#01072b] text-white px-6 py-6 md:px-8">
          <div className="flex items-center justify-between gap-4 mb-5">
            {/* Logo ini tidak punya kanal alpha — latarnya putih solid. Filter
                "brightness-0 invert" yang biasa dipakai untuk menempelkan logo
                gelap ke latar gelap justru mengubah seluruh kotaknya jadi putih
                polos, dan logonya hilang. Diberi alas putih saja: warna merek
                tetap utuh, dan alasnya menyatu dengan latar logo itu sendiri. */}
            <span className="bg-white rounded-md px-3 py-2 inline-flex shrink-0">
              <Image
                src="/bootcamp-image/logo-sdbi.webp"
                alt="Sekolah Digital Bisnis Indonesia"
                width={160}
                height={40}
                priority
                className="h-7 w-auto object-contain"
              />
            </span>
            <span className="text-[11px] leading-4 tracking-[0.18em] font-semibold text-[#feba42] uppercase">
              E-Tiket
            </span>
          </div>
          <h1 className="text-lg md:text-xl leading-7 font-bold">{BOOTCAMP_EVENT.title}</h1>
          <p className="text-sm leading-5 text-white/70 mt-1">{BOOTCAMP_EVENT.collaboration}</p>
        </div>

        {/* STATUS LUNAS */}
        <div className="tiket-status flex items-center gap-2 bg-[#10B981]/10 border-b border-[#10B981]/20 px-6 md:px-8 py-3">
          <span
            className="material-symbols-outlined text-[#10B981] text-xl"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            verified
          </span>
          <p className="text-sm leading-5 font-semibold text-[#047857]">
            Pembayaran terkonfirmasi — seat Anda sudah aman
          </p>
        </div>

        {/* QR */}
        <div className="tiket-qr-blok px-6 md:px-8 pt-8 pb-6 text-center">
          <div
            className="tiket-qr w-52 h-52 md:w-60 md:h-60 mx-auto [&>svg]:w-full [&>svg]:h-full"
            /* QR dibuat di server oleh library qrcode dari URL tiket sendiri —
               tidak ada masukan pengguna yang ikut masuk ke markup ini. */
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <p className="mt-5 text-[11px] leading-4 tracking-[0.18em] text-[#46464e] uppercase font-semibold">
            Kode Tiket
          </p>
          <p className="text-xl leading-7 font-bold tracking-[0.12em] text-[#01072b] mt-1">{code}</p>
        </div>

        {/* GARIS SOBEK */}
        <div className="relative">
          <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#f8f9ff] print:bg-white border border-[#01072b]/15" />
          <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#f8f9ff] print:bg-white border border-[#01072b]/15" />
          <div className="border-t-2 border-dashed border-[#E2E8F0] mx-6" />
        </div>

        {/* DETAIL */}
        <div className="tiket-detail px-6 md:px-8 py-7 space-y-4">
          <Detail label="Nama Peserta" value={registrant.nama} emphasis />
          <Detail label="Tanggal" value={`${BOOTCAMP_EVENT.dayName}, ${BOOTCAMP_EVENT.date}`} />
          <Detail label="Waktu" value={BOOTCAMP_EVENT.time} />
          <Detail label="Lokasi" value={`${BOOTCAMP_EVENT.location} — ${BOOTCAMP_EVENT.address}`} />
          <Detail
            label="Status Kehadiran"
            value={sudahCheckin ? `Sudah check-in ${registrant.waktuCheckin}` : 'Belum check-in'}
          />
        </div>

        <div className="tiket-catatan bg-[#ffdeae]/30 border-t border-[#feba42]/40 px-6 md:px-8 py-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-[#7f5600] shrink-0 text-xl">info</span>
          <p className="text-sm leading-5 text-[#604100]">
            Tunjukkan QR ini ke panitia di meja registrasi. <strong>Satu QR hanya berlaku untuk
            satu kali check-in</strong>, jadi mohon tidak membagikan tangkapan layar tiket ini ke
            orang lain.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 print:hidden">
        <PrintInvoiceButton label="Simpan / Cetak Tiket (PDF)" />
        <a
          href={WHATSAPP_ADMIN_HREF}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full text-center text-sm leading-5 text-[#46464e] underline underline-offset-4 hover:text-[#01072b] transition-colors py-2"
        >
          Ada kendala dengan tiket ini? Hubungi panitia
        </a>
      </div>
    </>
  );
}

function Detail({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-1 pb-3 border-b border-[#E2E8F0]/70 last:border-0 last:pb-0">
      <span className="text-[11px] leading-4 tracking-[0.14em] text-[#46464e] uppercase font-semibold shrink-0">
        {label}
      </span>
      <span
        className={`md:text-right md:pl-6 text-[#01072b] ${
          emphasis ? 'text-lg leading-7 font-bold' : 'text-sm leading-5 font-semibold'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function FailureCard({ lookupFailed, unpaid }: { lookupFailed: boolean; unpaid: boolean }) {
  const { icon, title, body } = lookupFailed
    ? {
        icon: 'cloud_off',
        title: 'Tiket Belum Bisa Ditampilkan',
        body: 'Kami sedang tidak bisa membaca data peserta. Tiket Anda tidak hilang — silakan muat ulang halaman ini beberapa saat lagi, atau hubungi panitia kalau Anda sudah berada di lokasi.',
      }
    : unpaid
      ? {
          icon: 'schedule',
          title: 'Pembayaran Belum Dikonfirmasi',
          body: 'Pendaftaran Anda sudah kami terima, tetapi pembayarannya belum tercatat lunas. Kalau Anda sudah transfer, kirimkan bukti pembayarannya ke panitia agar tiket Anda segera diaktifkan.',
        }
      : {
          icon: 'confirmation_number',
          title: 'Tiket Tidak Ditemukan',
          body: 'Kode pada tautan ini tidak cocok dengan tiket mana pun. Pastikan Anda membuka tautan terbaru yang dikirim panitia lewat WhatsApp, atau hubungi kami untuk dibantu.',
        };

  return (
    <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm px-6 md:px-10 py-12 text-center">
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
