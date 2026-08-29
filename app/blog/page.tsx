import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  getPaginatedArticles,
  formatWaktuRelatif,
  ARTICLES_PER_PAGE,
} from "../lib/articles";
import { KATEGORI_ARTIKEL, kategoriDariSlug, slugKategori } from "../lib/kategoriArtikel";
import { buildBlogHref } from "../lib/blogUrl";
import StickyHeader from "../components/StickyHeader";
import Footer from "../components/Footer";
import AnimateOnScroll from "../components/AnimateOnScroll";
import ArticleSearch from "../components/ArticleSearch";
import TanggalArtikel from "../components/TanggalArtikel";

type BlogSearchParams = { tag?: string; page?: string; q?: string; kategori?: string };

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<BlogSearchParams>;
}): Promise<Metadata> {
  const { page: pageParam, q, kategori: kategoriParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);
  const kategori = kategoriDariSlug(kategoriParam);

  // Halaman hasil pencarian tidak layak diindeks: isinya potongan artikel yang
  // masing-masing sudah punya halaman sendiri, dan kombinasinya tak terbatas.
  if (q?.trim()) {
    return {
      robots: { index: false, follow: true },
      title: `Hasil pencarian "${q.trim()}" | Artikel SDBI`,
    };
  }

  return {
    // Page two onward is a listing in its own right, so it points at itself
    // rather than collapsing into page one. ?tag= is deliberately left out:
    // a tag view is a filtered slice of articles that already have their own
    // pages, so folding it into /blog keeps a thin duplicate out of the index.
    // Kategori ikut masuk canonical karena jumlahnya tetap dan tiap kategori
    // adalah rubrik tersendiri.
    alternates: { canonical: buildBlogHref({ kategori, page }) },
    title: kategori
      ? `Artikel ${kategori} | SDBI - Sekolah Digital Bisnis Indonesia`
      : "Artikel & Insights | SDBI - Sekolah Digital Bisnis Indonesia",
    description: kategori
      ? `Kumpulan artikel dan insight ${kategori} dari Sekolah Digital Bisnis Indonesia.`
      : "Kumpulan artikel, insight, dan strategi digital marketing, AI SEO, dan pertumbuhan bisnis dari Sekolah Digital Bisnis Indonesia.",
  };
}

export const revalidate = 3600;

const categoryColors: Record<string, string> = {
  "digital-marketing": "bg-[#F5821F]",
  "seo-ai": "bg-[#7C3AED]",
  "meta-ads-google-ads": "bg-[#2563EB]",
  "bisnis-corporate": "bg-[#0F766E]",
  news: "bg-[#0A1E3F]",
  default: "bg-[#0A1E3F]",
};

function warnaKategori(category: string): string {
  return categoryColors[slugKategori(category)] ?? categoryColors.default;
}

