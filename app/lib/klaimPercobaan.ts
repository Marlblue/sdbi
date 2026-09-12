/**
 * Penghitung tebakan gagal per NOMOR SERTIFIKAT pada penukaran hadiah bootcamp.
 *
 * Batas laju di route klaim berkunci IP, dan itu tidak menjaga apa yang perlu
 * dijaga di sini. Nomor sertifikat memang bukan rahasia: ia tercetak di lembar
 * sertifikat dan ikut ter-encode di QR-nya, dan lembar itu dibuat untuk
 * dipamerkan. Yang benar-benar berdiri sebagai bukti kepemilikan tinggal empat
 * digit terakhir nomor WhatsApp, yaitu 10.000 kemungkinan. Dengan batas per-IP
 * saja, seluruh ruang itu habis ditebak cukup dengan berganti alamat, dan
 * ongkosnya murah di layanan proxy mana pun.
 *
 * Yang dikunci di sini adalah KODE-nya, jadi berapa pun alamat yang dipakai,
 * tebakan terhadap satu sertifikat berhenti di angka yang sama.
 *
 * Kerugiannya bukan cuma kelas berbayar yang diambil gratis. Penukaran pertama
 * mengikat kode ke satu email (lihat prosesKlaim), jadi tebakan yang berhasil
 * membuat pemilik sahnya justru ditolak, dan pemulihannya manual lewat panitia.
 *
 * Murni dan tanpa impor apa pun supaya bisa diuji langsung, pola yang sama
 * seperti antrean.ts dan bootcampKlaim.ts.
 */

/**
 * Banyak tebakan salah sebelum sebuah nomor sertifikat berhenti dilayani.
 *
 * Lima, bukan satu atau dua: peserta mengetik empat digit ini dari ingatan
 * tentang nomornya sendiri, dan yang punya dua nomor WhatsApp bukan hal langka.
 * Terhadap ruang 10.000, lima per jam berarti penebak butuh ribuan jam untuk
 * satu kode, jadi kelonggaran itu tidak dibayar dengan apa pun yang berarti.
 */
export const BATAS_GAGAL = 5;

/** Umur satu hitungan. Setelah ini, kodenya dilayani lagi dari nol. */
export const JENDELA_MS = 60 * 60 * 1000;

interface Hitungan {
  gagal: number;
  /** Epoch ms saat hitungan ini kedaluwarsa. */
  sampai: number;
}

/**
 * Kuncinya nomor sertifikat, dan isinya tidak bisa tumbuh tak terbatas: yang
 * dicatat hanya kegagalan `wa-tidak-cocok`, dan status itu cuma bisa muncul
 * untuk kode yang BENAR-BENAR ada di sheet. Kode karangan berhenti lebih dulu
 * di `tidak-ditemukan` tanpa pernah menyentuh peta ini, jadi ukurannya terkurung
 * pada jumlah peserta yang sertifikatnya sudah terbit.
 *
 * Per-proses, sama seperti rateLimit.ts: Passenger menjalankan satu proses Node
 * dan seluruh permintaan mendarat di sana.
 */
const hitungan = new Map<string, Hitungan>();

/** Membuang yang sudah lewat umur. Dipanggil dari jalur tulis, yang jarang. */
function sapuKedaluwarsa(now: number): void {
  for (const [kode, isi] of hitungan) {
    if (now >= isi.sampai) hitungan.delete(kode);
  }
}

/**
 * Apakah kode ini sedang berhenti dilayani. Sengaja TIDAK ikut menambah
 * hitungan: ia dipanggil di depan setiap permintaan, termasuk milik peserta
 * yang mengetik dengan benar.
 */
export function terkunci(kode: string, now: number = Date.now()): boolean {
  const isi = hitungan.get(kode);
  if (!isi) return false;
  if (now >= isi.sampai) {
    hitungan.delete(kode);
    return false;
  }
  return isi.gagal >= BATAS_GAGAL;
}

/**
 * Mencatat satu tebakan salah.
 *
 * Dipanggil HANYA untuk `wa-tidak-cocok`, bukan untuk setiap penukaran yang
 * gagal. Ada tiga kelas hadiah, jadi satu peserta yang sah memang memanggil
 * route ini tiga kali dengan kode yang sama, dan email yang salah ketik atau
 * kelas yang sudah pernah ditukarkan bukan tebakan terhadap siapa pun.
 */
export function catatGagal(kode: string, now: number = Date.now()): void {
  sapuKedaluwarsa(now);

  const isi = hitungan.get(kode);
  // Jendelanya dihitung dari kegagalan PERTAMA, bukan diperpanjang tiap kali:
  // kalau tiap tebakan menggeser tenggatnya, penebak yang tekun tidak pernah
  // sampai ke titik hitungannya dilepas, tapi peserta yang salah ketik sekali
  // lalu pergi ikut memegang catatan itu jauh lebih lama dari yang dimaksud.
  if (isi && now < isi.sampai) {
    isi.gagal += 1;
    return;
  }
  hitungan.set(kode, { gagal: 1, sampai: now + JENDELA_MS });
}

/**
 * Melupakan hitungan sebuah kode, dipakai setelah penukaran yang berhasil.
 *
 * Empat digit yang benar membuktikan yang mengetik memang pemiliknya, jadi
 * salah ketik sebelumnya tidak boleh ikut terbawa dan memakan jatah penukaran
 * kelas hadiah berikutnya.
 */
export function lupakan(kode: string): void {
  hitungan.delete(kode);
}
