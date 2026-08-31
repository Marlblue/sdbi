import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-hosted on cPanel (Passenger). `standalone` emits a self-contained
  // server bundle with only the node_modules actually reachable at runtime,
  // which keeps the upload (and the account's inode usage) small.
  output: "standalone",
  images: {
    qualities: [75, 90],
    remotePatterns: [
      { protocol: "https", hostname: "cdn.sanity.io" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
    loaderFile: "./sanity/lib/sanityImageLoader.ts",
  },
  async headers() {
    return [
      {
        // Baseline hardening for every route. Referrer-Policy matters most
        // here: without it, a buyer clicking an outbound link from
        // /akses/<token> would hand that full URL, token included, to the
        // destination site.
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
      {
        source: "/:all*(webp|jpg|jpeg|png|gif|svg|ico|woff|woff2)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // The site answers on both www and the bare domain, so Google was free
      // to index each page twice and split its ranking between the two. The
      // bare domain is the one the sitemap, the canonicals and every internal
      // link already point at, so www folds into it.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.sekolahdigitalbisnis.com" }],
        destination: "https://sekolahdigitalbisnis.com/:path*",
        permanent: true,
      },
      // The contact page moved from /hubungi-kami to /hubungi, and the
      // link-in-bio hub that used to sit at /hubungi moved to /contact-us.
      // /hubungi-kami is the URL Google has indexed and the one the sitemap
      // carried, so it 301s to its new home to carry the ranking across.
      { source: "/hubungi-kami", destination: "/hubungi", permanent: true },
      // /linktree, then /hubungi, now /contact-us: the hub has moved twice, so
      // point the oldest slug straight at where it actually lives.
      { source: "/linktree", destination: "/contact-us", permanent: true },
      // Two articles were published with "indoensia" misspelled in the slug.
      // The typo is fixed in Sanity, but Google has the misspelled URLs
      // indexed, so they 301 to the corrected ones instead of 404ing. Spelled
      // out rather than matched by pattern: it is only ever these two, and a
      // pattern over /:slug would sit in front of every article on the site.
      {
        source:
          "/yoso-lukito-google-certified-founder-sekolah-digital-bisnis-indoensia-bimbing-tim-media-sosial-bpjs-ketenagakerjaan-kanwil-jawa-barat-dengan-strategi-digital-marketing-terkini",
        destination:
          "/yoso-lukito-google-certified-founder-sekolah-digital-bisnis-indonesia-bimbing-tim-media-sosial-bpjs-ketenagakerjaan-kanwil-jawa-barat-dengan-strategi-digital-marketing-terkini",
        permanent: true,
      },
      {
        source:
          "/yoso-lukito-google-certified-founder-sekolah-digital-bisnis-indoensia-inspirasi-bisnis-digital-untuk-ekonomi-keluarga-indonesia",
        destination:
          "/yoso-lukito-google-certified-founder-sekolah-digital-bisnis-indonesia-inspirasi-bisnis-digital-untuk-ekonomi-keluarga-indonesia",
        permanent: true,
      },
      // Legacy WordPress tag/category archive pages -> blog listing
      { source: "/tag/:slug*", destination: "/blog", permanent: true },
      { source: "/category/:slug*", destination: "/blog", permanent: true },
      // Legacy WordPress author archive pages -> homepage
      { source: "/author/:slug*", destination: "/", permanent: true },
      // Legacy WordPress date archive pages (e.g. /2025/, /2025/03/, /2025/03/page/2/) -> blog listing
      { source: "/:year(20\\d{2})", destination: "/blog", permanent: true },
      { source: "/:year(20\\d{2})/:rest*", destination: "/blog", permanent: true },
      // Legacy WordPress core/system pages that no longer apply
      { source: "/wp-admin/:path*", destination: "/", permanent: true },
      { source: "/feed", destination: "/blog", permanent: true },
      { source: "/comments/feed", destination: "/blog", permanent: true },
    ];
  },
};

export default nextConfig;
