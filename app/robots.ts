import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // /akses/<token> is the buyer's private delivery page, /tiket/<kode> is
        // a bootcamp attendee's e-ticket, and /sertifikat/<kode> is their
        // certificate. The codes are unguessable, but one shared or leaked link
        // must not end up in a search index where anyone can reach the paid
        // material, or read someone's name off their ticket. A certificate is
        // the one people post publicly themselves, which is exactly why its
        // neighbours must not be crawlable from it.
        // /checkin and /admin are staff-only screens with no public content.
        // /clipper-akademi is an affiliate redirect, not a page: letting Google
        // crawl it only hands this site's ranking to someone else's domain.
        // The in-page links to it carry rel="sponsored nofollow" for the same
        // reason.
        disallow: [
          "/studio",
          "/akses",
          "/tiket",
          "/sertifikat",
          "/checkin",
          "/admin",
          "/clipper-akademi",
          "/clipperakademi",
        ],
      },
    ],
    sitemap: "https://sekolahdigitalbisnis.com/sitemap.xml",
  };
}
