import { BOOTCAMP_EVENT } from './bootcampEvent.ts';
import { certificateUrl } from './bootcampCertificate.ts';

/**
 * Isi pesan WhatsApp e-sertifikat peserta.
 *
 * Dipisah dari route-nya dengan alasan yang sama seperti pesan e-tiket: pesan
 * ini berangkat ke puluhan peserta sekaligus dalam sekali tekan tombol, dan
 * tidak ada tombol untuk menariknya kembali, jadi harus bisa diuji tanpa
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
    `_Assalamu'alaikum warahmatullahi wabarakatuh._\n\n` +
    `Bapak/Ibu *${nama}*,\n\n` +
    `Alhamdulillah, rangkaian *${BOOTCAMP_EVENT.title}* yang dilaksanakan pada ` +
    `${BOOTCAMP_EVENT.dayName}, ${BOOTCAMP_EVENT.date} di *${BOOTCAMP_EVENT.location}* ` +
    `telah selesai dengan lancar.\n\n` +
    `Jazakumullahu khairan atas kehadiran dan partisipasi Bapak/Ibu.\n` +
    `Berikut kami sampaikan E-Sertifikat Peserta:\n\n` +
    `Nomor Sertifikat: ${nomor}\n` +
    `E-Sertifikat:\n` +
    `${certificateUrl(code)}\n\n` +
    `Sertifikat dapat diunduh dalam format PDF dan tautan tersebut dapat ` +
    `digunakan kembali untuk keperluan verifikasi.\n\n` +
    `*Hadiah Bootcamp* juga dapat diklaim melalui tautan E-Sertifikat di atas. ` +
    `Saat mengklaim, Bapak/Ibu akan diminta *empat digit terakhir nomor WhatsApp ini* ` +
    `beserta email Google yang akan dipakai membuka materinya.\n\n` +
    `Empat digit itu yang memastikan hadiahnya sampai ke Bapak/Ibu: nomor sertifikatnya ` +
    `tercetak di lembar sertifikat, jadi siapa pun yang melihat fotonya bisa membacanya.\n\n` +
    `Semoga ilmu dan materi yang diperoleh dapat diimplementasikan serta ` +
    `membawa manfaat dan keberkahan.\n\n` +
    `Kami menantikan kesempatan untuk kembali belajar bersama di program berikutnya.\n\n\n` +
    `_Jazakumullahu khairan._`
  );
}
