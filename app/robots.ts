import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // /akses/<token> is the buyer's private delivery page. The token is
        // unguessable, but one shared or leaked link must not end up in a search
        // index where anyone can reach the paid material.
        disallow: ["/studio", "/akses"],
      },
    ],
    sitemap: "https://sekolahdigitalbisnis.com/sitemap.xml",
  };
}
