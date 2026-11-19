import type { NextConfig } from "next";

/**
 * CSP lengkap dikirim Report-Only dengan sengaja: Snap Midtrans melempar pembayaran kartu
 * ke halaman 3DS bank penerbit yang domainnya tidak bisa didaftar di depan, dan frame yang
 * terblokir tampil sebagai layar kosong di tengah pembayaran. Yang ditegakkan cuma
 * CSP_ENFORCED, yang tidak menyentuh frame, skrip, maupun koneksi.
 *
 * 'unsafe-inline' (skrip inline Next tanpa nonce) dan 'unsafe-eval' (Sanity Studio)
 * membuat kebijakan ini hampir tidak berguna melawan XSS; nilainya ada di object-src,
 * base-uri, frame-ancestors, dan form-action.
 */

/**
 * Hanya origin Snap yang dipakai build ini. Jangan sebut keduanya: scripts/build-deploy.mjs
 * menolak bundel produksi yang memuat "app.sandbox.midtrans.com", dan header ini ikut masuk
 * ke .next/routes-manifest.json.
 */
const MIDTRANS =
  process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === "true"
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";
/**
 * Host tag pemasaran yang dimuat GTM: GA4, Google Ads, dan Meta Pixel. Tanpa ini laporan
 * report-only terlalu berisik untuk dipakai mencari pelanggaran sungguhan.
 * `*.a.run.app` sengaja longgar: Meta mengirim event ke host Cloud Run bernomor yang
 * diputar sendiri, jadi tidak ada bentuk yang lebih sempit yang tetap benar.
 */
const GTM = "https://www.googletagmanager.com";
const GOOGLE_TAGS = [
  "https://www.google.com",
  "https://www.google.co.id",
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://*.doubleclick.net",
].join(" ");
const META_PIXEL = "https://connect.facebook.net https://www.facebook.com";
/** Pembangun parameter Meta CAPI, dimuat GTM dari S3. Disebut supaya script-src sesuai kenyataan. */
const META_CAPI = "https://capi-automation.s3.us-east-2.amazonaws.com";

const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${MIDTRANS} ${GTM} https://connect.facebook.net ${META_CAPI} https://www.googleadservices.com https://*.doubleclick.net`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  // flagcdn melayani bendera pemilih kode negara di CTAForm, bukan tag apa pun.
  `img-src 'self' data: blob: https://cdn.sanity.io https://lh3.googleusercontent.com https://*.midtrans.com https://flagcdn.com ${GTM} ${GOOGLE_TAGS} https://www.facebook.com`,
  `connect-src 'self' https://*.sanity.io wss://*.api.sanity.io https://*.midtrans.com ${GTM} ${GOOGLE_TAGS} ${META_PIXEL} https://*.a.run.app`,
  // Peta di Footer, /hubungi, dan /contact-us memuat maps.google.com, yang lalu
  // dialihkan ke www.google.com/maps, jadi keduanya disebut. YouTube untuk video
  // testimoni di Transformation, yang baru dimuat setelah tombol play diklik. Instagram
  // juga untuk modal yang sama, karena sebagian testimoni hanya ada sebagai Reel.
  `frame-src 'self' ${MIDTRANS} ${GTM} https://*.doubleclick.net https://www.facebook.com https://maps.google.com https://www.google.com https://www.youtube.com https://www.instagram.com`,
  `form-action 'self' ${MIDTRANS}`,
].join("; ");

/**
 * Yang ditegakkan. form-action menyebut Midtrans karena checkout mengirim form ke sana.
 *
 * Harganya: Meta Pixel di situs ini mengirim sebagian event lewat form POST ke
 * www.facebook.com/tr/, dan itu terblokir (beacon GET-nya tetap lolos). Sengaja tidak
 * dilonggarkan dengan menambahkan facebook.com, karena form-action adalah satu dari sedikit
 * proteksi yang benar-benar bekerja di sini. Jalan keluarnya di GTM: template Meta tanpa
 * jalur form POST (penandanya parameter `eid` dan template `...-GA4-fcg`; kalih-signature
 * memakai versi tanpa itu dan tidak terblokir).
 */
