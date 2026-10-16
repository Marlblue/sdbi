/**
 * Daftar lowongan SDBI, di kode (bukan CMS) supaya setiap posisi baru lewat review sebelum
 * tayang: halaman karir paling sering dipakai penipu sebagai rujukan ("posisi ini ada di situs
 * resminya"). Murni, tanpa impor Next, supaya bisa diuji tests/lowongan.test.ts.
 */
// Ekstensi .ts ditulis supaya bisa dimuat type stripping Node saat `pnpm test`.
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
  /** Tanggal mulai dibuka (YYYY-MM-DD), supaya pelamar tahu halamannya masih berlaku. */
  diposting: string;
  /** Hari terakhir lamaran (YYYY-MM-DD), berlaku sampai akhir hari itu di WIB. Wajib. */
  batasLamaran: string;
  /**
   * Posisi yang sudah terisi. Ditandai, bukan dihapus, karena tautan lamanya sudah beredar:
   * "sudah ditutup" lebih baik daripada halaman yang membuat lowongannya terkesan palsu.
   */
  ditutup?: boolean;
}

/**
 * Sengaja kosong: belum ada lowongan yang dibuka. /karir menampilkan "Belum ada lowongan" dan
 * /karir/<slug> jatuh ke 404. Jangan isi dengan contoh: lowongan fiktif di situs resmi tetap
 * dilamar orang sungguhan. Bentuk entrinya ada di riwayat git berkas ini.
 */
export const lowongan: Lowongan[] = [];

/**
 * Apakah posisi ini masih menerima lamaran hari ini. Dihitung sampai akhir hari di WIB, bukan
 * tengah malam UTC: malam hari terakhir justru jam ramainya. Jamnya disuntikkan supaya bisa
 * diuji dan satu render memakai satu titik waktu untuk semua kartu.
 */
export function masihDibuka(item: Lowongan, sekarang: Date = new Date()): boolean {
  if (item.ditutup) return false;
  return tanggalWib(sekarang.getTime()) <= item.batasLamaran;
}

/** Lowongan yang masih menerima lamaran; batas lamaran yang lewat menutup posisinya sendiri. */
export function lowonganTerbuka(sekarang: Date = new Date()): Lowongan[] {
  return lowongan.filter((item) => masihDibuka(item, sekarang));
}

/**
 * Untuk halaman detail, termasuk posisi yang sudah ditutup: tautan yang sudah beredar harus
 * mendarat di halaman yang menjelaskan posisinya, bukan 404.
 */
export function lowonganBySlug(slug: string): Lowongan | undefined {
  return lowongan.find((item) => item.slug === slug);
}
