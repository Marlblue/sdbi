/**
 * Daftar lowongan SDBI, disimpan di kode seperti katalog kelas di courses.ts.
 *
 * Alasannya sama: yang berubah cuma beberapa kali setahun, dan setiap
 * perubahannya pantas lewat review sebelum tayang. Halaman karir adalah
 * halaman yang paling sering dipakai penipu sebagai rujukan ("lihat, posisi
 * ini memang ada di situs resminya"), jadi menambah satu posisi memang
 * sebaiknya butuh deploy, bukan sekadar satu klik di CMS.
 *
 * Murni, tanpa impor Next, supaya bisa diuji langsung oleh tests/lowongan.test.ts.
 */
// Ekstensi .ts ikut ditulis supaya berkas ini tetap bisa dimuat oleh type
// stripping bawaan Node saat `pnpm test`. Alasan yang sama seperti di courses.ts.
import { tanggalWib } from "./tanggal.ts";

export type TipeLowongan = "Penuh Waktu" | "Kontrak" | "Magang";

export interface Lowongan {
  /** Dipakai sebagai id anchor kartu, jadi tautan ke satu posisi bisa dibagikan. */
  slug: string;
  posisi: string;
  divisi: string;
  tipe: TipeLowongan;
  lokasi: string;
  ringkasan: string;
  tanggungJawab: string[];
  kualifikasi: string[];
  /**
   * Tanggal lowongan ini mulai dibuka, format YYYY-MM-DD.
   *
   * Dicantumkan karena lowongan tanpa tanggal tidak bisa dibedakan dari sisa
   * halaman yang lupa dibersihkan, dan pelamar yang ragu halamannya masih
   * berlaku biasanya memilih tidak melamar sama sekali.
   */
  diposting: string;
  /**
   * Hari terakhir lamaran diterima, format YYYY-MM-DD, dihitung sampai akhir
   * hari itu di WIB. Wajib diisi: batas yang kosong mengembalikan persoalan
   * yang sama dengan tidak punya tanggal sama sekali.
   */
  batasLamaran: string;
  /**
   * Posisi yang sudah terisi. Ditandai, bukan dihapus, karena tautan ke
   * kartunya sudah beredar di grup dan media sosial: pelamar yang membuka
   * tautan lama lebih baik membaca "sudah ditutup" daripada halaman yang
   * seolah-olah tidak pernah memuat posisi itu, yang justru terbaca seperti
   * lowongannya palsu.
   */
  ditutup?: boolean;
}

/**
 * Sengaja kosong: saat ini belum ada lowongan yang dibuka. Halaman /karir
 * sudah punya tampilan "Belum ada lowongan", dan /karir/<slug> jatuh ke 404.
 *
 * Tiga entri contoh yang dulu ada di sini dihapus karena halaman /karir
 * sekarang tautannya ada di navbar, dan lowongan fiktif di situs resmi akan
 * tetap dilamar orang sungguhan. Contoh bentuk entrinya bisa dilihat di
 * riwayat git berkas ini.
 */
export const lowongan: Lowongan[] = [];

/**
 * Apakah posisi ini masih menerima lamaran hari ini.
 *
 * Batas lamaran dihitung sampai akhir hari itu di WIB, bukan sampai tengah
 * malam UTC: pelamar yang mengirim berkas pukul sembilan malam pada hari
 * terakhir masih dalam batas, dan itu justru jam ramainya.
 *
 * Jamnya disuntikkan supaya tetap bisa diuji, dan supaya satu render halaman
 * memakai satu titik waktu yang sama untuk semua kartu.
 */
export function masihDibuka(item: Lowongan, sekarang: Date = new Date()): boolean {
  if (item.ditutup) return false;
  return tanggalWib(sekarang.getTime()) <= item.batasLamaran;
}

/**
 * Yang ditampilkan sebagai lowongan yang masih menerima lamaran.
 *
 * Batas lamaran yang lewat menutup sendiri posisinya. Tanpa ini, tanggalnya
 * cuma hiasan: kartu bertuliskan "ditutup 10 Oktober" tetap tampil di bulan
 * Desember, dan itu persis jenis halaman yang membuat pelamar ragu apakah
 * lowongannya sungguhan.
 */
export function lowonganTerbuka(sekarang: Date = new Date()): Lowongan[] {
  return lowongan.filter((item) => masihDibuka(item, sekarang));
}

/**
 * Dipakai halaman detail. Termasuk posisi yang sudah ditutup: kartunya memang
 * hilang dari daftar, tapi tautan yang sudah beredar tetap harus mendarat di
 * halaman yang menjelaskan posisinya, bukan di 404.
 */
export function lowonganBySlug(slug: string): Lowongan | undefined {
  return lowongan.find((item) => item.slug === slug);
}
