import { formatTanggalPanjang, tanggalWib } from './tanggal.ts';

export interface MasaLebaran {
  /** Tahun Hijriah yang ditulis di ucapan. */
  hijriah: number;
  /** Tanggal WIB pertama dan terakhir tampilannya menyala, keduanya ikut dihitung. */
  mulai: string;
  selesai: string;
  /**
   * Libur kantor SDBI, bukan libur nasional. Kosongkan selama belum diputuskan: barisnya
   * tidak tampil, dan itu lebih baik daripada menjanjikan tanggal yang salah.
   */
  libur?: {
    mulai: string;
    selesai: string;
    /** Hari pertama pesan dibalas lagi. Sejak hari ini barisnya hilang sendiri. */
    bukaLagi: string;
  };
}

/**
 * Kapan tampilan Lebaran menyala. Tambahkan satu baris setiap tahun, setelah
 * SKB libur nasional tahun itu terbit (biasanya September tahun sebelumnya).
 *
 * Ditulis tangan, bukan dihitung dari kalender Hijriah (Intl bisa): hasil
 * hitungannya bisa meleset sehari dari ketetapan pemerintah, dan masa tampilnya
 * memang keputusan kita, bukan cuma hari rayanya.
 *
 * 2027: Idulfitri 10-11 Maret, cuti bersama 9, 12, dan 15 Maret. Sengaja tidak
 * dimulai sebelum tanggal 9, karena 8 Maret itu Nyepi.
 */
export const MASA_LEBARAN: MasaLebaran[] = [
  {
    hijriah: 1448,
    mulai: '2027-03-09',
    selesai: '2027-03-21',
    // Isi setelah tanggal libur kantor diputuskan, misalnya:
    // libur: { mulai: '2027-03-09', selesai: '2027-03-15', bukaLagi: '2027-03-16' },
  },
];

/**
 * Masa Lebaran yang sedang berjalan, atau null di luar itu.
 *
 * `paksa` berasal dari env TEMA_LEBARAN: "nyala" untuk melihatnya di luar
 * tanggalnya, "mati" untuk memadamkannya tanpa deploy. Nilai lain diabaikan,
 * supaya salah ketik tidak mengubah tampilan situs.
 */
export function masaLebaran(
  sekarang: Date = new Date(),
  paksa: string | undefined = process.env.TEMA_LEBARAN,
): MasaLebaran | null {
  if (paksa === 'mati') return null;

  // Tanggal ISO bisa dibandingkan sebagai teks.
  const hariIni = tanggalWib(sekarang.getTime());
  if (paksa === 'nyala') {
    return MASA_LEBARAN.find((masa) => hariIni <= masa.selesai) ?? MASA_LEBARAN[MASA_LEBARAN.length - 1];
  }
  return MASA_LEBARAN.find((masa) => masa.mulai <= hariIni && hariIni <= masa.selesai) ?? null;
}

/** Isi ucapan yang dikirim ke komponen, sudah dihitung di server. */
export interface UcapanMasa {
  hijriah: number;
  libur: string | null;
}

export function ucapanMasa(masa: MasaLebaran | null, sekarang: Date = new Date()): UcapanMasa | null {
  return masa && { hijriah: masa.hijriah, libur: kabarLibur(masa, sekarang) };
}

/** Kalimat libur kantor untuk layar ucapan, atau null kalau belum diisi atau sudah lewat. */
export function kabarLibur(masa: MasaLebaran, sekarang: Date = new Date()): string | null {
  if (!masa.libur) return null;
  const { mulai, selesai, bukaLagi } = masa.libur;
  if (tanggalWib(sekarang.getTime()) >= bukaLagi) return null;

  // Tahunnya dibuang: ucapannya cuma tampil dua minggu, jadi tidak mungkin tertukar.
  const pendek = (tanggal: string) => formatTanggalPanjang(tanggal).replace(/ \d{4}$/, '');
  const awal = mulai.slice(0, 7) === selesai.slice(0, 7) ? String(Number(mulai.slice(8))) : pendek(mulai);
  return `Tim kami libur ${awal}–${pendek(selesai)}. Pesan Anda kami balas mulai ${pendek(bukaLagi)}.`;
}
