import Link from "next/link";
import type { Metadata } from "next";
import StickyHeader from "../components/StickyHeader";
import Footer from "../components/Footer";
import { SUPPORT_WHATSAPP_DISPLAY } from "../lib/support";
import { hrefWhatsappTombol } from "../lib/pesanWhatsapp";

export const metadata: Metadata = {
  alternates: { canonical: "/kebijakan-privasi" },
  title: "Kebijakan Privasi | Sekolah Digital Bisnis Indonesia (SDBI)",
  description:
    "Kebijakan privasi Sekolah Digital Bisnis Indonesia (SDBI): informasi yang kami kumpulkan, cara penggunaannya, dan hak Anda atas data pribadi.",
  robots: { index: true, follow: true },
};

export default function KebijakanPrivasiPage() {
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
              <span className="text-white">Kebijakan Privasi</span>
            </nav>
            <h1 className="text-2xl md:text-4xl font-bold text-white leading-snug">
              Kebijakan Privasi
            </h1>
            <p className="text-xs text-gray-300 uppercase tracking-wider mt-5">
              Berlaku efektif 28 Agustus 2026
            </p>
          </div>
        </div>

        <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="article-content">
            <p>
              Sekolah Digital Bisnis Indonesia (&ldquo;SDBI&rdquo;, &ldquo;kami&rdquo;) menghargai
              privasi setiap pengunjung dan pelanggan yang menggunakan situs
              sekolahdigitalbisnis.com beserta layanan e-course, bootcamp, dan konsultasi bisnis
              yang kami sediakan. Kebijakan ini menjelaskan data apa saja yang kami kumpulkan,
              bagaimana data tersebut digunakan, dan hak Anda atasnya.
            </p>

            <h2>1. Informasi yang Kami Kumpulkan</h2>
            <ul>
              <li>
                <strong>Data yang Anda berikan langsung</strong> &mdash; nama lengkap, alamat
                email, dan nomor WhatsApp saat Anda membeli e-course/tiket bootcamp, mengisi
                formulir konsultasi, atau menghubungi kami melalui live chat/WhatsApp.
              </li>
              <li>
                <strong>Data transaksi</strong> &mdash; detail pesanan, nominal pembayaran, dan
                status pembayaran yang diproses melalui payment gateway Midtrans. SDBI tidak
                menyimpan data kartu debit/kredit atau kredensial rekening bank Anda &mdash; data
                tersebut ditangani langsung oleh Midtrans dan bank/penerbit kartu terkait.
              </li>
              <li>
                <strong>Data akses akun Google</strong> &mdash; email akun Google yang Anda
                gunakan untuk mengakses materi e-course, karena materi dibagikan melalui tautan
                Google Drive yang dibatasi hanya untuk email pembeli.
              </li>
              <li>
                <strong>Data teknis</strong> &mdash; alamat IP, jenis perangkat/browser, dan
                halaman yang dikunjungi, yang terekam otomatis untuk keperluan keamanan dan
                analitik situs.
              </li>
            </ul>

            <h2>2. Bagaimana Kami Menggunakan Informasi Anda</h2>
            <ul>
              <li>Memproses pesanan dan mengirimkan akses materi/tiket setelah pembayaran berhasil dikonfirmasi.</li>
              <li>Berkomunikasi dengan Anda terkait status pesanan, dukungan pelanggan, atau perubahan jadwal bootcamp.</li>
              <li>Mengirimkan informasi promosi atau konten edukasi apabila Anda menyetujuinya (misalnya melalui formulir konsultasi).</li>
              <li>Menjaga keamanan situs dan mencegah penyalahgunaan atau transaksi yang mencurigakan.</li>
              <li>Meningkatkan kualitas layanan dan pengalaman pengguna di situs kami.</li>
            </ul>

            <h2>3. Berbagi Data dengan Pihak Ketiga</h2>
            <p>
              Kami tidak menjual atau menyewakan data pribadi Anda kepada pihak lain. Data hanya
              dibagikan kepada pihak ketiga tepercaya sepanjang diperlukan untuk menjalankan
              layanan, yaitu:
            </p>
            <ul>
              <li><strong>Midtrans</strong> &mdash; sebagai penyedia payment gateway untuk memproses pembayaran (termasuk Virtual Account BCA).</li>
              <li><strong>Google</strong> &mdash; untuk pembagian akses materi e-course melalui Google Drive.</li>
              <li><strong>Penyedia hosting &amp; basis data</strong> &mdash; untuk menyimpan data pesanan secara aman.</li>
            </ul>
            <p>Kami dapat mengungkapkan data apabila diwajibkan oleh hukum atau permintaan resmi dari otoritas yang berwenang.</p>

            <h2>4. Penyimpanan &amp; Keamanan Data</h2>
            <p>
              Seluruh komunikasi antara perangkat Anda dan situs kami dienkripsi menggunakan
              HTTPS/SSL. Data pesanan disimpan pada basis data dengan akses terbatas hanya untuk
              tim yang membutuhkan guna memproses pesanan Anda.
            </p>

            <h2>5. Hak Anda</h2>
            <p>Anda berhak untuk:</p>
            <ul>
              <li>Meminta salinan data pribadi yang kami simpan tentang Anda.</li>
              <li>Meminta koreksi apabila data yang kami simpan tidak akurat.</li>
              <li>Meminta penghapusan data pribadi Anda, kecuali data yang wajib kami simpan untuk kepentingan pembukuan/perpajakan.</li>
              <li>Menarik persetujuan atas komunikasi pemasaran kapan saja.</li>
            </ul>
            <p>
              Untuk menggunakan hak-hak tersebut, silakan hubungi kami melalui kontak pada bagian
              akhir halaman ini.
            </p>

            <h2>6. Cookies</h2>
            <p>
              Situs kami dapat menggunakan cookies untuk mengingat preferensi Anda dan menganalisis
              lalu lintas situs. Anda dapat menonaktifkan cookies melalui pengaturan browser,
              namun beberapa fitur situs mungkin tidak berfungsi optimal.
            </p>

            <h2>7. Perubahan Kebijakan</h2>
            <p>
              Kami dapat memperbarui kebijakan privasi ini dari waktu ke waktu. Perubahan akan
              diumumkan melalui halaman ini beserta tanggal berlaku efektif yang diperbarui.
            </p>

            <h2>8. Hubungi Kami</h2>
            <p>
              Pertanyaan mengenai kebijakan privasi ini dapat disampaikan melalui:
            </p>
            <ul>
              <li>WhatsApp: <a href={hrefWhatsappTombol('kebijakan_privasi')} data-wa="kebijakan_privasi" target="_blank" rel="noopener noreferrer">{SUPPORT_WHATSAPP_DISPLAY}</a></li>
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
