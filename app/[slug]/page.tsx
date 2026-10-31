import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PortableText, type PortableTextComponents } from "@portabletext/react";
import { getArticleSlugs, getArticleBySlug, formatTanggal, formatWaktuRelatif, getRelatedArticles, type ArticleFaq } from "../lib/articles";
import Footer from "../components/Footer";
import TanggalArtikel from "../components/TanggalArtikel";
import { whatsappHref } from "../lib/support";
import { adalahTautanWhatsapp, pesanArtikel, pesanIsiArtikel, tambahPesanKeTautanWhatsapp } from "../lib/pesanWhatsapp";
import { rapikanTautanInternal } from "../lib/tautanInternal";
import { siteBaseAtauBawaan } from "../lib/siteUrl";

export const revalidate = 3600;

// Fungsi, bukan konstanta: tautan WhatsApp di isi artikel butuh judul artikelnya.
function portableTextComponents(judulArtikel: string): PortableTextComponents {
  return {
    types: {
      image: ({ value }) => (
        <span className="block relative w-full h-64 md:h-96 my-8 rounded-xl overflow-hidden bg-gray-100">
          <Image
            src={value.asset.url}
            alt={value.alt || ""}
            fill
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
          />
        </span>
      ),
    },
    marks: {
      // Sama dengan tautan bawaan PortableText, kecuali tautan WhatsApp yang
      // belum membawa pesan: diberi pesan berisi judul artikel supaya URL-nya
      // berbeda dari tombol WA lain di situs. Lihat lib/pesanWhatsapp.ts.
      //
      // Tautan WhatsApp juga dibuka di tab baru, seperti tombol WA lain di
      // situs. Di tab yang sama, halaman artikel langsung ditinggalkan saat
      // diklik dan kiriman `Contact` ke Meta Pixel ikut terputus sebelum
      // sampai (terbukti di production: klik biasa tidak tercatat, klik tengah
      // tercatat). Tag GTM tidak bisa menahan navigasinya.
      link: ({ value, children }) => {
        const href = typeof value?.href === "string" ? value.href : undefined;
        if (!href) return <a>{children}</a>;
        const hrefAkhir = tambahPesanKeTautanWhatsapp(rapikanTautanInternal(href), pesanIsiArtikel(judulArtikel));
        if (!adalahTautanWhatsapp(hrefAkhir)) return <a href={hrefAkhir}>{children}</a>;
        return (
          <a href={hrefAkhir} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        );
      },
    },
  };
}

