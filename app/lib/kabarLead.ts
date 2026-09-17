/**
 * Kabar lead dan pendaftaran ke admin, dengan jalur cadangan untuk saat
 * notifikasi WhatsApp menjadi satu-satunya salinan datanya.
 *
 * Kenapa perlu berkas sendiri. Route lead dulu mengirim WhatsApp secara
 * fire-and-forget di SEMUA keadaan, termasuk saat sheet-nya gagal ditulis. Di
 * keadaan itu pesan WhatsApp adalah satu-satunya salinan, jadi kalau Fonnte
 * juga gagal (saldo habis, token kosong) atau pesan terpotong batas global,
 * pengisi formulir tetap melihat "berhasil" dan isiannya lenyap tanpa jejak:
 * tidak di sheet, tidak di WhatsApp, tidak di log.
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

export type HasilKabarLead = 'wa' | 'wa-terbatas' | 'email' | 'hanya-log';

/**
 * Tidak pernah melempar.
 *
 * - Sheet tertulis: WhatsApp cuma kabar, jadi boleh terpotong batas global dan
 *   kegagalannya cukup dicatat.
 * - Sheet gagal: batas global dilewati (pesan ini bukan banjir yang ditahan
 *   batas itu, melainkan data yang belum punya rumah), lalu email kalau
 *   WhatsApp gagal, lalu log berisi pesan lengkap kalau email juga gagal.
 *   Log server bukan tempat yang layak untuk data pribadi, tapi di titik itu
 *   pilihannya tinggal log atau hilang sama sekali.
 */
export async function kabariLead(
  pesan: string,
  sheetError: string | null,
  deps: DepsKabarLead
): Promise<HasilKabarLead> {
  if (!sheetError) {
    await deps
      .kirimWaTerbatas(pesan)
      .catch((err) => deps.log('Notifikasi lead via WhatsApp gagal (data aman di sheet):', err));
    return 'wa-terbatas';
  }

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
    deps.log(`LEAD TANPA SALINAN. Sheet, WhatsApp, dan email gagal. Isi lengkapnya:\n${pesan}\n`, errEmail);
    return 'hanya-log';
  }
}
