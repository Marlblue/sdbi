import type { PortableTextBlock } from "@portabletext/react";
import { sanityFetch } from "@/sanity/lib/fetch";
import { KATEGORI_DEFAULT } from "./kategoriArtikel";
import { BATAS_PANJANG_PENCARIAN } from "./blogUrl";

export { formatTanggal, formatTanggalPanjang, formatWaktuRelatif } from "./tanggal";

export type ArticleFaq = {
  question: string;
  answer: string;
};

export type ArticleSeo = {
  seoTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  secondaryKeywords?: string[];
  imageAlt?: string;
  ogTitle?: string;
  ogDescription?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  faq?: ArticleFaq[];
};

export type ArticleListItem = {
  slug: string;
  title: string;
  date: string;
  // Waktu publish sungguhan, dipakai hanya untuk label "x jam lalu". Field
  // `date` tidak menyimpan jam, jadi tanpa ini artikel yang terbit siang hari
  // langsung terbaca sekian jam lalu. Lihat waktuTerbit() di ./tanggal.
  publishedAt?: string;
  excerpt: string;
  image: string;
  category: string;
  tags: string[];
  readTime: string;
};

export type Article = ArticleListItem & {
  content: PortableTextBlock[];
  seo?: ArticleSeo;
};

const LIST_FIELDS = /* groq */ `
  "slug": slug.current,
  title,
  date,
  "publishedAt": _updatedAt,
  excerpt,
  "image": image.asset->url,
  "category": coalesce(category, "${KATEGORI_DEFAULT}"),
  "tags": coalesce(tags, []),
  "readTime": coalesce(readTime, "5 MENIT BACA"),
`;

// Setiap filter mati sendiri saat parameternya null, jadi satu query ini
// melayani daftar polos, hasil pencarian, filter kategori, dan filter tag.
// Perbandingan di-lower() supaya data lama ("news" vs "News") tetap kena.
const ARTICLE_FILTER = /* groq */ `
  _type == "article"
  && defined(slug.current)
  && (!defined($kategori) || lower(coalesce(category, "")) == lower($kategori))
  && (!defined($tag) || count(tags[lower(@) == lower($tag)]) > 0)
  && (!defined($q) || title match $q || excerpt match $q || category match $q || count(tags[@ match $q]) > 0)
`;

// `date` hanya menyimpan tanggal, tanpa jam, jadi dua artikel yang terbit di
// hari yang sama seri dan Sanity mengurutkan sisanya sesuka hati: unggahan
// paling baru bisa mendarat di bawah yang lebih lama. `_createdAt` memecah
// seri itu memakai urutan unggah sungguhan. Bukan `_updatedAt`, karena
// menyunting artikel lama akan melemparnya ke atas.
const ARTICLE_ORDER = /* groq */ `order(date desc, _createdAt desc)`;

/**
 * Hanya slug, untuk generateStaticParams. Sebelumnya jalur itu memanggil
 * satu query yang menarik judul, ringkasan, tag, dan URL gambar setiap artikel
 * demi membaca satu ruas dari masing-masing.
 */
const ARTICLE_SLUGS_QUERY = /* groq */ `
  *[_type == "article" && defined(slug.current)]{ "slug": slug.current }
`;

/** Slug plus tanggal, satu-satunya dua ruas yang dipakai sitemap. */
const ARTICLE_SITEMAP_QUERY = /* groq */ `
  *[_type == "article" && defined(slug.current)] | ${ARTICLE_ORDER} {
    "slug": slug.current,
    date,
  }
`;

const LATEST_ARTICLES_QUERY = /* groq */ `
  *[_type == "article" && defined(slug.current)] | ${ARTICLE_ORDER} [0...$limit] {
    ${LIST_FIELDS}
  }
`;

/**
 * Artikel terkait untuk satu halaman artikel, beserta cadangannya, dalam SATU
 * perjalanan ke Sanity.
 *
 * Yang digantikan: halaman artikel dulu menarik SELURUH katalog lalu menyaring
 * tiga di JavaScript, dan kalau tidak ada yang sekategori ia menariknya sekali
 * lagi lewat getLatestArticles(). Biayanya tumbuh seiring jumlah artikel, di
 * jenis halaman yang paling banyak di situs ini, demi tiga kartu di bagian
 * bawah.
 *
 * Kedua cabang dibatasi di sisi Sanity, dan cadangannya ikut diambil sekaligus
 * karena menanyakannya belakangan berarti satu perjalanan lagi justru pada
 * artikel yang kategorinya sepi.
 *
 * Perbandingan kategorinya di-lower() dan memakai default yang sama dengan
 * LIST_FIELDS, supaya artikel lama yang kategorinya kosong atau berbeda huruf
 * besar-kecilnya tetap berpasangan.
 */
