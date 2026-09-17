/**
 * Kabar lead ke admin, dengan jalur cadangan untuk saat kabar itu menjadi
 * satu-satunya salinan datanya.
 *
 * Kenapa perlu berkas sendiri. Route lead dulu mengirim WhatsApp secara
 * fire-and-forget di SEMUA keadaan, termasuk saat sheet-nya gagal ditulis. Di
 * keadaan itu pesan WhatsApp adalah satu-satunya salinan, jadi kalau Fonnte
 * juga gagal (saldo habis, token kosong) atau pesannya tertahan batas global,
 * pengisi formulir tetap melihat "berhasil" dan isiannya lenyap: tidak di
 * sheet, tidak di WhatsApp, cuma satu baris galat di log cPanel.
 *
 * Murni dan tanpa impor Next/Resend supaya urutannya bisa diuji langsung, pola
 * yang sama dengan notifikasiMidtrans.ts.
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
