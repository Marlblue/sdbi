import { BOOTCAMP_EVENT } from './bootcampEvent.ts';
import { certificateUrl } from './bootcampCertificate.ts';

/**
 * Isi pesan WhatsApp e-sertifikat peserta.
 *
 * Dipisah dari route-nya dengan alasan yang sama seperti pesan e-tiket: pesan
 * ini berangkat ke puluhan peserta sekaligus dalam sekali tekan tombol, dan
 * tidak ada tombol untuk menariknya kembali — jadi harus bisa diuji tanpa
 * menyentuh Fonnte maupun spreadsheet.
 *
 * Seluruh detail acara diambil dari BOOTCAMP_EVENT, tidak diketik ulang di sini.
 */

export function buildCertificateMessage(
  nama: string,
  nomor: string,
  code: string
): string {
  return (
    `Assalamu'alaikum warahmatullahi wabarakatuh, Bapak/Ibu *${nama}*.\n\n` +
    `Alhamdulillah, rangkaian *${BOOTCAMP_EVENT.title}* telah selesai ` +
    `dilaksanakan. *Jazakumullahu khairan* atas kehadiran dan partisipasi ` +
    `Bapak/Ibu sepanjang kegiatan.\n\n` +
    `Sebagai bentuk apresiasi, berikut kami sampaikan *e-sertifikat* Bapak/Ibu.\n\n` +
    `*E-SERTIFIKAT PESERTA*\n\n` +
    `*Nomor Sertifikat:* ${nomor}\n` +
    `*Tautan E-Sertifikat:*\n` +
    `${certificateUrl(code)}\n\n` +
    `Sertifikat dapat *diunduh dalam bentuk PDF* melalui tombol yang tersedia ` +
    `di halaman tersebut, dan tautannya tetap dapat dibuka kapan saja untuk ` +
    `keperluan verifikasi.\n\n` +
    `*Detail Kegiatan*\n` +
    `*Hari/Tanggal*: ${BOOTCAMP_EVENT.dayName}, ${BOOTCAMP_EVENT.date}\n` +
    `*Tempat*: ${BOOTCAMP_EVENT.location}\n\n` +
    `Semoga ilmu yang didapatkan selama bootcamp menjadi *ilmu yang bermanfaat ` +
    `dan membawa keberkahan* dalam usaha Bapak/Ibu.\n\n` +
    `Kami menantikan kesempatan untuk kembali belajar bersama di program ` +
    `berikutnya. Jazakumullahu khairan.`
  );
}
