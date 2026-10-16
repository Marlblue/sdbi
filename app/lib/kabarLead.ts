/**
 * Kabar lead ke admin, dengan jalur cadangan untuk saat kabar itu satu-satunya salinan
 * datanya: kalau sheet gagal ditulis lalu WhatsApp juga gagal, isian pengunjung tidak boleh
 * lenyap sementara ia melihat "berhasil". Murni, tanpa impor Next/Resend, supaya urutannya
 * bisa diuji langsung.
 */

export interface DepsKabarLead {
  /** WhatsApp ke admin lewat batas global kiriman formulir publik. */
  kirimWaTerbatas(pesan: string): Promise<void>;
  /** WhatsApp ke admin tanpa batas global. Melempar kalau tidak terkirim. */
  kirimWa(pesan: string): Promise<void>;
  /** Email ke admin. Melempar kalau tidak terkirim atau belum dikonfigurasi. */
  kirimEmail(pesan: string): Promise<void>;
  log(pesan: string, err?: unknown): void;
}

/**
 * `hilang` berarti tidak ada satu pun salinan yang sampai ke manusia. Pemanggil
 * harus membalas gagal supaya pengisi formulir mengirim ulang: satu baris dobel
 * di sheet jauh lebih murah daripada satu lead yang tidak pernah dilihat siapa pun.
 */
export type HasilKabarLead = 'wa-terbatas' | 'wa' | 'email' | 'hilang';

/** Tidak pernah melempar. */
export async function kabariLead(
  pesan: string,
  sheetError: string | null,
  deps: DepsKabarLead
): Promise<HasilKabarLead> {
  // Sheet tertulis: WhatsApp cuma kabar, jadi tidak ditunggu hasilnya dan boleh
  // tertahan batas global.
  if (!sheetError) {
    deps
      .kirimWaTerbatas(pesan)
      .catch((err) => deps.log('Notifikasi lead via WhatsApp gagal (data aman di sheet):', err));
    return 'wa-terbatas';
  }

  // Sheet gagal: batas global dilewati. Batas itu menahan banjir kabar untuk data
  // yang sudah punya rumah, sedangkan pesan ini justru rumah satu-satunya.
  try {
    await deps.kirimWa(pesan);
    return 'wa';
  } catch (errWa) {
    deps.log('Lead tidak masuk sheet DAN WhatsApp gagal, mencoba email cadangan:', errWa);
  }

  try {
    await deps.kirimEmail(pesan);
    return 'email';
  } catch (errEmail) {
    deps.log('Lead tidak masuk sheet, WhatsApp, maupun email. Pengirim diminta mengirim ulang.', errEmail);
    return 'hilang';
  }
}