const RELATED_ARTICLES_QUERY = /* groq */ `
  {
    "sekategori": *[
      _type == "article"
      && defined(slug.current)
      && slug.current != $slug
      && lower(coalesce(category, "${KATEGORI_DEFAULT}")) == lower($category)
    ] | ${ARTICLE_ORDER} [0...$limit] {
      ${LIST_FIELDS}
    },
    "cadangan": *[
      _type == "article"
      && defined(slug.current)
      && slug.current != $slug
    ] | ${ARTICLE_ORDER} [0...$limit] {
      ${LIST_FIELDS}
    }
  }
`;

const PAGINATED_ARTICLES_QUERY = /* groq */ `
  {
    "items": *[${ARTICLE_FILTER}] | ${ARTICLE_ORDER} [$start...$end] {
      ${LIST_FIELDS}
    },
    "total": count(*[${ARTICLE_FILTER}])
  }
`;

const ARTICLE_BY_SLUG_QUERY = /* groq */ `
  *[_type == "article" && slug.current == $slug][0] {
    ${LIST_FIELDS}
    "content": content[]{
      ...,
      _type == "image" => { ..., "asset": asset-> }
    },
    seo
  }
`;

export type PaginatedArticles = {
  items: ArticleListItem[];
  total: number;
};

export type ArticleFilter = {
  q?: string;
  kategori?: string;
  tag?: string;
};

export const ARTICLES_PER_PAGE = 9;

/**
 * `match` memperlakukan spasi sebagai "semua kata harus ada" dan `*` sebagai
 * wildcard, jadi tiap kata diberi akhiran `*` agar "digital mark" sudah
 * menemukan "Digital Marketing". Karakter kutip dan wildcard milik pengguna
 * dibuang supaya tidak merusak pola.
 *
 * Panjang dan jumlah katanya dibatasi. `?q=` datang dari URL publik, halaman
 * hasil pencarian tidak di-cache, dan setiap kata menambah satu klausa `match`
 * di empat ruas sekaligus: tanpa batas, satu URL panjang jadi kueri Sanity yang
 * mahal, berulang sebanyak yang dimuat pengirimnya.
 */
const BATAS_KATA_PENCARIAN = 8;

export function buildMatchPattern(q: string): string | null {
  const kata = q
    .slice(0, BATAS_PANJANG_PENCARIAN)
    .replace(/["*]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, BATAS_KATA_PENCARIAN);
  if (kata.length === 0) return null;
  return kata.map((k) => `${k}*`).join(" ");
}

/** Semua slug artikel, untuk generateStaticParams. */
export async function getArticleSlugs(): Promise<string[]> {
  const rows = await sanityFetch<Array<{ slug: string }>>(ARTICLE_SLUGS_QUERY);
  return rows.map((row) => row.slug);
}

/** Slug dan tanggal setiap artikel, untuk sitemap. */
export async function getArticleSitemapEntries(): Promise<Array<{ slug: string; date: string }>> {
  return sanityFetch<Array<{ slug: string; date: string }>>(ARTICLE_SITEMAP_QUERY);
}

export async function getPaginatedArticles(
  page: number,
  filter: ArticleFilter = {},
  pageSize: number = ARTICLES_PER_PAGE
): Promise<PaginatedArticles> {
  const start = (page - 1) * pageSize;
  return sanityFetch<PaginatedArticles>(PAGINATED_ARTICLES_QUERY, {
    start,
    end: start + pageSize,
    kategori: filter.kategori ?? null,
    // Dibandingkan persis di GROQ, jadi panjang yang tak wajar cuma kueri sia-sia.
    tag: filter.tag ? filter.tag.slice(0, 60) : null,
    q: filter.q ? buildMatchPattern(filter.q) : null,
  });
}

export async function getArticleBySlug(slug: string): Promise<Article | undefined> {
  const article = await sanityFetch<Article | null>(ARTICLE_BY_SLUG_QUERY, { slug });
  return article ?? undefined;
}

/** Artikel terbaru, dibatasi di sisi Sanity dan bukan dipotong setelah semuanya tiba. */
export async function getLatestArticles(count: number): Promise<ArticleListItem[]> {
  return sanityFetch<ArticleListItem[]>(LATEST_ARTICLES_QUERY, { limit: count });
}

/**
 * Sampai `limit` artikel sekategori, atau artikel terbaru kalau kategorinya
 * belum punya tetangga. Satu perjalanan ke Sanity untuk keduanya.
 */
export async function getRelatedArticles(
  slug: string,
  category: string,
  limit = 3
): Promise<ArticleListItem[]> {
  const { sekategori, cadangan } = await sanityFetch<{
    sekategori: ArticleListItem[];
    cadangan: ArticleListItem[];
  }>(RELATED_ARTICLES_QUERY, { slug, category, limit });
  return sekategori.length > 0 ? sekategori : cadangan;
}