function getPageNumbers(current: number, total: number): (number | "ellipsis")[] {
  const delta = 1;
  const middle: number[] = [];

  for (let i = Math.max(2, current - delta); i <= Math.min(total - 1, current + delta); i++) {
    middle.push(i);
  }

  const pages: (number | "ellipsis")[] = [1];
  if (middle[0] > 2) pages.push("ellipsis");
  pages.push(...middle);
  if (middle[middle.length - 1] < total - 1) pages.push("ellipsis");
  if (total > 1) pages.push(total);

  return pages;
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<BlogSearchParams>;
}) {
  const { tag, page: pageParam, q: qParam, kategori: kategoriParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);
  const q = qParam?.trim() ?? "";
  const kategori = kategoriDariSlug(kategoriParam);

  const { items: articles, total } = await getPaginatedArticles(page, { q, kategori, tag });
  const totalPages = Math.max(1, Math.ceil(total / ARTICLES_PER_PAGE));
  const pageQuery = (p: number) => buildBlogHref({ q, kategori, tag, page: p });
  const adaFilter = Boolean(q || kategori || tag);

  if (page > totalPages) {
    redirect(pageQuery(totalPages));
  }

  return (
    <>
      <StickyHeader />
      <main className="bg-white">
        <div className="bg-[#0A1E3F] pt-16 pb-20 md:pt-20 md:pb-24">
          <AnimateOnScroll animation="fade-in-up" duration={700} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-white mb-4">
              Artikel & <span className="text-[#F5821F]">Insights</span>
            </h1>
            <p className="text-gray-300 max-w-xl mx-auto text-sm md:text-base">
              Strategi, insight, dan panduan digital marketing terbaru untuk pertumbuhan bisnis Anda.
            </p>
            <ArticleSearch query={q} kategori={kategori} tag={tag} />
          </AnimateOnScroll>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <nav
            aria-label="Kategori artikel"
            className="no-scrollbar flex items-center gap-3 overflow-x-auto pb-1 mb-8"
          >
            <Link
              href={buildBlogHref({ q, tag })}
              aria-current={kategori ? undefined : "page"}
              className={`px-5 py-2.5 rounded-full font-semibold text-sm whitespace-nowrap transition-colors ${
                kategori
                  ? "bg-gray-100 text-[#6B7280] hover:bg-[#F5821F]/10 hover:text-[#F5821F]"
                  : "bg-[#0A1E3F] text-white"
              }`}
            >
              Semua
            </Link>
            {KATEGORI_ARTIKEL.map((k) => (
              <Link
                key={k}
                href={buildBlogHref({ q, tag, kategori: k })}
                aria-current={kategori === k ? "page" : undefined}
                className={`px-5 py-2.5 rounded-full font-semibold text-sm whitespace-nowrap transition-colors ${
                  kategori === k
                    ? "bg-[#0A1E3F] text-white"
                    : "bg-gray-100 text-[#6B7280] hover:bg-[#F5821F]/10 hover:text-[#F5821F]"
                }`}
              >
                {k}
              </Link>
            ))}
          </nav>

          <div className="flex items-center flex-wrap gap-3 mb-8">
            <p className="text-sm text-[#6B7280]">
              {total} artikel
              {q && (
                <>
                  {" "}untuk <span className="font-semibold text-[#0A1E3F]">&ldquo;{q}&rdquo;</span>
                </>
              )}
              {kategori && (
                <>
                  {" "}di kategori <span className="font-semibold text-[#0A1E3F]">{kategori}</span>
                </>
              )}
              {tag && (
                <>
                  {" "}dengan tag <span className="font-semibold text-[#0A1E3F]">#{tag}</span>
                </>
              )}
            </p>
            {adaFilter && (
              <Link
                href="/blog"
                className="text-xs bg-gray-100 text-[#6B7280] px-3 py-1.5 rounded-full hover:bg-[#F5821F] hover:text-white transition-colors"
              >
                Hapus filter ✕
              </Link>
            )}
          </div>

          {articles.length === 0 && (
            <p className="text-sm text-[#6B7280] mb-8">
              {adaFilter
                ? "Tidak ada artikel yang cocok. Coba kata kunci lain atau pilih kategori berbeda."
                : "Belum ada artikel."}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {articles.map((article, index) => (
              <AnimateOnScroll key={article.slug} animation="fade-in-up" delay={(index % 3) * 100} duration={600}>
                <Link href={`/${article.slug}`} className="group h-full block">
                  <article className="h-full flex flex-col">
                    <div className="bg-gray-200 h-52 rounded-2xl mb-4 relative overflow-hidden border border-gray-300">
                      <Image
                        src={article.image}
                        alt={article.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        priority={index === 0}
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span
                        className={`absolute top-4 left-4 ${warnaKategori(article.category)} text-white text-xs font-semibold px-3 py-1 rounded-full z-10 shadow-sm`}
                      >
                        {article.category.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B7280] mb-2">
                      <TanggalArtikel
                        date={article.date}
                        publishedAt={article.publishedAt}
                        relatifAwal={formatWaktuRelatif(article.date, article.publishedAt)}
                      />
                    </p>
                    <h2 className="font-bold text-base text-[#0A1E3F] mb-2 leading-snug line-clamp-2 min-h-[2lh] group-hover:text-[#F5821F] transition-colors">
                      {article.title}
                    </h2>
                    <p className="text-sm text-[#6B7280] leading-relaxed line-clamp-3">
                      {article.excerpt}
                    </p>
                  </article>
                </Link>
              </AnimateOnScroll>
            ))}
          </div>
          {totalPages > 1 && (
            <nav className="flex flex-wrap items-center justify-center gap-2 mt-12" aria-label="Pagination">
              <Link
                href={pageQuery(page - 1)}
                aria-disabled={page <= 1}
                className={`text-sm font-semibold px-4 py-2 rounded-full border transition-colors ${
                  page <= 1
                    ? "pointer-events-none opacity-40 border-gray-200 text-[#6B7280]"
                    : "border-gray-300 text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-white hover:border-[#0A1E3F]"
                }`}
              >
                Sebelumnya
              </Link>

              {getPageNumbers(page, totalPages).map((p, i) =>
                p === "ellipsis" ? (
                  <span key={`ellipsis-${i}`} className="text-sm text-[#6B7280] px-1 select-none">
                    …
                  </span>
                ) : (
                  <Link
                    key={p}
                    href={pageQuery(p)}
                    aria-current={p === page ? "page" : undefined}
                    className={`text-sm font-semibold w-9 h-9 flex items-center justify-center rounded-full border transition-colors ${
                      p === page
                        ? "bg-[#0A1E3F] text-white border-[#0A1E3F]"
                        : "border-gray-300 text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-white hover:border-[#0A1E3F]"
                    }`}
                  >
                    {p}
                  </Link>
                )
              )}

              <Link
                href={pageQuery(page + 1)}
                aria-disabled={page >= totalPages}
                className={`text-sm font-semibold px-4 py-2 rounded-full border transition-colors ${
                  page >= totalPages
                    ? "pointer-events-none opacity-40 border-gray-200 text-[#6B7280]"
                    : "border-gray-300 text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-white hover:border-[#0A1E3F]"
                }`}
              >
                Berikutnya
              </Link>
            </nav>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