export async function generateStaticParams() {
  return (await getArticleSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return {};

  const seo = article.seo || {};
  const metaTitle = seo.seoTitle || article.title;
  const metaDescription = seo.metaDescription || article.excerpt;
  const ogTitle = seo.ogTitle || metaTitle;
  const ogDescription = seo.ogDescription || metaDescription;
  const twitterTitle = seo.twitterTitle || ogTitle;
  const twitterDescription = seo.twitterDescription || ogDescription;
  const keywords = [seo.focusKeyword, ...(seo.secondaryKeywords || [])].filter(
    (k): k is string => Boolean(k && k.trim())
  );

  return {
    title: `${metaTitle} | SDBI`,
    description: metaDescription,
    alternates: { canonical: `/${article.slug}` },
    keywords: keywords.length > 0 ? keywords : undefined,
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: `/${article.slug}`,
      images: [{ url: article.image, width: 1200, height: 630, alt: seo.imageAlt || article.title }],
      type: "article",
      locale: "id_ID",
    },
    twitter: {
      card: "summary_large_image",
      title: twitterTitle,
      description: twitterDescription,
      images: [article.image],
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  // Satu query berbatas, bukan seluruh katalog lalu disaring di sini. Cadangan
  // "artikel terbaru" ikut dibawa dalam perjalanan yang sama; lihat
  // getRelatedArticles().
  const fallbackRelated = await getRelatedArticles(article.slug, article.category, 3);

  // Tanpa ini Google cuma punya tebakannya sendiri soal judul, tanggal, dan
  // gambar artikel, dan halaman ini tidak bisa tampil sebagai hasil kaya.
  // `date` adalah tanggal yang diisi editor, sedangkan `publishedAt` sebenarnya
  // _updatedAt (lihat LIST_FIELDS), jadi itulah yang cocok untuk dateModified.
  // Penulisnya organisasi, bukan Coach Yoso: artikel ditulis tim, dan menyebut
  // satu orang sebagai penulis berarti mengarang fakta.
  const base = siteBaseAtauBawaan();
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.seo?.metaDescription || article.excerpt,
    ...(article.image && { image: article.image }),
    datePublished: article.date,
    dateModified: article.publishedAt ?? article.date,
    mainEntityOfPage: `${base}/${article.slug}`,
    author: { "@type": "Organization", name: "Sekolah Digital Bisnis Indonesia", url: base },
    publisher: {
      "@type": "Organization",
      name: "Sekolah Digital Bisnis Indonesia",
      logo: { "@type": "ImageObject", url: `${base}/logos-navbar/logo-sdbi-new.webp` },
    },
  };

  return (
    <>
      <main className="bg-white">
        {/* Hero */}
        <div className="bg-[#0A1E3F] pt-10 pb-8 md:pt-14 md:pb-10">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="text-xs text-gray-300 mb-6 flex items-center gap-2 flex-wrap">
              <Link href="/" className="hover:text-white transition-colors">
                Beranda
              </Link>
              <span>/</span>
              <Link href="/blog" className="hover:text-white transition-colors">
                Artikel
              </Link>
            </nav>
            <span className="inline-block bg-[#F5821F] text-[#0A1E3F] text-xs font-semibold px-3 py-1 rounded-full mb-4">
              {article.category}
            </span>
            <h1 className="text-2xl md:text-4xl font-bold text-white leading-snug">
              {article.title}
            </h1>
            <p className="text-xs text-gray-300 mt-5">
              <TanggalArtikel
                date={article.date}
                publishedAt={article.publishedAt}
                relatifAwal={formatWaktuRelatif(article.date, article.publishedAt)}
              />
              {" "}&middot; <span className="uppercase tracking-wider">{article.readTime}</span>
            </p>
          </div>
        </div>

        {/* Featured image */}
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 relative z-10">
          <div className="relative w-full h-56 md:h-96 rounded-2xl overflow-hidden shadow-lg bg-gray-100">
            <Image
              src={article.image}
              alt={article.seo?.imageAlt || article.title}
              fill
              sizes="(max-width: 768px) 100vw, 768px"
              className="object-cover"
              priority
            />
          </div>
        </div>

        {/* Content */}
        <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="article-content">
            <PortableText value={article.content} components={portableTextComponents(article.title)} />
          </div>

          {article.tags.length > 0 && (
            <div className="mt-10 pt-6 border-t border-gray-200 flex flex-wrap gap-2">
              {article.tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/blog?tag=${encodeURIComponent(tag)}`}
                  className="text-xs bg-gray-100 text-[#4B5563] px-3 py-1.5 rounded-full hover:bg-[#F5821F] hover:text-white transition-colors"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </article>

        <script
          type="application/ld+json"
          // Escape "<" sama seperti blok FAQ di bawah: judul dan ringkasan datang dari Sanity.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd).replace(/</g, "\\u003c") }}
        />

        {article.seo?.faq && article.seo.faq.length > 0 && (
          <script
            type="application/ld+json"
            // JSON.stringify tidak meng-escape "<", jadi "</script>" di jawaban FAQ Sanity
            // akan menutup blok ini dan sisanya jalan sebagai markup.
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: article.seo.faq.map((item: ArticleFaq) => ({
                  "@type": "Question",
                  name: item.question,
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: item.answer,
                  },
                })),
              }).replace(/</g, "\\u003c"),
            }}
          />
        )}

        {/* CTA */}
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="bg-[#0A1E3F] rounded-2xl p-8 md:p-10 text-center">
            <h3 className="text-white text-xl md:text-2xl font-bold mb-3">
              Siap Bertumbuh Bersama SDBI?
            </h3>
            <p className="text-gray-300 text-sm md:text-base mb-6 max-w-lg mx-auto">
              Konsultasikan strategi digital marketing dan transformasi bisnis Anda bersama tim ahli kami.
            </p>
            <Link
              href={whatsappHref(pesanArtikel(article.title))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-[#FFD54F] border-2 border-[#D4A843] text-[#0A1E3F] px-8 py-3.5 rounded-xl font-bold hover:bg-[#F5821F] hover:text-white hover:border-[#F5821F] transition duration-300 text-sm shadow-sm"
            >
              Konsultasi Gratis Sekarang
            </Link>
          </div>
        </div>

        {/* Related articles */}
        {fallbackRelated.length > 0 && (
          <div className="bg-gray-50 py-16">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <h2 className="text-2xl font-bold text-[#0A1E3F] mb-8">
                Artikel <span className="text-[#AE5D16]">Terkait</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {fallbackRelated.map((a) => (
                  <Link key={a.slug} href={`/${a.slug}`} className="group block">
                    <div className="relative w-full h-44 rounded-xl overflow-hidden bg-gray-200 mb-3">
                      <Image
                        src={a.image}
                        alt={a.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <p className="text-xs text-[#6B7280] uppercase tracking-wider mb-1">
                      {formatTanggal(a.date)}
                    </p>
                    <h3 className="font-bold text-sm text-[#0A1E3F] leading-snug group-hover:text-[#F5821F] transition-colors">
                      {a.title}
                    </h3>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
