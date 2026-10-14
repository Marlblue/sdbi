import type { NextConfig } from "next";

/**
 * Dikirim sebagai Report-Only, bukan penegakan, dan itu disengaja.
 *
 * Snap Midtrans melempar pembayaran kartu ke halaman 3DS milik bank penerbit,
 * dan daftar domain bank itu tidak bisa ditulis di depan. CSP yang menindak
 * akan memblokir frame yang tidak terdaftar tanpa pesan apa pun ke pembeli:
 * kegagalannya berupa layar kosong di tengah pembayaran, persis kejadian yang
 * paling mahal untuk disadari belakangan. Report-Only mencatat pelanggaran ke
 * konsol browser tanpa memblokir, jadi daftar di bawah bisa dilengkapi dari
 * kejadian nyata sebelum dinaikkan jadi `Content-Security-Policy`.
 *
 * `'unsafe-inline'` pada script-src terpaksa ada karena Next menyisipkan skrip
 * inline tanpa nonce, dan `'unsafe-eval'` dibutuhkan Sanity Studio di /studio.
 * Keduanya menumpulkan perlindungan terhadap XSS, jadi yang benar-benar dibeli
 * kebijakan ini adalah `object-src`, `base-uri`, `frame-ancestors`, dan
 * `form-action`: penutup jalur pembajakan form dan penyuntikan <base> yang
 * tidak butuh skrip sama sekali.
 */
/**
 * Hanya origin Snap yang benar-benar dipakai build ini, mengikuti pilihan yang
 * sama di BuyCourseButton. Menyebut keduanya sekaligus bukan cuma melonggarkan
 * kebijakan tanpa guna: penjaga di scripts/build-deploy.mjs memindai bundel
 * untuk "app.sandbox.midtrans.com" dan menolak deploy kalau menemukannya, dan
 * header dari berkas ini ikut diserialisasi ke .next/routes-manifest.json.
 */
const MIDTRANS =
  process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === "true"
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";
/**
 * Tag pemasaran yang memang dimuat halaman publik. GTM hanya pemuatnya: yang
 * ikut terbawa sesudahnya adalah GA4, Google Ads (remarketing), dan Meta
 * Pixel, masing-masing dengan host pengumpul sendiri-sendiri. Selama host itu
 * tidak disebut, sekali muat halaman depan sudah menghasilkan 17 pelanggaran
 * report-only. Laporannya jadi terlalu berisik untuk dipakai mencari
 * pelanggaran sungguhan, yaitu satu-satunya alasan header ini dikirim, dan
 * Lighthouse ikut menghitungnya sebagai temuan `inspector-issues` di kategori
 * Best Practices.
 *
 * `https://*.a.run.app` entri paling longgar di sini dan disebut dengan sadar:
 * Meta Pixel mengirim event ke host Cloud Run bernomor
 * (`mpc-prod-<n>-<hash>-<region>.a.run.app`) yang diputar sendiri oleh Meta,
 * jadi tidak ada bentuk yang lebih sempit yang tetap benar bulan depan.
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
/**
 * Pembangun parameter Meta CAPI, dimuat GTM sebagai skrip terpisah dari S3.
 *
 * Disebut sendiri karena host-nya tidak berkerabat dengan dua host Meta di
 * atas, jadi tidak ada entri lain yang kebetulan menaunginya.
 *
 * Koreksi atas catatan yang sempat berdiri di sini: baris ini TIDAK menambal
 * pelanggaran CSP apa pun. Versi pertamanya mengklaim begitu, dan itu keliru.
 * Skripnya tidak pernah terblokir, terbukti dari network record audit sebelum
 * dan sesudah baris ini ada: sama-sama status 200, sama-sama 56.908 byte.
 * Wajar, karena kebijakan penuh di atas report-only. URL host ini memang
 * muncul di panel Issues Chrome, tapi sebagai sumber yang TERKAIT pelanggaran
 * lain, bukan sebagai yang dilanggar.
 *
 * Yang benar-benar dilanggar `form-action`, satu-satunya direktif di sini yang
 * ditegakkan, dan pelakunya Meta Pixel yang mengirim form ke www.facebook.com.
 * Lihat catatan di CSP_ENFORCED.
 *
 * Baris ini tetap dipertahankan karena satu alasan yang lebih sederhana:
 * script-src seharusnya menyebutkan skrip yang memang dimuat halaman ini.
 * Kebijakan yang tidak menggambarkan kenyataan tidak bisa dipakai menilai apa
 * pun kalau suatu saat ia ditegakkan.
 */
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
  // testimoni di Transformation, yang baru dimuat setelah tombol play diklik.
  `frame-src 'self' ${MIDTRANS} ${GTM} https://*.doubleclick.net https://www.facebook.com https://maps.google.com https://www.google.com https://www.youtube.com`,
  `form-action 'self' ${MIDTRANS}`,
].join("; ");

