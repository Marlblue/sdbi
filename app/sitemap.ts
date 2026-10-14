import type { MetadataRoute } from "next";
import { getArticleSitemapEntries } from "./lib/articles";
import { courses } from "./lib/courses";
import { lowonganTerbuka } from "./lib/lowongan";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://sekolahdigitalbisnis.com";

  // Halaman statis, kelas, dan lowongan sengaja tanpa lastModified. Sebelumnya
  // semuanya diisi new Date(), jadi setiap kali sitemap dibaca seluruh situs diklaim
  // baru berubah. Google lalu belajar bahwa lastmod situs ini tidak bisa dipercaya dan
  // ikut mengabaikannya di artikel, satu-satunya entri yang tanggalnya sungguhan.
  // Lebih baik tidak menyebut tanggal daripada menyebut tanggal yang salah.
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/blog`,      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/layanan`,      changeFrequency: "monthly",
      priority: 0.8,
    },
    // The pages that actually sell. These were missing entirely, so the two
    // routes carrying the checkout were never submitted to Google while the
    // profile page was.
    {
      url: `${baseUrl}/e-course`,      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/bootcamp`,      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/hubungi`,      changeFrequency: "monthly",
      priority: 0.7,
    },
    // Tidak ditautkan dari navbar mana pun (halamannya dipakai sebagai tujuan
    // iklan), jadi sitemap ini satu-satunya cara Google menemukannya.
    {
      url: `${baseUrl}/konsultasi`,      changeFrequency: "monthly",
      priority: 0.8,
    },
    // The link-in-bio hub. /linktree 301s here, so leaving it out of the
    // sitemap meant the only page carrying that redirect's ranking was never
    // submitted.
    {
      url: `${baseUrl}/contact-us`,      changeFrequency: "monthly",
      priority: 0.7,
    },
    // Halaman karir dan peringatan penipuan rekrutmen. Justru halaman ini
    // yang harus lebih mudah ditemukan daripada lowongan palsu yang memakai
    // nama SDBI, jadi ia tidak boleh cuma bergantung pada tautan navbar.
    {
      url: `${baseUrl}/karir`,      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/profil-yoso-lukito`,      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/kebijakan-privasi`,      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/syarat-ketentuan`,      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/kebijakan-pengembalian`,      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  // One entry per product detail page: the deepest point of the funnel.
  const courseRoutes: MetadataRoute.Sitemap = courses.map((course) => ({
    url: `${baseUrl}/e-course/${course.slug}`,    changeFrequency: "weekly",
    priority: 0.9,
  }));

  // Hanya yang masih dibuka. Halaman posisi yang sudah ditutup tetap dilayani
  // untuk tautan lama, tapi sengaja tidak diajukan lagi ke mesin pencari.
  const lowonganRoutes: MetadataRoute.Sitemap = lowonganTerbuka().map((item) => ({
    url: `${baseUrl}/karir/${item.slug}`,    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const allArticles = await getArticleSitemapEntries();
  const articleRoutes: MetadataRoute.Sitemap = allArticles.map((article) => ({
    url: `${baseUrl}/${article.slug}`,
    lastModified: new Date(article.date),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...courseRoutes, ...lowonganRoutes, ...articleRoutes];
}
