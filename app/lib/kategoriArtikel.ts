/**
 * Daftar kategori resmi artikel. Dipakai di dua tempat sekaligus: dropdown
 * kategori di Sanity Studio dan chip filter di /blog, supaya label yang
 * dipilih editor selalu sama persis dengan yang difilter halaman.
 *
 * Sengaja tanpa import apa pun agar aman di-load dari schema Studio.
 */
export const KATEGORI_ARTIKEL = [
  "Digital Marketing",
  "SEO & AI",
  "Meta Ads & Google Ads",
  "Bisnis & Corporate",
  "ERP",
  // Dua terakhir bukan topik melainkan jenis tulisan, jadi kategori baru
  // disisipkan di atasnya supaya urutan chip di /blog tetap terbaca.
  "Insight Yoso Lukito",
  "News",
] as const;

export type KategoriArtikel = (typeof KATEGORI_ARTIKEL)[number];

/** Nilai lama dari artikel yang belum dikategorikan ulang. */
export const KATEGORI_DEFAULT = "Uncategorized";

/** "SEO & AI" -> "seo-ai". Dipakai sebagai nilai ?kategori= di URL. */
export function slugKategori(kategori: string): string {
  return kategori
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Kebalikan dari slugKategori, tapi juga menerima label mentah ("News",
 * "SEO & AI") supaya URL yang diketik manual tetap jalan. Mengembalikan
 * undefined kalau bukan kategori resmi, dan halaman lalu memperlakukannya
 * seperti tanpa filter.
 */
export function kategoriDariSlug(nilai: string | undefined): KategoriArtikel | undefined {
  if (!nilai) return undefined;
  const target = slugKategori(nilai);
  return KATEGORI_ARTIKEL.find((k) => slugKategori(k) === target);
}
