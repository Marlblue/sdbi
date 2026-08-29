import Image from 'next/image';
import { BOOTCAMP_EVENT } from '../lib/bootcampEvent';

/**
 * Print-only invoice sheet. Hidden on screen (`hidden print:block`) — the
 * konfirmasi page hides its normal UI the same way in reverse (`print:hidden`)
 * so "Unduh Invoice" prints just this clean A4 layout instead of the navbar,
 * hover-styled buttons, and footer social icons.
 */
/** '628118891601' -> '+62 811-8891-601' */
function formatWhatsapp(digits: string) {
  const local = digits.replace(/^62/, '');
  const match = local.match(/^(\d{3})(\d{4})(\d+)$/);
  return match ? `+62 ${match[1]}-${match[2]}-${match[3]}` : `+${digits}`;
}

export default function BootcampInvoice({ namaPeserta }: { namaPeserta: string }) {
  const printedOn = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="hidden print:block bg-white text-[#0b1c30] p-10 text-sm leading-relaxed">
      <div className="flex items-start justify-between pb-6 border-b-2 border-[#01072b]">
        <Image
          src="/bootcamp-image/logo-sdbi.webp"
          alt="Sekolah Digital Bisnis Indonesia"
          width={160}
          height={40}
          priority
          className="h-10 w-auto object-contain"
        />
        <div className="text-right">
          <h1 className="text-2xl font-bold tracking-wide">BUKTI PENDAFTARAN</h1>
          <p className="text-xs text-[#46464e] mt-1">Dicetak {printedOn}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-8 py-6 border-b border-[#E2E8F0]">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-[#46464e] mb-1">Peserta</p>
          <p className="font-semibold">{namaPeserta}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-widest text-[#46464e] mb-1">Status</p>
          <p className="font-semibold">Menunggu Pembayaran</p>
        </div>
      </div>

      <table className="w-full mt-6 border-collapse">
        <thead>
          <tr className="border-b-2 border-[#01072b] text-left text-[10px] uppercase tracking-widest text-[#46464e]">
            <th className="pb-2 font-semibold">Program</th>
            <th className="pb-2 font-semibold">Jadwal</th>
            <th className="pb-2 font-semibold text-right">Biaya</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-[#E2E8F0]">
            <td className="py-4 pr-4 align-top">
              <p className="font-semibold">{BOOTCAMP_EVENT.title}</p>
              <p className="text-[#46464e] text-xs mt-1">{BOOTCAMP_EVENT.location}</p>
            </td>
            <td className="py-4 pr-4 align-top">
              <p>
                {BOOTCAMP_EVENT.dayName}, {BOOTCAMP_EVENT.date}
              </p>
              <p className="text-[#46464e] text-xs mt-1">{BOOTCAMP_EVENT.time}</p>
            </td>
            <td className="py-4 text-right align-top font-semibold">{BOOTCAMP_EVENT.priceLabel}</td>
          </tr>
        </tbody>
      </table>

      <div className="flex justify-end">
        <div className="w-64 flex justify-between py-3 border-t-2 border-[#01072b] font-bold text-base">
          <span>Total</span>
          <span>{BOOTCAMP_EVENT.priceLabel}</span>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-3 gap-6">
        <div className="border border-[#E2E8F0] rounded p-4">
          <p className="text-[10px] uppercase tracking-widest text-[#46464e] mb-2">Bank Transfer</p>
          <p>Bank {BOOTCAMP_EVENT.bankName}</p>
          <p className="text-lg font-bold tracking-wide">{BOOTCAMP_EVENT.bankAccountNumber}</p>
          <p className="text-[#46464e]">a.n. {BOOTCAMP_EVENT.bankAccountName}</p>
        </div>
        <div className="border border-[#E2E8F0] rounded p-4 flex flex-col items-center text-center">
          <p className="text-[10px] uppercase tracking-widest text-[#46464e] mb-2 self-start">QRIS</p>
          <Image
            src="/bootcamp-konfirmasi/QRIS Infak Bandung.webp"
            alt="QRIS Infak LAZ Rabbani Bandung"
            width={200}
            height={200}
            className="w-24 h-24 object-contain"
          />
          <p className="text-[#46464e] text-xs mt-2">Scan dengan e-wallet / m-banking</p>
        </div>
        <div className="border border-[#E2E8F0] rounded p-4">
          <p className="text-[10px] uppercase tracking-widest text-[#46464e] mb-2">Konfirmasi Pembayaran</p>
          <p>Kirim bukti transfer via WhatsApp ke:</p>
          <p className="font-semibold">{formatWhatsapp(BOOTCAMP_EVENT.whatsappAdmin)}</p>
          <p className="text-[#46464e] mt-2">
            Bayar maksimal 24 jam setelah pendaftaran untuk mengamankan seat Anda.
          </p>
        </div>
      </div>

      <div className="mt-4 text-xs leading-relaxed text-[#604100] bg-[#fff8ec] border border-[#E2E8F0] rounded p-3">
        <strong>Catatan Pembayaran:</strong> Mohon cantumkan Nama Lengkap Pendaftar
        {' '}<strong>&ldquo;{namaPeserta}&rdquo;</strong> pada berita/keterangan transfer (atau saat
        konfirmasi via WhatsApp untuk QRIS) agar pembayaran mudah diverifikasi.
      </div>

      <p className="mt-10 pt-4 border-t border-[#E2E8F0] text-center text-xs text-[#46464e]">
        {BOOTCAMP_EVENT.collaboration}
      </p>
    </div>
  );
}
