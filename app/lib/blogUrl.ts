import { slugKategori } from "./kategoriArtikel";

/**
 * Batas panjang kata kunci pencarian. Di sini, bukan di articles.ts, supaya kolom pencarian
 * di browser bisa memakai angka yang sama tanpa ikut memuat client Sanity.
 */
export const BATAS_PANJANG_PENCARIAN = 100;

export type FilterBlog = {
  q?: string;
  kategori?: string;
  tag?: string;
  page?: number;
};

/**
 * Satu-satunya tempat URL /blog dirakit, dipakai server (pagination, chip
 * kategori) maupun client (kotak pencarian), supaya filter yang sedang aktif
 * tidak pernah hilang saat pindah halaman.
 */
export function buildBlogHref({ q, kategori, tag, page }: FilterBlog): string {
  const params = new URLSearchParams();
  if (q?.trim()) params.set("q", q.trim());
  if (kategori) params.set("kategori", slugKategori(kategori));
  if (tag) params.set("tag", tag);
  if (page && page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/blog?${qs}` : "/blog";
}
