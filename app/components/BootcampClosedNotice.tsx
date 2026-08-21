import { BOOTCAMP_EVENT } from '../lib/bootcampEvent';

/**
 * Menggantikan formulir pendaftaran setelah pendaftaran ditutup.
 *
 * Halamannya sengaja tidak dihapus: tautannya sudah beredar di WhatsApp dan
 * media sosial, dan orang yang membukanya perlu tahu acaranya masih berjalan
 * tapi kuotanya habis — bukan mendarat di 404 yang terbaca seperti acaranya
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
        Pendaftaran Sudah Ditutup
      </h2>
      <p className="text-base leading-6 text-[#46464e] max-w-md mx-auto mb-6">
        Kuota {BOOTCAMP_EVENT.quota} peserta untuk bootcamp{' '}
        {BOOTCAMP_EVENT.dayName}, {BOOTCAMP_EVENT.date} sudah terpenuhi, jadi kami tidak lagi
        menerima pendaftar baru.
      </p>

      {/* Yang sudah bayar mendarat di sini juga saat mencari info acara, dan
          pertanyaan pertama mereka selalu "tiket saya mana". */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-5 py-4 max-w-md mx-auto mb-6 text-left">
        <p className="text-sm leading-5 text-[#46464e]">
          <strong className="text-[#01072b]">Sudah terdaftar dan membayar?</strong> E-tiket beserta
          QR Code check-in dikirimkan ke nomor WhatsApp Anda. Jika belum menerimanya, hubungi kami di
          bawah ini.
        </p>
      </div>

      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 bg-[#01072b] text-white text-base leading-6 font-semibold px-7 py-3.5 rounded-lg hover:bg-[#01072b]/90 transition-colors"
      >
        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
          chat
        </span>
        Hubungi Panitia
      </a>

      <p className="text-sm leading-5 text-[#46464e] mt-6">
        Ingin ikut program berikutnya? Sampaikan lewat WhatsApp di atas, kami kabari saat batch baru
        dibuka.
      </p>
    </div>
  );
}
