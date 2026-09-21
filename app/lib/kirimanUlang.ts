/**
 * Pencatat kiriman ulang untuk formulir publik.
 *
 * Kiriman identik yang datang berdekatan hampir selalu satu orang yang sama:
 * klik dobel, refresh, atau balik ke form karena halaman berikutnya terasa
 * lambat. Tanpa catatan ini tiap kiriman ulang jadi satu baris spreadsheet dan
 * satu notifikasi WhatsApp lagi.
 *
 * Diangkat dari app/api/bootcamp-registration/route.ts supaya formulir kedua
 * (konsultasi) tidak perlu menyalin ulang seluruh aturan sapuannya, dan supaya
 * aturan itu akhirnya bisa diuji langsung tanpa menjalankan route handler.
 *
 * **Dibuat sebagai instance, bukan satu peta bersama**, dan itu bukan soal
 * kerapian: kuncinya berbentuk "nomor|nama" di setiap formulir, jadi satu peta
 * bersama membuat orang yang mendaftar bootcamp lalu meminta konsultasi dalam
 * jendela yang sama dianggap mengirim ulang, dan kiriman keduanya tidak pernah
 * ditulis ke mana pun.
 *
 * Catatannya per-instance Node, sama seperti rateLimit.ts: cukup untuk satu
 * proses di cPanel, dan bukan pengganti penyimpanan bersama kalau suatu saat
 * app ini berjalan di banyak proses.
 */

export interface PencatatKiriman {
  /** true kalau kunci yang sama sudah tercatat di dalam jendela. Selalu mencatat ulang. */
  duplikat(kunci: string): boolean;
  /**
   * Menghapus satu kunci dari catatan.
   *
   * Dipakai saat kirimannya ternyata gagal tersimpan di mana pun: tanpa ini,
   * kiriman ulang yang justru kita minta dari pengisinya dianggap duplikat dan
   * dibalas sukses tanpa pernah ditulis.
   */
  lupakan(kunci: string): void;
}

export interface OpsiPencatat {
  windowMs: number;
  /**
   * Batas isi peta. Kunci datang dari kiriman publik, dan batas laju per IP
   * habis dilewati dengan berganti alamat: tanpa batas ini, kiriman beragam
   * yang datang terus-menerus menumbuhkan peta tanpa ujung sepanjang jendela.
   */
  maxTracked?: number;
}

const DEFAULT_MAX_TRACKED = 2000;

export function buatPencatatKiriman({
  windowMs,
  maxTracked = DEFAULT_MAX_TRACKED,
}: OpsiPencatat): PencatatKiriman {
  const catatan = new Map<string, number>();

  return {
    duplikat(kunci: string): boolean {
      const now = Date.now();

      // Peta diurutkan menurut waktu kiriman terakhir (setiap kunci dihapus
      // lalu disisipkan ulang di bawah), jadi yang kedaluwarsa selalu
      // berkumpul di depan. Sapuan berhenti di entri pertama yang masih
      // berlaku, bukan membaca seluruh isi peta di setiap permintaan.
      for (const [k, at] of catatan) {
        if (now - at <= windowMs && catatan.size < maxTracked) break;
        catatan.delete(k);
      }

      const last = catatan.get(kunci);
      catatan.delete(kunci);
      catatan.set(kunci, now);
      return last !== undefined && now - last <= windowMs;
    },

    lupakan(kunci: string): void {
      catatan.delete(kunci);
    },
  };
}
