import { BOOTCAMP_EVENT } from './bootcampEvent.ts';
import { ticketUrl } from './bootcampTicket.ts';

/**
 * Isi pesan WhatsApp e-tiket peserta.
 *
 * Dipisah dari route-nya supaya bisa diuji tanpa menyentuh Fonnte maupun
 * spreadsheet: pesan ini berangkat ke puluhan peserta sekaligus dalam sekali
 * tekan tombol, dan tidak ada tombol untuk menariknya kembali.
 *
 * Seluruh detail acara diambil dari BOOTCAMP_EVENT, tidak diketik ulang di
 * sini. Jamnya pernah berbeda antara pesan WA dan halaman tiket, dan peserta
 * yang membaca keduanya tidak punya cara tahu mana yang benar.
 */

/**
 * `preview` menandai pesan uji coba.
 *
 * Kirim Tes sengaja memakai tiket peserta ASLI, bukan nama karangan: kode
 * karangan tidak ada di sheet, jadi tautannya mati dan tesnya tidak membuktikan
 * apa pun. Konsekuensinya pesan itu menyebut nama orang lain — dan tanpa
 * penanda ini, penerimanya wajar mengira tiket itu salah kirim, atau justru
 * meneruskannya ke orang yang namanya tercantum.
 */
export function buildTicketMessage(nama: string, code: string, preview = false): string {
  return (
    (preview
      ? `⚠️ *INI PESAN UJI COBA* — bukan tiket Anda.\n` +
        `Isinya sengaja memakai data peserta asli agar tampilannya bisa dicek apa adanya. ` +
        `Mohon jangan diteruskan ke siapa pun.\n\n──────────\n\n`
      : '') +
    `Assalamu'alaikum warahmatullahi wabarakatuh, Bapak/Ibu *${nama}*.\n\n` +
    `Alhamdulillah, *jazakumullahu khairan*. Pembayaran Bapak/Ibu untuk ` +
    `*${BOOTCAMP_EVENT.title}* telah terkonfirmasi dan Bapak/Ibu ` +
    `*resmi terdaftar sebagai peserta*.\n\n` +
    `*E-TIKET PESERTA*\n\n` +
    `*Kode Tiket:* ${code}\n` +
    `*E-Tiket & QR Code:*\n` +
    `${ticketUrl(code)}\n\n` +
    `InsyaAllah kegiatan akan dilaksanakan pada:\n\n` +
    `*Hari/Tanggal*: ${BOOTCAMP_EVENT.dayName}, ${BOOTCAMP_EVENT.date}\n` +
    `*Waktu*: ${BOOTCAMP_EVENT.time}\n` +
    `*Lokasi*: ${BOOTCAMP_EVENT.location}\n` +
    `*Alamat*: ${BOOTCAMP_EVENT.address}\n\n` +
    `*Google Maps:*\n` +
    `${BOOTCAMP_EVENT.mapsUrl}\n\n` +
    `Pada saat registrasi, mohon Bapak/Ibu *menunjukkan QR Code pada e-tiket kepada panitia*. ` +
    `Satu QR Code berlaku untuk *satu kali check-in*, sehingga mohon e-tiket tidak dibagikan ` +
    `kepada pihak lain.\n\n` +
    `Mohon berkenan untuk *menyimpan nomor WhatsApp ini*, karena informasi dan reminder terkait ` +
    `pelaksanaan bootcamp akan kami sampaikan melalui nomor ini.\n\n` +
    `InsyaAllah sampai bertemu di Bandung. Semoga kegiatan ini menjadi kesempatan untuk mendapatkan ` +
    `*ilmu yang bermanfaat, memperluas wawasan, dan membawa keberkahan dalam usaha.*\n\n` +
    `Jazakumullahu khairan atas kepercayaan dan partisipasi Bapak/Ibu.`
  );
}
