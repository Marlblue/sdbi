/**
 * Aturan formulir konsultasi bisnis (/konsultasi).
 *
 * Dikumpulkan di sini tanpa impor Next supaya bisa diuji langsung, sama seperti
 * midtransWebhook.ts dan kabarLead.ts. Yang tinggal di route handler cuma efek
 * sampingnya: tulis sheet, kirim notifikasi, pasang cookie.
 */

import { oneLine, readField, isEmail, nomorTeleponWajar, EMAIL_MAX_LENGTH } from './formInput.ts';

/**
 * Cookie yang membuka /konsultasi/terima-kasih.
 *
 * Halaman itu tidak memuat data pribadi, jadi penjaganya bukan soal kerahasiaan:
 * yang dicegah adalah halaman ucapan terima kasih nyasar ke Google sebagai
 * halaman berdiri sendiri, dan pengunjung yang menebak URL-nya mengira dirinya
 * sudah terdaftar padahal tidak pernah mengirim apa pun.
 */
export const KONSULTASI_COOKIE = 'konsultasi_terkirim';

/** Umur cookie di atas. Cukup untuk membaca halamannya, tidak untuk dibagikan. */
export const KONSULTASI_COOKIE_MAX_AGE = 60 * 30;

export const JENIS_KONSULTASI = ['Personal', 'Corporate'] as const;

export type JenisKonsultasi = (typeof JENIS_KONSULTASI)[number];

/**
 * Pilihan "Kapan ingin mulai?".
 *
 * Daftar tertutup, bukan isian bebas: jawabannya dipakai tim untuk mengurutkan
 * antrean tindak lanjut, dan itu cuma bisa kalau nilainya seragam. En dash pada
 * rentang bulan mengikuti konvensi tipografi yang sudah dipakai di katalog
 * kelas, bukan tanda pisah.
 */
export const WAKTU_MULAI = [
  'Secepatnya',
  '1–3 bulan lagi',
  '3–6 bulan lagi',
  'Masih menjajaki',
] as const;

export type WaktuMulai = (typeof WAKTU_MULAI)[number];

/**
 * Topik yang bisa dipilih di "Apa yang ingin didiskusikan?".
 *
 * Sengaja sama persis dengan daftar layanan di CTAForm supaya lead dari dua
 * formulir bisa dihitung dalam satu kelompok yang sama. "Lainnya" ada di ujung
 * karena kebutuhan yang tidak masuk daftar tetap harus bisa masuk, dan
 * penjelasannya sudah tertampung di isian tantangan.
 */
export const TOPIK_KONSULTASI = [
  'Digital Marketing Management',
  'SEO & AI Search Optimization',
  'Digital Ads Management',
  'Corporate Training & Workshop',
  'Business & Digital Consulting',
  'Website Development',
  'Speaker & Corporate Event',
  'Program Masa Persiapan Pensiun (MPP)',
  'Lainnya',
] as const;

export type TopikKonsultasi = (typeof TOPIK_KONSULTASI)[number];

/**
 * Nilai dari daftar tertutup, dicocokkan tanpa peduli besar kecil huruf.
 *
 * Nilainya datang dari kontrol di browser dan sewaktu-waktu bisa dikirim ulang
 * oleh integrasi lain, tapi yang keluar dari sini selalu bentuk baku yang ikut
 * ditulis ke sheet. Tanpa pembakuan itu satu kolom berisi "personal",
 * "Personal", dan "PERSONAL" sekaligus, dan filter tim melewatkan sebagian.
 */
function dariDaftar<T extends readonly string[]>(daftar: T, value: unknown): T[number] | null {
  if (typeof value !== 'string') return null;
  const v = value.trim().toLowerCase();
  return daftar.find((item) => item.toLowerCase() === v) ?? null;
}

export function normalkanJenis(value: unknown): JenisKonsultasi | null {
  return dariDaftar(JENIS_KONSULTASI, value);
}

export function normalkanWaktuMulai(value: unknown): WaktuMulai | null {
  return dariDaftar(WAKTU_MULAI, value);
}

export function normalkanTopik(value: unknown): TopikKonsultasi | null {
  return dariDaftar(TOPIK_KONSULTASI, value);
}

export interface KonsultasiData {
  jenis: JenisKonsultasi;
  nama: string;
  whatsapp: string;
  /** Wajib untuk Corporate, opsional untuk Personal. Lihat periksaKonsultasi. */
  email: string;
  /** Wajib untuk Corporate, opsional untuk Personal. */
  organisasi: string;
  /** Hanya ditanyakan ke Corporate, dan di sana wajib. Selalu kosong untuk Personal. */
  jabatan: string;
  topik: TopikKonsultasi;
  tantangan: string;
  mulai: WaktuMulai;
}

export type HasilPeriksa =
  | { ok: true; data: KonsultasiData }
  | { ok: false; error: string };

/**
 * Panjang cerita tantangan. Jauh di atas isian biasa karena kolom ini memang
 * tempat orang menjelaskan masalahnya, tapi tetap berbatas: tanpa itu satu
 * kiriman berisi ratusan ribu karakter mendarat utuh di sel spreadsheet.
 */
export const TANTANGAN_MAX_LENGTH = 2000;