/**
 * Bagian yang benar-benar ditegakkan, dikirim berdampingan dengan yang
 * report-only di atas.
 *
 * Hanya memuat tiga direktif yang tidak menyentuh jalur pembayaran sama sekali.
 * Yang membuat kebijakan penuh tidak bisa ditegakkan adalah `frame-src`: Snap
 * melempar pembayaran kartu ke halaman 3DS milik bank penerbit, dan daftar
 * domainnya tidak bisa ditulis di depan. Ketiga direktif ini tidak mengatur
 * frame, skrip, maupun koneksi, jadi tidak ada frame bank yang bisa terblokir
 * karenanya.
 *
 * Justru ketiganya yang disebut catatan di atas sebagai satu-satunya hal yang
 * benar-benar dibeli kebijakan ini: dengan 'unsafe-inline' dan 'unsafe-eval'
 * yang terpaksa ada di script-src, nilai report-only terhadap XSS mendekati
 * nol, sedangkan pembajakan form dan penyuntikan <base> tidak butuh skrip sama
 * sekali dan ditutup di sini.
 *
 * `form-action` menyebut Midtrans karena checkout memang mengirim form ke sana.
 * Form di dalam iframe Snap tidak terpengaruh: dokumennya beda origin, jadi
 * yang berlaku kebijakan Midtrans sendiri, bukan yang ini.
 *
 * Harga yang sedang dibayar direktif ini, diukur 22 September 2026: Meta Pixel
 * mengirim sebagian event lewat form POST ke www.facebook.com/tr/, dan itu
 * BENAR-BENAR diblokir, bukan sekadar dicatat. Delapan kali dalam satu kali
 * muat halaman depan. Beacon GET-nya sendiri tetap lolos (status 200), jadi
 * tidak semua event hilang, tapi berapa yang hilang tidak bisa dijawab dari
 * sisi ini: yang tahu Meta Events Manager.
 *
 * Sengaja tidak ditambal dengan menambahkan www.facebook.com ke daftar ini.
 * Justru direktif inilah yang disebut catatan di atas sebagai satu dari dua
 * hal yang masih punya nilai nyata, dan melonggarkannya demi tag pihak ketiga
 * adalah menukar satu-satunya proteksi yang tersisa dengan kenyamanan
 * pelaporan iklan. Jalan keluar yang tidak menukar apa pun ada di sisi GTM,
 * yaitu memperkecil payload event sampai ia muat di beacon GET. Ciri bahwa
 * situs ini memakai jalur berat itu: parameter `eid` (deduplikasi
 * browser-server CAPI) dan template `tmSimo-GTM-WebTemplate-2.0.8-GA4-fcg`.
 * kalih-signature memakai template yang sama tanpa akhiran GA4-fcg, tidak
 * mengirim `eid`, dan tidak pernah memicu pelanggaran ini.
 */
const CSP_ENFORCED = [
  "base-uri 'self'",
  "object-src 'none'",
  `form-action 'self' ${MIDTRANS}`,
].join("; ");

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
        //
        // HSTS sengaja tanpa `includeSubDomains`: hosting ini cPanel, yang
        // menerbitkan webmail/cpanel/mail di subdomain yang sama dan belum
        // tentu semuanya melayani HTTPS yang sah. Browser mengingat directive
        // itu setahun penuh, jadi salah pasang di sini tidak bisa ditarik
        // dengan deploy berikutnya.
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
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
      // Alias tanpa tanda hubung untuk tautan afiliasi di app/clipper-akademi.
      // Slug resminya bertanda hubung mengikuti path lain di situs ini, tapi
      // yang diketik orang dari caption dan bio hampir selalu dirangkai jadi
      // satu kata. Sementara, sama seperti route tujuannya.
      { source: "/clipperakademi", destination: "/clipper-akademi", permanent: false },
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
