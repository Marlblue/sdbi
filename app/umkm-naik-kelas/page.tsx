import type { Metadata } from "next";
import Footer from "../components/Footer";
import LipatanHp from "../components/LipatanHp";
import { GAMBAR_BAGIKAN } from "../lib/gambarBagikan";
import {
  KETENTUAN_PAKET,
  KUOTA_UMKM,
  MINIMAL_KONTRAK_BULAN,
  PAKET_REKOMENDASI,
  PAKET_UMKM,
  TABEL_PERBANDINGAN,
  TIM_PENDUKUNG,
  hargaJuta,
  totalProduksi,
  type IdPaket,
  type PaketUmkm,
  type TabelPerbandingan,
} from "../lib/paketUmkm";
import { hrefWhatsappTombol, pesanPaketUmkm } from "../lib/pesanWhatsapp";
import { whatsappHref } from "../lib/support";

const JUDUL = "Paket UMKM Naik Kelas Digital 2027 | SDBI";
const DESKRIPSI =
  "Paket digital marketing bulanan untuk UMKM mulai Rp3,9 juta: website, artikel SEO dan AI SEO, serta konten media sosial, dikerjakan tim SDBI.";

export const metadata: Metadata = {
  alternates: { canonical: "/umkm-naik-kelas" },
  title: JUDUL,
  description: DESKRIPSI,
  openGraph: {
    title: JUDUL,
    description: DESKRIPSI,
    url: "/umkm-naik-kelas",
    images: [GAMBAR_BAGIKAN],
    type: "website",
    locale: "id_ID",
  },
  twitter: {
    card: "summary_large_image",
    images: [GAMBAR_BAGIKAN.url],
    title: JUDUL,
    description: DESKRIPSI,
  },
};

// Di HP hanya kartu yang dipilih yang tampil: empat kartu bertumpuk membuat orang menggulir
// tiga layar sebelum sempat membandingkan. Memakai radio dan :has(), bukan state, supaya
// halaman tetap komponen server dan pilihannya jalan sebelum hidrasi. Kelasnya ditulis utuh
// karena Tailwind tidak menemukan nama kelas yang dirakit.
const TAMPIL_DI_HP: Record<IdPaket, string> = {
  starter: "group-has-[#pilih-starter:checked]/paket:max-md:grid",
  growth: "group-has-[#pilih-growth:checked]/paket:max-md:grid",
  "scale-up": "group-has-[#pilih-scale-up:checked]/paket:max-md:grid",
  enterprise: "group-has-[#pilih-enterprise:checked]/paket:max-md:grid",
};

