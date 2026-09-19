import { BOOTCAMP_EVENT } from '../lib/bootcampEvent';

/**
 * Menggantikan formulir pendaftaran setelah pendaftaran ditutup.
 *
 * Halamannya sengaja tidak dihapus: tautannya sudah beredar di WhatsApp dan
 * media sosial, dan orang yang membukanya perlu tahu acaranya masih berjalan
 * tapi kuotanya habis, bukan mendarat di 404 yang terbaca seperti acaranya
 * batal. Yang sudah lunas juga masih memakai halaman ini sebagai rujukan
 * tanggal dan lokasi.
 */
export default function BootcampClosedNotice() {
  const waHref = `https://wa.me/${BOOTCAMP_EVENT.whatsappAdmin}?text=${encodeURIComponent(
    `Halo, saya ingin menanyakan ${BOOTCAMP_EVENT.title}.`
  )}`;

  return (
    <div className="text-center">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#01072b]/5 mb-5">
        <span
          className="material-symbols-outlined text-[#01072b] text-3xl"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          event_busy
        </span>
      </div>

      <h2 className="text-2xl leading-8 font-semibold text-[#01072b] mb-3">
        Pendaftaran Telah Ditutup
      </h2>
      <p className="text-base leading-6 text-[#46464e] max-w-md mx-auto mb-3">
        Kuota peserta {BOOTCAMP_EVENT.title} yang akan diselenggarakan pada{' '}
        {BOOTCAMP_EVENT.dayName}, {BOOTCAMP_EVENT.date} telah terpenuhi.
      </p>
      <p className="text-base leading-6 text-[#46464e] max-w-md mx-auto mb-6">
        Terima kasih atas kepercayaan dan antusiasme Bapak/Ibu untuk program ini.
      </p>

      {/* Yang sudah bayar mendarat di sini juga saat mencari info acara, dan
          pertanyaan pertama mereka selalu "tiket saya mana". */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-5 py-4 max-w-md mx-auto mb-6 text-left">
        <p className="text-sm leading-5 font-semibold text-[#01072b] mb-2">
          Informasi untuk Peserta Terdaftar
        </p>
        <p className="text-sm leading-5 text-[#46464e] mb-2">
          Bagi Bapak/Ibu yang telah menyelesaikan proses pendaftaran dan konfirmasi, e-ticket
          beserta QR Code check-in akan diinformasikan dan dikirimkan oleh panitia melalui WhatsApp
          yang terdaftar.
        </p>
        <p className="text-sm leading-5 text-[#46464e]">
          Mohon memastikan nomor WhatsApp yang digunakan saat pendaftaran tetap aktif untuk menerima
          informasi selanjutnya terkait pelaksanaan bootcamp.
        </p>
      </div>

      <a
        href={waHref}
        data-wa="bootcamp_tutup"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 bg-[#01072b] text-white text-base leading-6 font-semibold px-7 py-3.5 rounded-lg hover:bg-[#01072b]/90 transition-colors"
      >
        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
          chat
        </span>
        Hubungi Panitia
      </a>
    </div>
  );
}