const CSP_ENFORCED = [
  "base-uri 'self'",
  "object-src 'none'",
  `form-action 'self' ${MIDTRANS}`,
  // Sama dengan X-Frame-Options SAMEORIGIN di bawah, jadi tidak mengubah perilaku. Ditulis
  // juga di sini karena browser mendahulukan frame-ancestors dan X-Frame-Options sudah usang;
  // ini tidak menyentuh frame Midtrans (itu frame-src, yang sengaja tidak ditegakkan).
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // cPanel (Passenger): bundel standalone cuma membawa node_modules yang dipakai saat
  // runtime, jadi unggahan dan pemakaian inode akun tetap kecil.
  output: "standalone",
  // Tidak memberi tahu orang luar framework apa yang dipakai. Sama dengan kalih-signature
  // dan nawwaf_friends.
  poweredByHeader: false,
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
        // Referrer-Policy paling penting di sini: tanpanya, pembeli yang mengklik tautan
        // keluar dari /akses/<token> menyerahkan URL lengkap berikut token-nya.
        //
        // HSTS tanpa includeSubDomains: cPanel menerbitkan webmail/cpanel/mail di subdomain
        // yang belum tentu HTTPS sah, dan browser mengingat HSTS dua tahun penuh (sama dengan
        // kalih-signature dan nawwaf_friends).
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          // Kamera untuk pemindai check-in bootcamp, di halaman situs ini sendiri.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "Content-Security-Policy", value: CSP_ENFORCED },
          { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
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
      // www dilipat ke domain telanjang, yang dipakai sitemap, canonical, dan semua link
      // internal, supaya Google tidak mengindeks tiap halaman dua kali.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.sekolahdigitalbisnis.com" }],
        destination: "https://sekolahdigitalbisnis.com/:path*",
        permanent: true,
      },
      // Alamat lama yang sudah diindeks Google: /hubungi-kami pindah ke /hubungi, dan hub
      // link-in-bio pindah dua kali (/linktree, /hubungi, sekarang /contact-us).
      { source: "/hubungi-kami", destination: "/hubungi", permanent: true },
      { source: "/linktree", destination: "/contact-us", permanent: true },
      // Alias tanpa tanda hubung, karena itu yang diketik orang dari caption dan bio.
      // Sementara, sama seperti route tujuannya.
      { source: "/clipperakademi", destination: "/clipper-akademi", permanent: false },
      // Dua artikel sempat terbit dengan salah ketik "indoensia" di slug-nya dan sudah
      // diindeks. Ditulis satu per satu, bukan pola, supaya tidak berdiri di depan semua artikel.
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
      // Sisa arsip WordPress lama: tag, kategori, penulis, tanggal, dan halaman sistem.
      { source: "/tag/:slug*", destination: "/blog", permanent: true },
      { source: "/category/:slug*", destination: "/blog", permanent: true },
      { source: "/author/:slug*", destination: "/", permanent: true },
      { source: "/:year(20\\d{2})", destination: "/blog", permanent: true },
      { source: "/:year(20\\d{2})/:rest*", destination: "/blog", permanent: true },
      { source: "/wp-admin/:path*", destination: "/", permanent: true },
      { source: "/feed", destination: "/blog", permanent: true },
      { source: "/comments/feed", destination: "/blog", permanent: true },
      // Halaman WordPress lama yang masih ditautkan dari isi artikel.
      { source: "/ceo", destination: "/profil-yoso-lukito", permanent: true },
      { source: "/galery", destination: "/", permanent: true },
      { source: "/branding-digital-corporate", destination: "/layanan", permanent: true },
      // Salinan ganda dari migrasi WordPress (judul dan isi nyaris sama); dokumennya
      // sudah dihapus dari Sanity, alamatnya diarahkan ke versi aslinya.
      {
        source: "/dari-set-up-ke-scale-up-media-sosial-jadi-cuan-2",
        destination: "/dari-set-up-ke-scale-up-media-sosial-jadi-cuan",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
