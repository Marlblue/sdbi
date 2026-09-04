import Link from "next/link";
import StickyHeader from "./components/StickyHeader";
import Footer from "./components/Footer";

// not-found.js tidak boleh mengekspor `metadata`: judul tab diambil dari root
// layout, dan Next sudah menyuntikkan <meta name="robots" content="noindex">
// sendiri untuk respons berstatus 404.

// Tujuan yang paling sering dicari pengunjung yang tersesat. Sengaja dibatasi
// empat: 404 ini penyelamat traffic, bukan sitemap kedua. Urutannya mengikuti
// menu Navbar supaya tidak ada dua versi "halaman penting" yang saling beda.
const TUJUAN = [
  {
    href: "/layanan",
    label: "Layanan",
    deskripsi: "Pendampingan digital marketing untuk perusahaan dan institusi.",
  },
  {
    href: "/e-course",
    label: "E-Course",
    deskripsi: "Kelas online yang bisa diakses kapan saja setelah pembelian.",
  },
  {
    href: "/blog",
    label: "Artikel",
    deskripsi: "Insight seputar bisnis, branding, dan digital marketing.",
  },
  {
    href: "/hubungi",
    label: "Hubungi Kami",
    deskripsi: "Bicara langsung dengan tim SDBI lewat WhatsApp atau formulir.",
  },
];

export default function NotFound() {
  return (
    <>
      <StickyHeader />
      <main className="bg-white flex-1 flex items-center">
        <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          {/* Garis rambut aksen: satu-satunya elemen berwarna di paruh atas,
              menggantikan ilustrasi supaya halaman ini tidak menambah aset
              gambar baru (dan tidak perlu ikut pnpm images:variants). */}
          <div className="h-px w-16 bg-gradient-to-r from-[#F5821F] to-[#0A1E3F]" />

          <div className="mt-8 flex items-center gap-5 md:gap-6">
            <h1 className="text-5xl md:text-6xl font-[800] text-[#0A1E3F] leading-none tracking-tight tabular-nums">
              404
            </h1>
            {/* Pemisah vertikal, bukan tanda baca: disembunyikan dari pembaca
                layar supaya judul dan kalimatnya tetap terbaca berurutan. */}
            <span aria-hidden="true" className="h-12 w-px bg-gray-200" />
            <p className="text-base md:text-lg text-[#0A1E3F] font-medium leading-snug">
              Halaman ini tidak ditemukan.
            </p>
          </div>

          <p className="mt-6 text-sm md:text-base text-gray-500 leading-relaxed max-w-xl">
            Alamatnya mungkin salah ketik, atau halamannya sudah dipindahkan. Beberapa
            halaman yang paling sering dikunjungi ada di bawah ini.
          </p>

          <nav aria-label="Halaman populer" className="mt-12 border-t border-gray-100">
            {TUJUAN.map((tujuan) => (
              <Link
                key={tujuan.href}
                href={tujuan.href}
                className="group flex items-baseline gap-4 border-b border-gray-100 py-5 transition-colors hover:bg-gray-50/70"
              >
                <span className="w-36 shrink-0 text-sm md:text-base font-semibold text-[#0A1E3F] transition-colors group-hover:text-[#AE5D16]">
                  {tujuan.label}
                </span>
                <span className="flex-1 text-sm text-gray-500">{tujuan.deskripsi}</span>
                {/* Panah murni dekoratif: disembunyikan dengan opacity, bukan
                    dilepas dari layout, supaya ruangnya tetap dipesan dan
                    barisnya tidak bergeser saat kursor masuk. */}
                <svg
                  className="w-4 h-4 shrink-0 self-center text-[#AE5D16] opacity-0 transition-all group-hover:translate-x-1 group-hover:opacity-100"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.5}
                    d="M13 7l5 5m0 0l-5 5m5-5H6"
                  />
                </svg>
              </Link>
            ))}
          </nav>

          <Link
            href="/"
            className="group relative mt-10 inline-flex items-center text-sm font-medium text-[#AE5D16]"
          >
            {/* Panahnya ditumpuk di tepi kiri link, bukan ikut alur teks: saat
                idle teksnya menutupi posisi ini sehingga rata dengan paragraf
                di atasnya, dan saat hover teksnya bergeser ke kanan tepat
                selebar panah, jadi panahnya seolah muncul dari balik teks. */}
            <svg
              className="absolute left-0 w-4 h-4 rotate-180 opacity-0 transition-opacity group-hover:opacity-100"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M13 7l5 5m0 0l-5 5m5-5H6"
              />
            </svg>
            {/* Garis bawah dipasang di sini, bukan di <Link>: transform butuh
                span ini jadi inline-block, dan text-decoration induk tidak
                ikut menghias kotak inline-block. */}
            <span className="inline-block transition-transform underline-offset-4 group-hover:translate-x-5 group-hover:underline">
              Kembali ke beranda
            </span>
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
