import Link from "next/link";
import type { Metadata } from "next";
import StickyHeader from "../components/StickyHeader";
import Footer from "../components/Footer";
import AnimateOnScroll from "../components/AnimateOnScroll";
import LatarHero from "./LatarHero";
import { EMAIL_RESMI, jalurKarir, yangDidapat, ciriPenipuan } from "./isi";
import { lowonganTerbuka } from "../lib/lowongan";
import { formatTanggalPanjang } from "../lib/tanggal";

const JUDUL = "Karir | Sekolah Digital Bisnis Indonesia (SDBI)";
const DESKRIPSI =
  "Program karir dan lowongan kerja di Sekolah Digital Bisnis Indonesia (SDBI), lengkap dengan kanal rekrutmen resmi dan cara mengenali penipuan yang mengatasnamakan SDBI.";

export const metadata: Metadata = {
  alternates: { canonical: "/karir" },
  title: JUDUL,
  description: DESKRIPSI,
  openGraph: {
    title: JUDUL,
    description: DESKRIPSI,
    url: "https://sekolahdigitalbisnis.com/karir",
    type: "website",
    locale: "id_ID",
  },
  twitter: { card: "summary_large_image", title: JUDUL, description: DESKRIPSI },
};

export default function KarirPage() {
  const lowongan = lowonganTerbuka();

  return (
    <>
      <StickyHeader />
      <main className="bg-white">
        {/* Hero */}
        <div className="relative isolate bg-[#0A1E3F] pt-14 pb-16 md:pt-16 md:pb-20">
          <LatarHero />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="text-xs text-gray-300 mb-8 flex items-center gap-2 flex-wrap">
              <Link href="/" className="hover:text-[#F5821F] transition-colors">
                Beranda
              </Link>
              <span>/</span>
              <span className="text-white font-medium">Karir</span>
            </nav>

            <AnimateOnScroll animation="fade-in-up" duration={700} className="max-w-2xl">
              <h1 className="text-3xl md:text-5xl font-bold text-white mb-4">
                Karir di <span className="text-[#F5821F]">SDBI</span>
              </h1>
              <p className="text-gray-300 text-sm md:text-base">
                Untuk yang senang belajar cepat dan ingin hasil kerjanya terukur. Seluruh proses
                rekrutmen kami gratis.
              </p>
            </AnimateOnScroll>
          </div>
        </div>

        {/* Program karir */}
        <section className="py-14 md:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <AnimateOnScroll animation="fade-in-up" duration={600} className="mb-8">
              <h2 className="text-2xl md:text-3xl font-bold text-[#0A1E3F]">Program Karir</h2>
            </AnimateOnScroll>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {jalurKarir.map((jalur, index) => (
                <AnimateOnScroll
                  key={jalur.nama}
                  animation="fade-in-up"
                  delay={index * 120}
                  duration={600}
                  className="h-full"
                >
                  <div className="h-full bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-6">
                    <span className="block h-1 w-10 rounded-full bg-[#F5821F] mb-4" />
                    <h3 className="text-lg font-bold text-[#0A1E3F] mb-2">{jalur.nama}</h3>
                    <p className="text-[#6B7280] text-sm leading-relaxed">{jalur.ringkas}</p>
                  </div>
                </AnimateOnScroll>
              ))}
            </div>

            <AnimateOnScroll animation="fade-in-up" delay={200} duration={600}>
              <div className="relative isolate overflow-hidden mt-6 bg-[#0A1E3F] rounded-2xl p-8 md:p-10">
                <LatarHero />
                <div className="relative">
                  <h3 className="text-lg md:text-xl font-bold text-white mb-5">
                    Yang Anda dapatkan
                  </h3>
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                    {yangDidapat.map((item) => (
                      <li key={item} className="flex gap-3 text-gray-300 text-sm leading-relaxed">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5821F]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </AnimateOnScroll>
          </div>
        </section>

        {/* Lowongan */}
        <section
          id="lowongan"
          className="py-14 md:py-20 bg-gray-50 scroll-mt-[100px] md:scroll-mt-[120px] lg:scroll-mt-[132px]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <AnimateOnScroll animation="fade-in-up" duration={600} className="mb-8">
              <h2 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-2">
                Lowongan Terbuka
              </h2>
              <p className="text-[#6B7280] text-sm">
                Lowongan yang tidak tercantum di sini bukan lowongan SDBI.
              </p>
            </AnimateOnScroll>

            {lowongan.length === 0 ? (
              <AnimateOnScroll animation="fade-in-up" duration={600}>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 md:p-10 text-center">
                  <p className="text-[#0A1E3F] font-semibold mb-2">
                    Belum ada lowongan yang dibuka saat ini.
                  </p>
                  <p className="text-[#6B7280] text-sm leading-relaxed max-w-lg mx-auto">
                    Kirim lamaran terbuka ke{" "}
                    <a
                      href={`mailto:${EMAIL_RESMI}`}
                      className="text-[#F5821F] font-semibold hover:underline"
                    >
                      {EMAIL_RESMI}
                    </a>
                    , kami hubungi begitu ada posisi yang cocok.
                  </p>
                </div>
              </AnimateOnScroll>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {lowongan.map((item, index) => (
                  <AnimateOnScroll
                    key={item.slug}
                    animation="fade-in-up"
                    delay={index * 100}
                    duration={600}
                    className="h-full"
                  >
                    {/* Seluruh kartu jadi satu tautan, bukan kartu berisi tombol:
                        dengan tiga kolom, area klik sebesar kartu jauh lebih
                        mudah dikenai di layar sentuh daripada tombol kecil. */}
                    <Link
                      href={`/karir/${item.slug}`}
                      className="group h-full flex flex-col bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:border-[#F5821F]/40 transition-all duration-300 p-6"
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-4">
                        <span className="bg-[#F5821F]/10 text-[#F5821F] text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                          {item.tipe}
                        </span>
                        <span className="bg-[#0A1E3F]/5 text-[#0A1E3F] text-xs font-semibold px-3 py-1 rounded-full">
                          {item.divisi}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-[#0A1E3F] mb-2 group-hover:text-[#F5821F] transition-colors">
                        {item.posisi}
                      </h3>
                      <p className="text-[#6B7280] text-sm leading-relaxed grow">{item.ringkasan}</p>

                      <div className="mt-6 pt-4 border-t border-gray-100 space-y-1">
                        <p className="text-[#0A1E3F] text-xs font-semibold">
                          Ditutup {formatTanggalPanjang(item.batasLamaran)}
                        </p>
                        <p className="text-[#6B7280] text-xs">{item.lokasi}</p>
                      </div>
                    </Link>
                  </AnimateOnScroll>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Waspada penipuan */}
        <section
          id="waspada-penipuan"
          className="py-14 md:py-20 scroll-mt-[100px] md:scroll-mt-[120px] lg:scroll-mt-[132px]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <AnimateOnScroll animation="fade-in-up" duration={600}>
              <div className="rounded-2xl border-2 border-[#F5821F]/30 bg-[#FFF7ED] p-6 md:p-10">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#F5821F] mb-3">
                      Peringatan Resmi
                    </p>
                    <h2 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">
                      Waspada Penipuan Rekrutmen
                    </h2>
                    <p className="text-[#0A1E3F] font-bold text-base leading-relaxed mb-4">
                      Rekrutmen SDBI tidak dipungut biaya sepeser pun, dan kami tidak bekerja sama
                      dengan agen mana pun yang meminta pembayaran dari pelamar.
                    </p>
                    <p className="text-[#4B5563] text-sm leading-relaxed">
                      Hanya dua kanal yang resmi: halaman ini, dan email{" "}
                      <a
                        href={`mailto:${EMAIL_RESMI}`}
                        className="text-[#F5821F] font-semibold hover:underline"
                      >
                        {EMAIL_RESMI}
                      </a>
                      . Lamaran hanya diterima lewat formulir pada halaman lowongannya. Ragu dengan
                      sebuah tawaran? Tanyakan ke alamat itu sebelum mengirim apa pun.
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#F5821F]/20 p-6">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[#0A1E3F] mb-4">
                      Tanda lowongan palsu
                    </h3>
                    <ul className="space-y-3">
                      {ciriPenipuan.map((ciri) => (
                        <li
                          key={ciri}
                          className="flex gap-3 text-[#4B5563] text-sm leading-relaxed"
                        >
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5821F]" />
                          <span>{ciri}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </AnimateOnScroll>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
