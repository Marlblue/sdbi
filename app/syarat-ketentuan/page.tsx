import Link from "next/link";
import type { Metadata } from "next";
import StickyHeader from "../components/StickyHeader";
import Footer from "../components/Footer";
import { SUPPORT_WHATSAPP_DISPLAY } from "../lib/support";
import { hrefWhatsappTombol } from "../lib/pesanWhatsapp";

export const metadata: Metadata = {
  alternates: { canonical: "/syarat-ketentuan" },
  title: "Syarat & Ketentuan | Sekolah Digital Bisnis Indonesia (SDBI)",
  description:
    "Syarat dan ketentuan penggunaan layanan Sekolah Digital Bisnis Indonesia (SDBI), termasuk kebijakan pembelian dan pengiriman produk digital.",
  robots: { index: true, follow: true },
};

export default function SyaratKetentuanPage() {
  return (
    <>
      <StickyHeader />
      <main className="bg-white">
        <div className="bg-[#0A1E3F] pt-10 pb-8 md:pt-14 md:pb-10">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="text-xs text-gray-300 mb-6 flex items-center gap-2 flex-wrap">
              <Link href="/" className="hover:text-white transition-colors">
                Beranda
              </Link>
              <span>/</span>
              <span className="text-white">Syarat &amp; Ketentuan</span>
            </nav>
            <h1 className="text-2xl md:text-4xl font-bold text-white leading-snug">
              Syarat &amp; Ketentuan
            </h1>
            <p className="text-xs text-gray-300 uppercase tracking-wider mt-5">
              Berlaku efektif 28 Agustus 2026
            </p>
          </div>
        </div>

        <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="article-content">
            <p>
              Dengan mengakses dan menggunakan situs sekolahdigitalbisnis.com serta melakukan
              pembelian produk digital (e-course, ebook) atau tiket bootcamp/workshop dari
              Sekolah Digital Bisnis Indonesia (&ldquo;SDBI&rdquo;, &ldquo;kami&rdquo;), Anda
              menyetujui syarat dan ketentuan berikut.
            </p>

            <h2>1. Produk yang Kami Jual</h2>
            <p>
              SDBI menjual produk digital berupa video pembelajaran (e-course), ebook, materi
              pelatihan, serta tiket bootcamp/workshop bisnis dan digital marketing. Seluruh
              harga ditampilkan dalam mata uang Rupiah (Rp) dan sudah merupakan harga akhir yang
              dibayarkan &mdash; tidak ada biaya pengiriman fisik karena seluruh produk berbentuk
              digital.
            </p>

            <h2>2. Proses Pemesanan &amp; Pembayaran</h2>
            <p>
              Pemesanan dapat dilakukan tanpa perlu membuat akun (guest checkout) dengan mengisi
              nama, email, dan nomor WhatsApp pada formulir pembelian. Pembayaran diproses secara
              aman melalui payment gateway Midtrans, termasuk melalui Virtual Account BCA. Pesanan
              dianggap sah setelah pembayaran dikonfirmasi berhasil oleh sistem.
            </p>

            <h2 id="pengiriman">3. Kebijakan Pengiriman (Delivery Policy)</h2>
            <p>
              Karena seluruh produk berbentuk digital, pengiriman dilakukan secara instan/otomatis
              setelah pembayaran terkonfirmasi, tanpa jasa kurir maupun biaya ongkos kirim:
            </p>
            <ul>
              <li>
                <strong>E-course &amp; ebook</strong> &mdash; tautan akses materi (Google Drive)
                dikirimkan ke email yang Anda daftarkan segera setelah pembayaran berhasil.
                Notifikasi konfirmasi juga ditampilkan langsung pada halaman status pesanan.
                Materi hanya dapat dibuka menggunakan akun Google dengan email yang sama dengan
                email pembelian.
              </li>
              <li>
                <strong>Tiket bootcamp/workshop</strong> &mdash; tiket elektronik (kode/QR) dikirim
                ke email/WhatsApp pembeli setelah pembayaran berhasil, untuk digunakan saat
                check-in acara.
              </li>
            </ul>
            <p>
              Apabila akses materi atau tiket belum diterima dalam waktu 1x24 jam setelah
              pembayaran berhasil, silakan hubungi kami melalui kontak pada bagian akhir halaman
              ini.
            </p>

            <h2>4. Pembatalan &amp; Pengembalian Dana</h2>
            <p>
              Ketentuan pembatalan dan pengembalian dana diatur secara terpisah pada{" "}
              <Link href="/kebijakan-pengembalian">Kebijakan Pengembalian (Refund Policy)</Link>{" "}
              kami.
            </p>

            <h2>5. Hak Kekayaan Intelektual</h2>
            <p>
              Seluruh materi e-course, ebook, dan konten pelatihan adalah hak cipta SDBI dan/atau
              pemateri terkait. Pembelian memberikan Anda lisensi penggunaan pribadi &mdash; Anda
              tidak diperkenankan menyalin, membagikan, memperjualbelikan kembali, atau
              mendistribusikan materi kepada pihak lain tanpa izin tertulis dari kami.
            </p>

            <h2>6. Perubahan Layanan</h2>
            <p>
              Kami berhak mengubah jadwal, format, atau ketersediaan materi/bootcamp dengan
              pemberitahuan kepada peserta melalui email atau WhatsApp, misalnya karena kondisi di
              luar kendali kami (force majeure).
            </p>

            <h2>7. Perubahan Syarat &amp; Ketentuan</h2>
            <p>
              Kami dapat memperbarui syarat dan ketentuan ini sewaktu-waktu. Versi terbaru akan
              selalu tersedia pada halaman ini beserta tanggal berlaku efektif.
            </p>

            <h2>8. Hubungi Kami</h2>
            <ul>
              <li>WhatsApp: <a href={hrefWhatsappTombol('syarat_ketentuan')} data-wa="syarat_ketentuan" target="_blank" rel="noopener noreferrer">{SUPPORT_WHATSAPP_DISPLAY}</a></li>
              <li>Email: <a href="mailto:sdbiofficial2023@gmail.com">sdbiofficial2023@gmail.com</a></li>
              <li>Alamat: Graha Multipiranti, Jl. Radin Inten II No.2-8, Duren Sawit, Jakarta Timur 13440</li>
            </ul>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
