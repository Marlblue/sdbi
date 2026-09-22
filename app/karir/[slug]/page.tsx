import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import StickyHeader from "../../components/StickyHeader";
import Footer from "../../components/Footer";
import FormLamaran from "../../components/FormLamaran";
import LatarHero from "../LatarHero";
import { EMAIL_RESMI } from "../isi";
import { lowongan, lowonganBySlug, masihDibuka } from "../../lib/lowongan";
import { formatTanggalPanjang } from "../../lib/tanggal";

export async function generateStaticParams() {
  // Termasuk posisi yang sudah ditutup, supaya tautan lama tetap punya halaman
  // yang menjelaskan keadaannya, bukan 404 yang terbaca seperti lowongannya
  // tidak pernah ada.
  return lowongan.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = lowonganBySlug(slug);
  if (!item) return {};

  const judul = `${item.posisi} | Karir SDBI`;
  return {
    title: judul,
    description: item.ringkasan,
    alternates: { canonical: `/karir/${item.slug}` },
    // Posisi yang sudah ditutup atau lewat batas lamaran tetap dilayani, tapi
    // tidak perlu bersaing di hasil pencarian dengan yang masih menerima
    // lamaran.
    robots: masihDibuka(item) ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      title: judul,
      description: item.ringkasan,
      url: `https://sekolahdigitalbisnis.com/karir/${item.slug}`,
      type: "website",
      locale: "id_ID",
    },
    twitter: { card: "summary_large_image", title: judul, description: item.ringkasan },
  };
}

/** Kartu isi. Satu bentuk untuk seluruh halaman supaya ritmenya tidak berubah. */
function Kartu({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8">
      <h2 className="text-lg md:text-xl font-bold text-[#0A1E3F] mb-5 pb-3 border-b border-gray-100">
        {judul}
      </h2>
      {children}
    </section>
  );
}

function Daftar({ isi }: { isi: string[] }) {
  return (
    <ul className="space-y-3">
      {isi.map((baris) => (
        <li key={baris} className="flex gap-3 text-[#4B5563] text-sm leading-relaxed">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5821F]" />
          <span>{baris}</span>
        </li>
      ))}
    </ul>
  );
}

function BarisInfo({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-gray-100 last:border-0">
      <dt className="text-xs uppercase tracking-wider text-[#6B7280] shrink-0">{label}</dt>
      <dd className="text-sm font-semibold text-[#0A1E3F] text-right">{nilai}</dd>
    </div>
  );
}

