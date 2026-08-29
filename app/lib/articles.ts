import type { PortableTextBlock } from "@portabletext/react";
import { sanityFetch } from "@/sanity/lib/fetch";
import { KATEGORI_DEFAULT } from "./kategoriArtikel";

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

const ALL_ARTICLES_QUERY = /* groq */ `
  *[_type == "article" && defined(slug.current)] | ${ARTICLE_ORDER} {
    ${LIST_FIELDS}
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
 */
export function buildMatchPattern(q: string): string | null {
  const kata = q
    .replace(/["*]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (kata.length === 0) return null;
  return kata.map((k) => `${k}*`).join(" ");
}

export async function getAllArticles(): Promise<ArticleListItem[]> {
  return sanityFetch<ArticleListItem[]>(ALL_ARTICLES_QUERY);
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
    tag: filter.tag ?? null,
    q: filter.q ? buildMatchPattern(filter.q) : null,
  });
}

export async function getArticleBySlug(slug: string): Promise<Article | undefined> {
  const article = await sanityFetch<Article | null>(ARTICLE_BY_SLUG_QUERY, { slug });
  return article ?? undefined;
}

export async function getLatestArticles(count: number): Promise<ArticleListItem[]> {
  const articles = await getAllArticles();
  return articles.slice(0, count);
}