/**
 * Memeriksa satu kiriman formulir konsultasi.
 *
 * Formulir di browser sudah memeriksa hal yang sama, dan itu memang bukan
 * alasan untuk melewatkannya di sini: route-nya bisa dipanggil langsung, dan
 * lead yang nomornya "123" mendarat di sheet sebagai baris yang tidak bisa
 * dihubungi siapa pun.
 *
 * **Aturannya bercabang menurut jenis**, karena dua pengisinya memang tidak
 * sama. Yang datang sebagai Personal sering belum punya badan usaha, dan
 * menuntut nama perusahaan beserta jabatan dari orang seperti itu cuma memaksa
 * dia mengarang isian. Yang datang sebagai Corporate sebaliknya: tanpa nama
 * institusi dan jabatan penanda siapa yang bicara, tim tidak tahu sedang
 * berhadapan dengan pengambil keputusan atau bukan, dan korespondensinya
 * hampir selalu berlanjut lewat email, jadi email di sana bukan pelengkap.
 */
export function periksaKonsultasi(body: Record<string, unknown>): HasilPeriksa {
  const jenis = normalkanJenis(body.jenis);
  if (!jenis) {
    return { ok: false, error: 'Pilih dulu Anda mewakili siapa.' };
  }
  const corporate = jenis === 'Corporate';

  const nama = readField(body.nama);
  if (!nama) {
    return { ok: false, error: 'Nama lengkap tidak boleh kosong.' };
  }

  const whatsapp = readField(body.whatsapp, 25);
  if (!nomorTeleponWajar(whatsapp)) {
    return { ok: false, error: 'Nomor WhatsApp tidak valid.' };
  }

  const email = readField(body.email, EMAIL_MAX_LENGTH);
  if (corporate && !email) {
    return { ok: false, error: 'Email wajib diisi untuk konsultasi Corporate.' };
  }
  // Kalau diisi harus berbentuk alamat, termasuk di Personal yang boleh kosong:
  // email salah ketik lebih buruk daripada email kosong, karena tim mengira
  // sudah punya jalur kedua yang sebenarnya tidak pernah sampai.
  if (email && !isEmail(email)) {
    return { ok: false, error: 'Format email tidak valid.' };
  }

  const organisasi = readField(body.organisasi);
  if (corporate && !organisasi) {
    return { ok: false, error: 'Nama perusahaan atau institusi wajib diisi.' };
  }

  // Isian ini tidak pernah ditampilkan ke Personal, jadi nilainya dibuang, bukan
  // sekadar tidak diwajibkan: orang yang mengisinya sebagai Corporate lalu
  // berpindah ke Personal tidak boleh mengirimkan isian yang sudah hilang dari
  // layarnya.
  const jabatan = corporate ? readField(body.jabatan, 80) : '';
  if (corporate && !jabatan) {
    return { ok: false, error: 'Jabatan atau peran wajib diisi untuk konsultasi Corporate.' };
  }

  const topik = normalkanTopik(body.topik);
  if (!topik) {
    return { ok: false, error: 'Pilih dulu hal yang ingin didiskusikan.' };
  }

  const tantangan = readField(body.tantangan, TANTANGAN_MAX_LENGTH);
  if (!tantangan) {
    return { ok: false, error: 'Ceritakan dulu tantangan utama yang sedang dihadapi.' };
  }

  const mulai = normalkanWaktuMulai(body.mulai);
  if (!mulai) {
    return { ok: false, error: 'Pilih dulu kapan ingin mulai.' };
  }

  return {
    ok: true,
    data: { jenis, nama, whatsapp, email, organisasi, jabatan, topik, tantangan, mulai },
  };
}

/**
 * Kunci penanda kiriman ulang: klik dobel, refresh, atau kembali ke form karena
 * halaman terima kasih terasa lambat. Nomor dipakai per digit supaya
 * "+62812..." dan "0812..." tidak dihitung dua orang berbeda.
 */
export function kunciDuplikat(data: KonsultasiData): string {
  return `${data.whatsapp.replace(/\D/g, '')}|${data.nama.toLowerCase()}`;
}

/**
 * Notifikasi WhatsApp untuk tim.
 *
 * Tiap isian diruntuhkan jadi satu baris lebih dulu. Pesan ini berbentuk blok
 * berbaris tetap yang dibaca tim sebagai kabar resmi dari sistem, jadi satu
 * enter di dalam kolom nama sudah cukup untuk memalsukan blok lead kedua,
 * lengkap dengan nomor WhatsApp pengirimnya sendiri.
 *
 * Tantangan sengaja ditaruh paling bawah: isinya paling panjang dan paling
 * tidak seragam, jadi menaruhnya di tengah membuat baris di bawahnya mudah
 * terlewat saat dibaca cepat di layar ponsel.
 */
export function buildPesanKonsultasi(data: KonsultasiData, sheetWarningText: string): string {
  const f = (nilai: string, kosong = '-') => oneLine(nilai) || kosong;
  return (
    `*Konsultasi Baru dari Website SDBI*\n\n` +
    `Mewakili: ${data.jenis}\n` +
    `Nama: ${f(data.nama, '')}\n` +
    `WhatsApp: ${f(data.whatsapp, '')}\n` +
    `Email: ${f(data.email)}\n` +
    `Bisnis/Institusi: ${f(data.organisasi)}\n` +
    `Jabatan: ${f(data.jabatan)}\n` +
    `Topik: ${data.topik}\n` +
    `Kapan Mulai: ${data.mulai}\n` +
    `Tantangan: ${f(data.tantangan)}` +
    sheetWarningText
  );
}
