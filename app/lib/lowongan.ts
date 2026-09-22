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
 * PERHATIAN: tiga entri di bawah masih CONTOH, bukan lowongan yang benar-benar
 * dibuka. Ganti atau kosongkan sebelum halaman /karir diumumkan, karena
 * lowongan fiktif di situs resmi akan tetap dilamar orang sungguhan.
 */
export const lowongan: Lowongan[] = [
  {
    slug: "digital-marketing-specialist",
    posisi: "Digital Marketing Specialist",
    divisi: "Pemasaran",
    tipe: "Penuh Waktu",
    lokasi: "Jakarta Timur (WFO)",
    diposting: "2026-09-15",
    batasLamaran: "2026-10-31",
    ringkasan:
      "Menjalankan kampanye digital SDBI dan klien: perencanaan, eksekusi iklan, sampai pelaporan hasilnya.",
    tanggungJawab: [
      "Menyusun dan menjalankan kampanye Meta Ads dan Google Ads untuk SDBI serta klien korporat.",
      "Mengelola kalender konten dan funnel penjualan e-course maupun bootcamp.",
      "Membaca data kampanye dan menyampaikan rekomendasi perbaikan setiap bulan.",
    ],
    kualifikasi: [
      "Pengalaman minimal 1 tahun mengelola iklan berbayar, dibuktikan dengan portofolio kampanye.",
      "Terbiasa dengan Meta Ads Manager, Google Ads, dan Google Analytics.",
      "Nyaman bekerja dengan angka: CPA, ROAS, dan konversi bukan istilah asing.",
    ],
  },
  {
    slug: "content-creator-video-editor",
    posisi: "Content Creator & Video Editor",
    divisi: "Konten",
    tipe: "Penuh Waktu",
    lokasi: "Jakarta Timur (WFO)",
    diposting: "2026-09-18",
    batasLamaran: "2026-10-17",
    ringkasan:
      "Memproduksi konten harian SDBI, dari ide, pengambilan gambar, sampai editing untuk Instagram, TikTok, dan YouTube.",
    tanggungJawab: [
      "Menyiapkan ide dan naskah konten pendek bersama tim pemasaran.",
      "Mengambil gambar kegiatan kelas, bootcamp, dan sesi mentoring.",
      "Mengedit video pendek dan panjang, termasuk subtitle dan thumbnail.",
    ],
    kualifikasi: [
      "Menguasai Adobe Premiere Pro atau CapCut, plus dasar Canva atau Photoshop.",
      "Punya portofolio konten yang pernah tayang di media sosial.",
      "Peka pada tren konten bisnis dan digital marketing.",
    ],
  },
  {
    slug: "magang-admin-bootcamp",
    posisi: "Magang Admin Bootcamp",
    divisi: "Operasional",
    tipe: "Magang",
    lokasi: "Jakarta Timur (hybrid)",
    diposting: "2026-09-22",
    batasLamaran: "2026-10-10",
    ringkasan:
      "Membantu operasional bootcamp: pendataan peserta, penyiapan tiket dan sertifikat, serta pendampingan saat acara berlangsung.",
    tanggungJawab: [
      "Merapikan data pendaftar bootcamp dan memastikan status pembayarannya terisi.",
      "Membantu pengiriman tiket dan sertifikat peserta.",
      "Bertugas di meja registrasi saat hari pelaksanaan bootcamp.",
    ],
    kualifikasi: [
      "Mahasiswa tingkat akhir atau fresh graduate, semua jurusan.",
      "Teliti pada data dan terbiasa dengan Google Sheets.",
      "Bersedia bertugas pada akhir pekan saat ada bootcamp.",
    ],
  },
];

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
