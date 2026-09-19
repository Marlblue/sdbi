import Link from "next/link";
import type { Metadata } from "next";
import StickyHeader from "../components/StickyHeader";
import Footer from "../components/Footer";
import { SUPPORT_WHATSAPP_DISPLAY } from "../lib/support";
import { hrefWhatsappTombol } from "../lib/pesanWhatsapp";

export const metadata: Metadata = {
  alternates: { canonical: "/kebijakan-pengembalian" },
  title: "Kebijakan Pengembalian | Sekolah Digital Bisnis Indonesia (SDBI)",
  description:
    "Kebijakan pengembalian dana (refund) untuk pembelian e-course, ebook, dan tiket bootcamp di Sekolah Digital Bisnis Indonesia (SDBI).",
  robots: { index: true, follow: true },
};

export default function KebijakanPengembalianPage() {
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
              <span className="text-white">Kebijakan Pengembalian</span>
            </nav>
            <h1 className="text-2xl md:text-4xl font-bold text-white leading-snug">
              Kebijakan Pengembalian (Refund)
            </h1>
            <p className="text-xs text-gray-300 uppercase tracking-wider mt-5">
              Berlaku efektif 28 Agustus 2026
            </p>
          </div>
        </div>

        <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="article-content">
            <p>
              Kebijakan ini menjelaskan ketentuan pengembalian dana (refund) atas pembelian produk
              digital (e-course, ebook) maupun tiket bootcamp/workshop dari Sekolah Digital Bisnis
              Indonesia (&ldquo;SDBI&rdquo;, &ldquo;kami&rdquo;) melalui situs
              sekolahdigitalbisnis.com.
            </p>

            <h2>1. Pembayaran Gagal atau Belum Terkonfirmasi</h2>
            <p>
              Jika pembayaran Anda gagal, kedaluwarsa, atau tidak berhasil diproses, tidak ada
              biaya yang ditagihkan dan Anda dapat melakukan pemesanan ulang kapan saja tanpa
              biaya tambahan.
            </p>

            <h2>2. Produk Digital (E-course &amp; Ebook)</h2>
            <p>
              Yang Anda beli adalah akses baca ke materi di Google Drive, bukan berkas yang
              dikirimkan kepada Anda. Akses diberikan ke akun Google dengan email yang Anda
              daftarkan segera setelah pembayaran berhasil, dan materinya dibuka secara online:
              tidak dapat diunduh maupun dicetak, dan berlaku selama masa akses berjalan.
            </p>
            <p>
              Karena akses itu diberikan seketika dan materinya sudah dapat dibaca sejak saat itu,
              pembelian e-course dan ebook <strong>tidak dapat dibatalkan atau dikembalikan
              dananya</strong> setelah akses diberikan dan/atau materinya dibuka, kecuali pada
              kondisi berikut:
            </p>
            <ul>
              <li>Materi yang diterima tidak sesuai dengan deskripsi produk pada halaman pembelian.</li>
              <li>Terjadi kegagalan teknis dari pihak kami sehingga akses materi tidak dapat diberikan sama sekali dalam waktu 3x24 jam setelah pembayaran berhasil dan telah dikonfirmasi ke tim kami.</li>
              <li>Terjadi pembayaran ganda (double payment) untuk satu pesanan yang sama.</li>
            </ul>
            <p>
              Pengajuan pada kondisi di atas dapat dilakukan paling lambat 7 hari kalender sejak
              tanggal pembayaran, disertai bukti pembayaran dan penjelasan kendala yang dialami.
            </p>

            <h2>3. Tiket Bootcamp/Workshop</h2>
            <ul>
              <li>Pembatalan oleh peserta paling lambat 7 hari kalender sebelum tanggal acara akan dikembalikan 100% dari nilai pembayaran.</li>
              <li>Pembatalan oleh peserta kurang dari 7 hari kalender sebelum acara tidak dapat dikembalikan dananya, namun tiket dapat dipindahtangankan kepada peserta lain dengan pemberitahuan kepada tim kami terlebih dahulu.</li>
              <li>Apabila acara dibatalkan atau ditunda oleh pihak SDBI, peserta berhak memilih antara pengembalian dana 100% atau penjadwalan ulang ke sesi berikutnya.</li>
            </ul>

            <h2>4. Proses Pengajuan Refund</h2>
            <p>Untuk mengajukan pengembalian dana, silakan hubungi kami melalui WhatsApp atau email dengan menyertakan:</p>
            <ul>
              <li>Nama lengkap dan email yang digunakan saat pemesanan.</li>
              <li>Nomor/ID pesanan atau bukti pembayaran.</li>
              <li>Alasan pengajuan refund.</li>
            </ul>
            <p>
              Pengajuan yang memenuhi syarat akan diproses dan dana dikembalikan ke rekening/metode
              pembayaran asal dalam waktu 7&ndash;14 hari kerja setelah pengajuan disetujui.
            </p>

            <h2>5. Perubahan Kebijakan</h2>
            <p>
              Kami dapat memperbarui kebijakan pengembalian ini dari waktu ke waktu. Versi yang
              berlaku adalah versi yang tampil pada halaman ini beserta tanggal efektifnya.
            </p>

            <h2>6. Hubungi Kami</h2>
            <ul>
              <li>WhatsApp: <a href={hrefWhatsappTombol('kebijakan_pengembalian')} data-wa="kebijakan_pengembalian" target="_blank" rel="noopener noreferrer">{SUPPORT_WHATSAPP_DISPLAY}</a></li>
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
