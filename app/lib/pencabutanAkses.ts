/**
 * Keputusan boleh tidaknya izin Drive sebuah order kedaluwarsa dicabut.
 *
 * Izin Drive melekat pada pasangan email dan folder, bukan pada order. Cron
 * pencabutan dulu mencabut izin itu begitu satu order kedaluwarsa, tanpa
 * melihat apakah email yang sama masih memegang hak lain atas folder yang sama:
 * order kedua yang masih berlaku (beli ulang, atau beli dua kali), atau hadiah
 * bootcamp yang ditukarkan untuk kelas itu. Pembeli yang masih berhak kehilangan
 * aksesnya tanpa satu baris pun yang mencatatnya.
 *
 * Murni dan tanpa impor supaya bisa diuji langsung.
 */

export type KeputusanPencabutan = 'cabut' | 'masih-dipakai' | 'tunda';

/** Kunci pasangan email-slug, dipakai untuk mencocokkan penerima hadiah. */
export function kunciHadiah(email: string, slug: string): string {
  return `${email.trim().toLowerCase()}|${slug}`;
}

/**
 * Pasangan email-slug yang sudah ditukarkan sebagai hadiah bootcamp, dari baris
 * sheet pendaftar. Sel "Hadiah Diklaim" memuat slug dipisah koma.
 */
export function penerimaHadiahDariSheet(
  rows: ReadonlyArray<{ emailKlaim: string; hadiahDiklaim: string }>
): Set<string> {
  const hasil = new Set<string>();
  for (const row of rows) {
    if (!row.emailKlaim.trim()) continue;
    for (const slug of row.hadiahDiklaim.split(',')) {
      if (slug.trim()) hasil.add(kunciHadiah(row.emailKlaim, slug.trim()));
    }
  }
  return hasil;
}

export function putuskanPencabutan(input: {
  email: string;
  slug: string;
  /** Email (huruf kecil) yang masih punya order lunas belum kedaluwarsa untuk slug ini. */
  emailAktif: ReadonlySet<string>;
  /** Kelas ini bisa didapat sebagai hadiah bootcamp. */
  kelasHadiah: boolean;
  /** Hasil penerimaHadiahDariSheet, atau null kalau sheet tidak terbaca. */
  penerimaHadiah: ReadonlySet<string> | null;
}): KeputusanPencabutan {
  const email = input.email.trim().toLowerCase();
  if (input.emailAktif.has(email)) return 'masih-dipakai';

  if (input.kelasHadiah) {
    // Sheet yang tidak terbaca bukan bukti orangnya tidak menerima hadiah.
    // Menunda sehari lebih murah daripada mencabut hak yang tidak bisa
    // dikembalikan tanpa campur tangan panitia.
    if (input.penerimaHadiah === null) return 'tunda';
    if (input.penerimaHadiah.has(kunciHadiah(email, input.slug))) return 'masih-dipakai';
  }

  return 'cabut';
}
