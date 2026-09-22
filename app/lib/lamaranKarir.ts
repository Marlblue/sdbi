/**
 * Aturan formulir lamaran kerja (/karir/<slug>).
 *
 * Dikumpulkan di sini tanpa impor Next supaya bisa diuji langsung, sama seperti
 * konsultasi.ts. Yang tinggal di route handler cuma efek sampingnya: mencocokkan
 * slug ke lowongan yang benar-benar ada, dan menulis barisnya ke sheet.
 */

import {
  EMAIL_MAX_LENGTH,
  isEmail,
  nomorTeleponWajar,
  oneLine,
  readField,
} from './formInput.ts';

/**
 * Panjang catatan pelamar. Jauh di atas isian biasa karena kolom ini memang
 * tempat orang menjelaskan dirinya, tapi tetap berbatas: tanpa itu satu
 * kiriman berisi ratusan ribu karakter mendarat utuh di sel spreadsheet.
 */
export const CATATAN_MAX_LENGTH = 1500;

/** Tautan bisa panjang (folder Drive, profil LinkedIn dengan parameter). */
export const TAUTAN_MAX_LENGTH = 500;

export interface LamaranData {
  nama: string;
  email: string;
  whatsapp: string;
  domisili: string;
  tautanCv: string;
  tautanPortofolio: string;
  catatan: string;
}

export type HasilPeriksaLamaran =
  | { ok: true; data: LamaranData }
  | { ok: false; error: string };

/**
 * Apakah nilainya tautan http(s) yang bisa dibuka tim.
 *
 * Yang ditahan bukan tautan jahat (tim tetap yang mengklik dan menilai), tapi
 * isian yang jelas tidak bisa dibuka sama sekali: "CV saya ada di email",
 * "menyusul", atau nama berkas di laptop pelamar. Lamaran seperti itu mendarat
 * di sheet tanpa satu pun jalan menuju berkasnya, dan tim baru sadar setelah
 * menghubungi orangnya.
 */
export function tautanWajar(nilai: string): boolean {
  let url: URL;
  try {
    url = new URL(nilai);
  } catch {
    return false;
  }
  return url.protocol === 'http:' || url.protocol === 'https:';
}

/**
 * Memeriksa satu kiriman formulir lamaran.
 *
 * Posisi yang dilamar sengaja TIDAK diperiksa di sini: yang tahu daftar slug
 * yang benar-benar dibuka adalah lowongan.ts, dan route handler yang
 * mencocokkannya sebelum memanggil fungsi ini. Memisahkannya menjaga berkas ini
 * tetap cuma soal isian pelamar.
 */
export function periksaLamaran(body: Record<string, unknown>): HasilPeriksaLamaran {
  const nama = oneLine(readField(body.nama));
  const email = readField(body.email, EMAIL_MAX_LENGTH);
  const whatsapp = oneLine(readField(body.whatsapp, 32));
  const domisili = oneLine(readField(body.domisili));
  const tautanCv = readField(body.tautanCv, TAUTAN_MAX_LENGTH);
  const tautanPortofolio = readField(body.tautanPortofolio, TAUTAN_MAX_LENGTH);
  const catatan = readField(body.catatan, CATATAN_MAX_LENGTH);

  if (!nama) return { ok: false, error: 'Nama lengkap wajib diisi.' };
  if (!email) return { ok: false, error: 'Email wajib diisi.' };
  if (!isEmail(email)) return { ok: false, error: 'Format email tidak valid.' };
  if (!whatsapp) return { ok: false, error: 'Nomor WhatsApp wajib diisi.' };
  if (!nomorTeleponWajar(whatsapp)) return { ok: false, error: 'Nomor WhatsApp tidak valid.' };
  if (!domisili) return { ok: false, error: 'Domisili wajib diisi.' };
  if (!tautanCv) return { ok: false, error: 'Tautan CV wajib diisi.' };
  if (!tautanWajar(tautanCv)) {
    return { ok: false, error: 'Tautan CV harus berupa alamat http atau https yang bisa dibuka.' };
  }
  // Opsional, tapi kalau diisi harus tetap bisa dibuka: tautan portofolio yang
  // salah bentuk sama tidak bergunanya dengan yang kosong, bedanya yang ini
  // membuat tim mengira ada yang bisa dilihat.
  if (tautanPortofolio && !tautanWajar(tautanPortofolio)) {
    return {
      ok: false,
      error: 'Tautan portofolio harus berupa alamat http atau https yang bisa dibuka.',
    };
  }

  return {
    ok: true,
    data: { nama, email, whatsapp, domisili, tautanCv, tautanPortofolio, catatan },
  };
}

/**
 * Kunci penanda kiriman ulang: satu orang yang sama melamar posisi yang sama.
 *
 * Emailnya, bukan namanya, karena itu yang dipakai tim untuk membalas. Slug
 * ikut supaya orang yang melamar dua posisi berbeda dalam satu sore tidak
 * dianggap mengirim ulang dan lamaran keduanya hilang.
 */
export function kunciDuplikat(slug: string, data: LamaranData): string {
  return `${slug}|${data.email.toLowerCase()}`;
}
