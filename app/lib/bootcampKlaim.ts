/**
 * Pemeriksaan kepemilikan saat peserta menukarkan hadiah bootcamp.
 *
 * Ada karena nomor sertifikat TIDAK pernah dimaksudkan jadi rahasia: ia
 * tercetak di lembar sertifikat, ikut ter-encode di QR verifikasinya, dan
 * lembar itu memang dibuat untuk dicetak, disimpan, dan dipamerkan. Selama ia
 * juga jadi satu-satunya syarat penukaran, siapa pun yang memindai QR dari foto
 * sertifikat di media sosial bisa menukarkan kelas berbayar atas nama email
 * sendiri, dan karena pengikatan email berlaku bagi yang pertama datang,
 * pemilik sahnya justru yang ditolak.
 *
 * Yang ditambahkan di sini adalah satu hal yang dipegang peserta tapi TIDAK ada
 * di lembar sertifikat: empat digit terakhir nomor WhatsApp yang dia daftarkan.
 * Bukan rahasia kelas satu, dan memang bukan itu tujuannya. Tujuannya
 * memindahkan syaratnya dari "pernah melihat sertifikatnya" jadi "memang orang
 * yang mendaftar".
 *
 * Murni dan tanpa impor Next/googleapis supaya bisa diuji langsung, pola yang
 * sama seperti midtransWebhook.ts dan formInput.ts.
 */

/** Banyak digit yang ditanyakan. Sama dengan yang tertulis di formulir klaim. */
export const PANJANG_EMPAT_DIGIT = 4;

/**
 * Empat digit yang diketik peserta, atau null kalau yang datang bukan itu.
 *
 * Peserta mengetiknya dari HP, jadi spasi dan tanda hubung yang ikut tersalin
 * dibuang lebih dulu. Yang tersisa harus PERSIS empat digit: menerima lebih
 * pendek berarti menerima tebakan yang lebih murah.
 */
export function normalizeEmpatDigit(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const digits = input.replace(/\D/g, '');
  return digits.length === PANJANG_EMPAT_DIGIT ? digits : null;
}

/**
 * Apakah `empatDigit` benar-benar ekor nomor WhatsApp di baris sheet peserta.
 *
 * Sel nomornya ditulis manusia dengan segala bentuk ("0812-3456-7890",
 * "+62 812 3456 7890", kadang berawalan kutip dari webhook), tapi ekornya sama
 * pada semua bentuk itu: awalan 0 atau 62 tidak pernah menyentuh empat digit
 * terakhir. Jadi yang dibandingkan cukup digitnya saja, tanpa perlu menormalkan
 * nomornya lebih dulu, dan peserta yang nomornya tercatat agak nyeleneh tetap
 * bisa menukarkan haknya.
 */
export function cocokEmpatDigit(whatsappSheet: string, empatDigit: string): boolean {
  if (empatDigit.length !== PANJANG_EMPAT_DIGIT) return false;
  const digits = whatsappSheet.replace(/\D/g, '');
  // Sel yang isinya terlalu pendek untuk punya ekor tidak boleh cocok dengan
  // apa pun, termasuk dengan dirinya sendiri yang dipendekkan.
  if (digits.length < PANJANG_EMPAT_DIGIT) return false;
  return digits.slice(-PANJANG_EMPAT_DIGIT) === empatDigit;
}