function PemilihPaket() {
  return (
    <fieldset className="mt-8 md:hidden">
      <legend className="sr-only">Pilih paket yang ditampilkan</legend>
      <div className="grid grid-cols-4 rounded-full bg-gray-100 p-1">
        {PAKET_UMKM.map((paket) => (
          <label
            key={paket.id}
            className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-full text-xs font-semibold text-gray-600 has-checked:bg-white has-checked:text-[#0A1E3F] has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-[#0A1E3F]"
          >
            <input
              type="radio"
              name="paket"
              id={`pilih-${paket.id}`}
              defaultChecked={paket.id === PAKET_REKOMENDASI}
              className="sr-only"
            />
            {paket.nama}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function IkonCentang({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-5 w-5 shrink-0 ${className}`}
    >
      <path d="m4.5 10.5 3.5 3.5 7.5-8" />
    </svg>
  );
}

function KartuPaket({ paket }: { paket: PaketUmkm }) {
  const rekomendasi = paket.id === PAKET_REKOMENDASI;
  const { artikel, reels, feed, carousel } = paket.kuota;

  return (
    // Subgrid menyamakan tinggi tiap baris antar-kartu, supaya keempat tombol tetap sejajar
    // walau slogan salah satu paket patah jadi dua baris.
    <article
      className={`row-span-4 grid grid-rows-subgrid gap-y-0 rounded-3xl border p-6 max-md:hidden ${TAMPIL_DI_HP[paket.id]} ${
        rekomendasi ? "border-[#F5821F] bg-[#FFF7EF]" : "border-gray-200 bg-white"
      }`}
    >
      <div className="flex min-h-8 items-start justify-between gap-2">
        <h2 className="text-2xl font-semibold text-[#0A1E3F]">{paket.nama}</h2>
        {rekomendasi && (
          <span className="mt-1 rounded-full bg-[#F5821F] px-2.5 py-1 text-xs font-semibold text-[#0A1E3F]">
            Rekomendasi
          </span>
        )}
      </div>

      <div className="mt-4">
        {paket.hargaPerBulan === null ? (
          <p className="text-2xl font-semibold leading-10 text-[#0A1E3F]">Diskusi langsung</p>
        ) : (
          <p className="flex items-baseline gap-1 whitespace-nowrap text-[#0A1E3F]">
            <span className="text-lg">Rp</span>
            <span className="text-3xl font-semibold leading-10">{hargaJuta(paket.hargaPerBulan)}</span>
            <span className="text-sm text-gray-600">/bulan</span>
          </p>
        )}
        <p className="mt-4 font-semibold text-[#0A1E3F]">{paket.slogan}</p>
        <p className="mt-1 text-sm text-gray-600">{paket.ringkasan}</p>
      </div>

      <a
        href={whatsappHref(pesanPaketUmkm(paket.nama))}
        target="_blank"
        rel="noopener noreferrer"
        className={`mt-6 flex min-h-12 items-center justify-center self-start rounded-full border border-[#0A1E3F] px-4 text-center text-sm font-semibold transition-colors ${
          rekomendasi
            ? "bg-[#0A1E3F] text-white hover:bg-[#17305A]"
            : "bg-white text-[#0A1E3F] hover:bg-gray-100"
        }`}
      >
        {paket.hargaPerBulan === null ? "Diskusikan kebutuhan" : `Pilih ${paket.nama}`}
      </a>

      <div className="mt-6 text-sm text-gray-800">
        {paket.termasukPaket && (
          <p className="mb-3 font-semibold text-[#0A1E3F]">Semua di {paket.termasukPaket}, dengan:</p>
        )}
        <ul className="space-y-3">
          <li className="flex gap-2.5">
            <IkonCentang className="text-[#AE5D16]" />
            <span>
              <strong className="font-semibold text-[#0A1E3F]">
                {totalProduksi(paket.kuota)} konten per bulan
              </strong>
              : {artikel} artikel, {reels} reels, {feed} feed, {carousel} carousel
            </span>
          </li>
          {paket.fitur.map((fitur) => (
            <li key={fitur} className="flex gap-2.5">
              <IkonCentang className="text-[#AE5D16]" />
              <span>{fitur}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function NilaiSel({ nilai }: { nilai: boolean | number }) {
  if (typeof nilai === "number") return nilai;
  return nilai ? (
    <>
      <IkonCentang className="mx-auto text-[#17833F]" />
      <span className="sr-only">Termasuk</span>
    </>
  ) : (
    <>
      <span aria-hidden="true" className="text-gray-400">
        —
      </span>
      <span className="sr-only">Tidak termasuk</span>
    </>
  );
}

function Tabel({ tabel }: { tabel: TabelPerbandingan }) {
  return (
    <LipatanHp judul={tabel.judul} classIsi="pb-6 md:pb-0">
      {/* Di HP tabelnya digeser mendatar, bukan ditumpuk jadi kartu: gunanya membandingkan
          antar-paket, dan itu hilang kalau kolomnya dipisah. tabIndex supaya bisa digeser
          dengan keyboard. `relative` wajib: teks sr-only di sel berposisi absolut, dan tanpa
          itu ia lolos dari overflow pembungkus ini lalu melebarkan halaman di HP. Lebar minimum tabel sengaja membuat kolom ketiga
          terpotong separuh di HP, tanda bahwa masih ada kolom di kanannya. */}
      <div
        role="region"
        aria-label={tabel.judul}
        tabIndex={0}
        className="relative overflow-x-auto md:mt-4"
      >
        <table className="w-full min-w-[29.5rem] table-fixed border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-10 w-32 border-b border-gray-300 bg-white py-3 pr-3 text-left font-semibold text-gray-600 md:w-[36%]"
              >
                Fasilitas
              </th>
              {PAKET_UMKM.map((paket) => (
                <th
                  key={paket.id}
                  scope="col"
                  className={`border-b border-gray-300 px-2 py-3 text-center font-semibold text-[#0A1E3F] ${
                    paket.id === PAKET_REKOMENDASI ? "rounded-t-xl bg-[#FFF7EF]" : ""
                  }`}
                >
                  {paket.nama}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tabel.baris.map((baris) => (
              <tr key={baris.label} className={baris.tebal ? "font-semibold" : ""}>
                <th
                  scope="row"
                  className={`sticky left-0 z-10 border-b border-gray-200 bg-white py-3 pr-3 text-left text-[#0A1E3F] ${
                    baris.tebal ? "font-semibold" : "font-normal"
                  }`}
                >
                  {baris.label}
                </th>
                {baris.nilai.map((nilai, i) => (
                  <td
                    key={PAKET_UMKM[i].id}
                    className={`border-b border-gray-200 px-2 py-3 text-center tabular-nums text-[#0A1E3F] ${
                      PAKET_UMKM[i].id === PAKET_REKOMENDASI ? "bg-[#FFF7EF]" : ""
                    }`}
                  >
                    <NilaiSel nilai={nilai} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-3xl text-sm text-gray-600">{tabel.catatan}</p>
    </LipatanHp>
  );
}

export default function UmkmNaikKelasPage() {
  return (
    <>
      <main className="bg-white">
        <section className="group/paket mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 md:pb-24 md:pt-16 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-balance text-3xl font-bold text-[#0A1E3F] md:text-5xl md:leading-tight">
              UMKM Naik Kelas Digital 2027
            </h1>
            <p className="mt-4 text-pretty text-gray-600 md:text-lg">
              Seperti punya tim digital marketing sendiri. Pilih paket yang sesuai tahap bisnis Anda,
              lalu lanjutkan obrolannya dengan tim kami di WhatsApp.
            </p>
          </div>

          <PemilihPaket />
          <div className="mt-4 grid gap-x-4 gap-y-6 md:mt-12 md:grid-cols-2 xl:grid-cols-4">
            {PAKET_UMKM.map((paket) => (
              <KartuPaket key={paket.id} paket={paket} />
            ))}
          </div>

          <p className="mt-6 text-center text-sm text-gray-600">
            Kontrak minimal {MINIMAL_KONTRAK_BULAN} bulan untuk semua paket. Program ini dibuka untuk{" "}
            {KUOTA_UMKM} UMKM, gabungan seluruh paket.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 md:pb-24 lg:px-8">
          <h2 className="text-center text-2xl font-bold text-[#0A1E3F] md:text-4xl">
            Bandingkan isi setiap paket
          </h2>
          <div className="mt-6 max-md:divide-y max-md:divide-gray-200 max-md:border-y max-md:border-gray-200 md:mt-10 md:space-y-14 md:text-xl">
            {TABEL_PERBANDINGAN.map((tabel) => (
              <div key={tabel.id}>
                <Tabel tabel={tabel} />
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[#F4F6FA] py-12 md:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-[#0A1E3F] md:text-4xl">
              Tim yang mengerjakan bisnis Anda
            </h2>
            <dl className="mt-6 grid gap-x-12 gap-y-5 md:mt-10 md:grid-cols-2 md:gap-y-8">
              {TIM_PENDUKUNG.map((tim) => (
                <div key={tim.nama}>
                  <dt className="font-semibold md:text-lg text-[#0A1E3F]">{tim.nama}</dt>
                  <dd className="mt-1 max-w-prose text-gray-600 max-md:text-sm md:mt-2">{tim.tugas}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Isinya kewajiban biaya dan kepemilikan domain. Di HP dilipat, tapi tiap judulnya
            tetap tampil supaya orang tahu ada ketentuan itu sebelum memilih paket. */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-24 lg:px-8">
          <h2 className="text-2xl font-bold text-[#0A1E3F] md:text-4xl">Ketentuan kerja sama</h2>
          <div className="mt-6 border-t border-gray-200 md:mt-8">
            {KETENTUAN_PAKET.map((ketentuan) => (
              <div
                key={ketentuan.judul}
                className="border-b border-gray-200 md:grid md:grid-cols-[18rem_1fr] md:gap-8 md:py-5"
              >
                <LipatanHp judul={ketentuan.judul} classIsi="max-w-prose pb-5 text-gray-600 md:pb-0">
                  <p>{ketentuan.isi}</p>
                </LipatanHp>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-gray-200 px-4 py-12 text-center md:py-20">
          <h2 className="text-2xl font-bold text-[#0A1E3F] md:text-4xl">Masih bingung pilih yang mana?</h2>
          <p className="mx-auto mt-3 max-w-xl text-gray-600">
            Ceritakan kondisi bisnis Anda, tim kami bantu pilihkan paketnya.
          </p>
          <a
            href={hrefWhatsappTombol("paket_umkm_bawah")}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full bg-[#17833F] px-8 font-semibold text-white transition-colors hover:bg-[#136B33]"
          >
            Tanya via WhatsApp
          </a>
        </section>
      </main>
      <Footer />
    </>
  );
}
