import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // /akses/<token> is the buyer's private delivery page and /tiket/<kode>
        // is a bootcamp attendee's e-ticket. Both codes are unguessable, but one
        // shared or leaked link must not end up in a search index where anyone
        // can reach the paid material — or read someone's name off their ticket.
        // /checkin and /admin are staff-only screens with no public content.
        disallow: ["/studio", "/akses", "/tiket", "/checkin", "/admin"],
      },
    ],
    sitemap: "https://sekolahdigitalbisnis.com/sitemap.xml",
  };
}
