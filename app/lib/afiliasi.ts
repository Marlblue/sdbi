/**
 * Tautan afiliasi yang dipromosikan SDBI, dipendekkan jadi path di domain
 * sendiri supaya bisa ditulis di caption, bio, dan blast WhatsApp.
 *
 * Katalognya di kode, bukan di CMS atau env, mengikuti pilihan yang sama pada
 * courses.ts: mengganti tujuan sebuah URL sekolahdigitalbisnis.com memang harus
 * lewat deploy. Tautan afiliasi adalah hal yang paling menarik untuk dibajak
 * diam-diam di situs mana pun, jadi satu-satunya cara mengubahnya sebaiknya
 * meninggalkan jejak di git.
 *
 * Murni dan tanpa impor Next/Supabase supaya bisa diuji langsung; pencatatan
 * kliknya ada di afiliasiKlik.ts.
 */
export interface LinkAfiliasi {
  /** Path di domain sendiri, tanpa garis miring depan. */
  slug: string;
  /** Nama program, untuk membaca laporan klik tanpa menebak dari slug. */
  nama: string;
  tujuan: string;
}

export const LINK_AFILIASI: readonly LinkAfiliasi[] = [
  {
    slug: 'clipper-akademi',
    nama: 'Clipper Akademi',
    // Kode kampanye 7V3JC97W adalah milik akun afiliasi SDBI. Query string-nya
    // ikut apa adanya: itu yang dipakai program untuk mengaitkan penjualan,
    // jadi memangkasnya sama dengan membuang komisinya.
    tujuan:
      'https://weedlabs.myscalev.com/landing-page-baru?utm_source=creator&utm_medium=referral&utm_campaign=7V3JC97W',
  },
];

/**
 * Melempar, bukan mengembalikan undefined, karena satu-satunya pemanggil adalah
 * route handler yang slug-nya ditulis tangan di kode. Slug yang tidak ada
 * berarti salah ketik saat menambah tautan baru, dan itu harus gagal saat
 * dicoba pertama kali, bukan mengirim pengunjung ke halaman kosong.
 */
export function linkAfiliasi(slug: string): LinkAfiliasi {
  const link = LINK_AFILIASI.find((item) => item.slug === slug);
  if (!link) throw new Error(`Link afiliasi "${slug}" tidak ada di LINK_AFILIASI.`);
  return link;
}
