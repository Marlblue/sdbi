/**
 * Teks halaman karir yang dipakai lebih dari satu berkas.
 *
 * Dipisah dari page.tsx karena halaman detail lowongan mengulang alamat email
 * dan peringatan penipuannya. Alamat yang berbeda di salah satu halaman justru
 * jadi celah yang dicari penipu, jadi keduanya harus membaca satu sumber.
 */

/**
 * Halaman kebijakan lain juga mencetak alamat ini apa adanya, jadi ini belum
 * satu-satunya salinan di repo. Yang penting untuk sekarang: seluruh alur karir
 * menyebut alamat yang sama.
 */
export const EMAIL_RESMI = "sdbiofficial2023@gmail.com";

export const jalurKarir = [
  {
    nama: "Karyawan Tetap",
    ringkas: "Posisi penuh waktu di tim pemasaran, konten, dan operasional.",
  },
  {
    nama: "Magang Bersertifikat",
    ringkas: "Program 3 sampai 6 bulan untuk mahasiswa tingkat akhir dan fresh graduate.",
  },
  {
    nama: "Mentor & Praktisi Mitra",
    ringkas: "Kerja sama per program untuk praktisi yang ingin mengajar di kelas dan bootcamp.",
  },
];

export const yangDidapat = [
  "Akses penuh ke seluruh e-course SDBI.",
  "Pendampingan langsung oleh Coach Yoso Lukito.",
  "Proyek nyata bersama klien perusahaan dan BUMN.",
  "Jenjang yang jelas, dari magang sampai penanggung jawab program.",
];

/**
 * Sengaja pendek dan berbentuk perintah, bukan paragraf.
 *
 * Bagian ini dibaca orang yang sedang panik karena baru menerima panggilan
 * palsu, dan daftar yang bisa dipindai dalam sepuluh detik lebih berguna
 * baginya daripada penjelasan lengkap yang benar tapi tidak terbaca.
 */
export const ciriPenipuan = [
  "Diminta uang, apa pun alasannya: administrasi, pelatihan, atau tiket dan hotel lewat agen tertentu.",
  "Email pengirimnya bukan alamat resmi kami, biasanya alamat gratisan yang dibuat mirip.",
  "Wawancara lewat aplikasi chat asing, atau tawaran penghasilan harian yang tidak masuk akal.",
  "Diminta data pribadi seperti PIN, kode OTP, atau foto kartu keluarga.",
];
