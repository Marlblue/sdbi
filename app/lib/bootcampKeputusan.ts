/**
 * Keputusan sah tidaknya penukaran hadiah dan check-in, dipisahkan dari
 * pembacaan spreadsheet yang mengelilinginya.
 *
 * Kenapa dipisah. Keduanya duduk di bootcampSheet.ts, 852 baris yang diawali
 * `import { google } from 'googleapis'`, dan impor itu satu-satunya hal yang
 * membuat seluruh berkas tidak bisa disentuh `pnpm test`. Akibatnya justru
 * terbalik dari yang pantas: aturan yang memutuskan siapa boleh menukarkan
 * kelas berbayar dan siapa boleh masuk pintu adalah satu-satunya aturan di repo
 * ini yang tidak dijaga uji apa pun, sementara pemformatan tanggal di sebelahnya
 * punya sembilan.
 *
 * Yang pindah ke sini hanya PUTUSANNYA, bukan efeknya. Pemanggil tetap yang
 * membaca sheet, menulis sel, dan mengurus antrean per kunci. Pola yang sama
 * seperti midtransWebhook.ts, yang memuat seluruh keputusan "apakah uang benar
 * diterima" tanpa menyentuh Supabase maupun Drive.
 *
 * Bentuk barisnya sengaja diminta sekecil mungkin, bukan `Registrant` utuh,
 * supaya berkas ini tidak ikut menyeret tipe dari googleapis dan supaya ujinya
 * bisa menulis objek biasa.
 */

// Ekstensi .ts, alasan yang sama seperti di sheetWebhook.ts: berkas ini dimuat
// langsung oleh type stripping bawaan Node saat `pnpm test`.
import { cocokEmpatDigit } from './bootcampKlaim.ts';

/** Ruas yang dibaca keputusan penukaran hadiah. */
export interface BarisKlaim {
  nomorSertifikat: string;
  whatsapp: string;
  emailKlaim: string;
  /** Slug e-course yang sudah ditukarkan, dipisah koma. */
  hadiahDiklaim: string;
}

export type KeputusanKlaim =
  | { status: 'tidak-ditemukan' }
  | { status: 'wa-tidak-cocok' }
  | { status: 'email-lain' }
  | {
      status: 'ok';
      /** Slug ini sudah pernah ditukarkan sebelumnya oleh orang yang sama. */
      sudahPernah: boolean;
      /** Isi baru sel "Hadiah Diklaim", siap ditulis apa adanya. */
      selHadiah: string;
    };

/**
 * Memutuskan satu penukaran hadiah, tanpa menyentuh spreadsheet.
 *
 * Urutan pemeriksaannya bukan selera. Empat digit WhatsApp diperiksa SEBELUM
 * pengikatan email, supaya orang yang tidak bisa membuktikan dirinya pemilik
 * nomor sertifikat tidak pernah sampai ke jawaban "sudah ditukarkan dengan
 * email lain", yang dengan sendirinya memberi tahu bahwa kode itu sah dan sudah
 * terpakai.
 */
export function putuskanKlaim(
  registrant: BarisKlaim | undefined,
  input: { email: string; empatDigit: string; slug: string }
): KeputusanKlaim {
  // Nomor sertifikat yang belum terbit tidak menukarkan apa pun, dan kode yang
  // tidak terdaftar dijawab sama persis: yang bertanya tidak perlu tahu bedanya.
  if (!registrant || !registrant.nomorSertifikat.trim()) return { status: 'tidak-ditemukan' };

  // Satu-satunya syarat yang TIDAK ikut tercetak di lembar sertifikat. Alasan
  // lengkapnya ada di kepala bootcampKlaim.ts.
  if (!cocokEmpatDigit(registrant.whatsapp, input.empatDigit)) {
    return { status: 'wa-tidak-cocok' };
  }

  // Satu kode terikat ke satu email pada penukaran pertama. Kode dikirim lewat
  // WhatsApp ke satu orang; kode yang sama datang dengan email lain lebih
  // mungkin diteruskan daripada peserta yang berganti alamat.
  const terikat = registrant.emailKlaim.trim().toLowerCase();
  if (terikat && terikat !== input.email.trim().toLowerCase()) {
    return { status: 'email-lain' };
  }

  const sudah = registrant.hadiahDiklaim
    .split(',')
    .map((bagian) => bagian.trim())
    .filter(Boolean);
  const sudahPernah = sudah.includes(input.slug);
  const daftarBaru = sudahPernah ? sudah : [...sudah, input.slug];

  // Daftar slug disusun utuh, bukan ditambahkan di ujung sel yang lama, supaya
  // satu penukaran yang gagal separuh jalan tidak meninggalkan koma menggantung
  // yang harus dibersihkan tangan.
  return { status: 'ok', sudahPernah, selHadiah: daftarBaru.join(', ') };
}

/** Ruas yang dibaca keputusan check-in. */
export interface BarisCheckIn {
  paid: boolean;
  waktuCheckin: string;
}

export type KeputusanCheckIn =
  | { status: 'tidak-ditemukan' }
  | { status: 'belum-lunas' }
  | { status: 'sudah-checkin'; at: string }
  | { status: 'boleh' };

/**
 * Memutuskan satu pemindaian tiket, tanpa menyentuh spreadsheet.
 *
 * `adaKolomTiket` ikut ditanyakan karena kode tiket cuma bisa ada kalau
 * kolomnya ada, jadi ketidakhadirannya berarti sheet-nya belum pernah
 * menerbitkan tiket sama sekali. Pemanggil di jalur normal tidak akan pernah
 * melihat kasus itu, tapi menuliskannya membuat keadaan mustahil itu punya
 * jawaban yang jelas alih-alih jatuh ke cabang yang kebetulan.
 */
export function putuskanCheckIn(
  registrant: BarisCheckIn | undefined,
  adaKolomTiket: boolean
): KeputusanCheckIn {
  if (!registrant || !adaKolomTiket) return { status: 'tidak-ditemukan' };
  // Diperiksa sebelum stempel: peserta yang belum lunas DAN sudah terlanjur
  // ter-check-in tetap harus terbaca sebagai masalah pembayaran, karena itu yang
  // perlu diselesaikan panitia di meja registrasi.
  if (!registrant.paid) return { status: 'belum-lunas' };
  if (registrant.waktuCheckin.trim()) {
    return { status: 'sudah-checkin', at: registrant.waktuCheckin };
  }
  return { status: 'boleh' };
}

/**
 * Setelah stempel check-in ditulis, apakah yang mendarat di sel itu milik
 * penulis LAIN.
 *
 * Ini lapis kedua di belakang antrean per kode (lihat antrean.ts). Antrean
 * menutup dua pemindaian di dalam proses yang sama; yang ini menutup penulis di
 * luar proses itu, yaitu instance kedua atau panitia yang mengetik langsung di
 * spreadsheet. Sel kosong dibaca sebagai milik sendiri: Sheets kadang membalas
 * sel yang baru ditulis sebagai kosong, dan menganggap itu kekalahan berarti
 * menolak peserta yang tiketnya baru saja sah distempel.
 */
export function stempelDirebut(landed: string, stamp: string): boolean {
  const isi = landed.trim();
  return isi !== '' && isi !== stamp;
}