export default async function DetailLowonganPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = lowonganBySlug(slug);
  if (!item) notFound();

  // Satu pemanggilan untuk seluruh halaman, supaya pemberitahuan di atas dan
  // tombol lamar di bawah tidak pernah menjawab berbeda kalau halaman ini
  // kebetulan dirender tepat saat pergantian hari.
  const dibuka = masihDibuka(item);

  return (
    <>
      <StickyHeader />
      <main className="bg-gray-50">
        {/* Hero */}
        <div className="relative isolate bg-[#0A1E3F] pt-12 pb-14 md:pt-14 md:pb-16">
          <LatarHero />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="text-xs text-gray-300 mb-6 flex items-center gap-2 flex-wrap">
              <Link href="/" className="hover:text-[#F5821F] transition-colors">
                Beranda
              </Link>
              <span>/</span>
              <Link href="/karir" className="hover:text-[#F5821F] transition-colors">
                Karir
              </Link>
              <span>/</span>
              <span className="text-white font-medium">{item.posisi}</span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="bg-[#F5821F] text-white text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                    {item.tipe}
                  </span>
                  <span className="bg-white/10 text-white text-xs font-semibold px-3 py-1 rounded-full">
                    {item.divisi}
                  </span>
                  <span className="text-gray-300 text-xs">{item.lokasi}</span>
                </div>

                <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">{item.posisi}</h1>

                <p className="text-gray-300 text-sm">
                  Lamaran dibuka {formatTanggalPanjang(item.diposting)} sampai{" "}
                  {formatTanggalPanjang(item.batasLamaran)}
                </p>
              </div>

              <div className="shrink-0">
                {dibuka ? (
                  <FormLamaran posisiSlug={item.slug} posisi={item.posisi} />
                ) : (
                  <span className="inline-block rounded-full bg-white/10 px-6 py-3 text-sm font-semibold text-gray-300">
                    Lowongan ditutup
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          {!dibuka && (
            <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-6">
              <p className="text-[#0A1E3F] font-bold mb-1">
                {item.ditutup
                  ? "Posisi ini sudah terisi."
                  : `Masa lamaran berakhir ${formatTanggalPanjang(item.batasLamaran)}.`}
              </p>
              <p className="text-[#6B7280] text-sm">
                Lowongan yang masih dibuka ada di{" "}
                <Link href="/karir#lowongan" className="text-[#F5821F] font-semibold hover:underline">
                  daftar lowongan
                </Link>
                .
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Kartu judul="Tentang Posisi">
                <p className="text-[#4B5563] text-sm leading-relaxed">{item.ringkasan}</p>
              </Kartu>

              <Kartu judul="Tanggung Jawab">
                <Daftar isi={item.tanggungJawab} />
              </Kartu>

              <Kartu judul="Kualifikasi">
                <Daftar isi={item.kualifikasi} />
              </Kartu>
            </div>

            {/* Ringkasan yang sama dengan hero, tapi dalam bentuk yang bisa
                dipindai ulang tanpa menggulir balik ke atas. */}
            <aside className="space-y-6 lg:sticky lg:top-36 lg:self-start">
              <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#0A1E3F] mb-2">
                  Ringkasan
                </h2>
                <dl>
                  <BarisInfo label="Tipe" nilai={item.tipe} />
                  <BarisInfo label="Divisi" nilai={item.divisi} />
                  <BarisInfo label="Lokasi" nilai={item.lokasi} />
                  <BarisInfo
                    label="Batas lamaran"
                    nilai={formatTanggalPanjang(item.batasLamaran)}
                  />
                  <BarisInfo
                    label="Status"
                    nilai={
                      <span className={dibuka ? "text-[#F5821F]" : "text-[#6B7280]"}>
                        {dibuka ? "Masih dibuka" : "Ditutup"}
                      </span>
                    }
                  />
                </dl>
              </section>

              {dibuka && (
                <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#0A1E3F] mb-2">
                    Cara Melamar
                  </h2>
                  <p className="text-[#6B7280] text-sm leading-relaxed">
                    Isi formulir lewat tombol di atas. Siapkan tautan CV Anda lebih dulu. Hasil
                    seleksi dikabarkan ke setiap pelamar dalam 2 sampai 3 minggu.
                  </p>
                </section>
              )}

              <section className="rounded-2xl border-2 border-[#F5821F]/30 bg-[#FFF7ED] p-6">
                <p className="text-[#0A1E3F] font-bold text-sm mb-2">Rekrutmen SDBI gratis.</p>
                <p className="text-[#4B5563] text-sm leading-relaxed">
                  Lamaran hanya lewat formulir di halaman ini, dan kami hanya menghubungi dari{" "}
                  <a
                    href={`mailto:${EMAIL_RESMI}`}
                    className="text-[#F5821F] font-semibold hover:underline break-all"
                  >
                    {EMAIL_RESMI}
                  </a>
                  .{" "}
                  <Link
                    href="/karir#waspada-penipuan"
                    className="text-[#F5821F] font-semibold hover:underline"
                  >
                    Kenali cirinya
                  </Link>
                  .
                </p>
              </section>
            </aside>
          </div>

          <div className="mt-10">
            <Link
              href="/karir#lowongan"
              className="text-[#0A1E3F] font-semibold text-sm hover:text-[#F5821F] transition-colors"
            >
              Kembali ke daftar lowongan
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
