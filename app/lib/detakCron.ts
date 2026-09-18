/**
 * Menilai apakah cron cPanel masih jalan, dari catatan kapan tiap sapuan
 * terakhir selesai (tabel cron_detak, lihat 0011_detak_cron.sql).
 *
 * Kenapa perlu. Kabar kegagalan di route cron hanya berbunyi kalau cron-nya
 * DIPANGGIL lalu gagal. Cron yang berhenti dipanggil sama sekali (script di home
 * directory terhapus, CRON_SECRET diganti di panel env tapi tidak di script
 * sehingga setiap panggilan dibalas 401) tidak menyentuh kode ini sedikit pun,
 * jadi satu-satunya tandanya adalah catatan yang berhenti diperbarui.
 *
 * Murni, tanpa Supabase, supaya bisa diuji langsung.
 */

export const NAMA_CRON = ['expire-pending', 'revoke-expired'] as const;
export type NamaCron = (typeof NAMA_CRON)[number];

const JAM_MS = 60 * 60 * 1000;

/**
 * Berapa lama catatan boleh diam sebelum dianggap cron-nya berhenti.
 *
 * Longgar terhadap jadwalnya sendiri (per jam dan harian), karena satu sapuan
 * yang gagal sudah dikabarkan route-nya. Yang ingin ditangkap di sini adalah
 * cron yang berhenti, bukan satu putaran yang meleset.
 */
export const BATAS_DIAM_MS: Record<NamaCron, number> = {
  'expire-pending': 3 * JAM_MS,
  'revoke-expired': 30 * JAM_MS,
};

const AKIBAT: Record<NamaCron, string> = {
  'expire-pending': 'pembayaran yang notifikasinya hilang dan pengiriman yang gagal tidak tersusul',
  'revoke-expired': 'akses Drive yang habis masa tidak dicabut',
};

/**
 * Daftar masalah dalam kalimat yang siap dikirim ke grup tim. Kosong berarti
 * semua cron sehat.
 *
 * Cron yang belum pernah tercatat juga dilaporkan: justru cron yang tidak
 * pernah berhasil sekali pun yang paling perlu ketahuan. Akibatnya, satu kabar
 * palsu mungkin muncul di hari fitur ini baru dipasang, sebelum cron harian
 * sempat jalan, dan kalimatnya menyebut kemungkinan itu.
 */
export function periksaDetak(
  terakhir: Partial<Record<NamaCron, string>>,
  now: Date
): string[] {
  const masalah: string[] = [];
  for (const nama of NAMA_CRON) {
    const nilai = terakhir[nama];
    if (!nilai) {
      masalah.push(
        `Cron ${nama} belum pernah tercatat jalan (abaikan kalau pemantauan ini baru dipasang hari ini). ` +
          `Kalau benar tidak jalan, ${AKIBAT[nama]}.`
      );
      continue;
    }

    const waktu = Date.parse(nilai);
    const diam = now.getTime() - waktu;
    if (Number.isNaN(waktu) || diam > BATAS_DIAM_MS[nama]) {
      const jam = Number.isNaN(waktu) ? '?' : Math.floor(diam / JAM_MS);
      masalah.push(
        `Cron ${nama} tidak jalan selama ${jam} jam, jadi ${AKIBAT[nama]}. ` +
          'Periksa cPanel -> Cron Jobs, script di home directory, dan CRON_SECRET di dalamnya.'
      );
    }
  }
  return masalah;
}
