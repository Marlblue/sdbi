import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // /akses (materi pembeli), /tiket, dan /sertifikat memakai kode yang tak bisa
        // ditebak, tapi satu tautan yang bocor tidak boleh masuk indeks pencarian: siapa pun
        // bisa membuka materi berbayar atau membaca nama peserta. Sertifikat justru sering
        // dibagikan pemiliknya, jadi halaman lain tidak boleh bisa dirayapi dari situ.
        // /checkin dan /admin layar panitia. /clipper-akademi redirect afiliasi; dirayapi
        // cuma menyerahkan peringkat situs ini ke domain lain (tautannya juga
        // rel="sponsored nofollow").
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
