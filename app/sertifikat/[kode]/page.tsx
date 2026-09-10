import type { Metadata } from 'next';
import Link from 'next/link';
import { Montserrat } from 'next/font/google';
import QRCode from 'qrcode';
import StickyHeader from '../../components/StickyHeader';
import Footer from '../../components/Footer';
import PrintInvoiceButton from '../../components/PrintInvoiceButton';
import BootcampCertificate from '../../components/BootcampCertificate';
import { BOOTCAMP_EVENT } from '../../lib/bootcampEvent';
import { certificateUrl, normalizeCertificateCode } from '../../lib/bootcampCertificate';
import { getRegistrantByCertificateCode, type Registrant } from '../../lib/bootcampSheet';
import { courses } from '../../lib/courses';

const montserrat = Montserrat({ weight: ['400', '600', '700'], subsets: ['latin'] });

// Halaman ini menyebut nama seseorang. Header robots inilah yang benar-benar
// dipatuhi mesin pencari kalau tautannya dibagikan ke media sosial: robots.txt
// sifatnya cuma anjuran.
export const metadata: Metadata = {
  title: 'E-Sertifikat Bootcamp - Sekolah Digital Bisnis Indonesia',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

const WHATSAPP_ADMIN_HREF = `https://wa.me/${BOOTCAMP_EVENT.whatsappSertifikat}?text=${encodeURIComponent(
  'Halo, saya butuh bantuan terkait e-sertifikat bootcamp saya.'
)}`;

export default async function SertifikatPage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const code = normalizeCertificateCode(kode);

  let registrant: Registrant | null = null;
  let lookupFailed = false;

  if (code) {
    try {
      registrant = await getRegistrantByCertificateCode(code);
    } catch (err) {
      // Sheet tidak terbaca (kuota, izin dicabut, env kosong) bukan berarti
      // sertifikatnya tidak ada, dan itu dua pesan yang sangat berbeda buat peserta.
      console.error('Gagal membaca sheet sertifikat bootcamp:', err);
      lookupFailed = true;
    }
  }

  const valid = Boolean(code && registrant?.nomorSertifikat);
  const hadiah = courses.filter((kelas) => kelas.bootcampGift);
  const qrSvg = valid
    ? await QRCode.toString(certificateUrl(code as string), {
      type: 'svg',
      margin: 0,
      errorCorrectionLevel: 'M',
      color: { dark: '#01072b', light: '#ffffff' },
    })
    : null;

  return (
    <>
      <div className="print:hidden">
        <StickyHeader />
      </div>
      {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        rel="stylesheet"
      />
      <style>{`
        .material-symbols-outlined { font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; }
      `}</style>

      <main
        className={`${montserrat.className} bg-[#f8f9ff] print:bg-white text-[#0b1c30] min-h-screen print:min-h-0`}
      >
        <div className="max-w-5xl mx-auto px-4 md:px-8 pt-32 md:pt-40 pb-20 print:p-0 print:max-w-none">
          {valid && registrant ? (
            <>
              {/* Lembarnya dimuat utuh selebar layar, tidak lagi dipaksa 560px
                  dan digulir ke samping.
                  Menggulir memang membuat teksnya lebih besar, tapi yang
                  pertama terlihat peserta adalah sertifikat yang terpotong di
                  tepi kanan tanpa tanda apa pun bahwa ada sisanya, dan yang
                  mereka cari di layar cuma memastikan namanya benar. Teks
                  selengkapnya ada di PDF, yang memang untuk itu. */}
              <div className="print:overflow-visible">
                <BootcampCertificate
                  nama={registrant.nama}
                  nomor={registrant.nomorSertifikat}
                  qrSvg={qrSvg as string}
                />
              </div>

              <p className="mt-4 text-sm leading-5 text-[#46464e] text-center md:hidden print:hidden">
                Unduh PDF-nya di bawah untuk melihat sertifikat dalam ukuran penuh.
              </p>

              <div className="mt-6 max-w-md mx-auto flex flex-col gap-3 print:hidden">
                <PrintInvoiceButton label="Simpan / Cetak Sertifikat (PDF)" />
                {/* Aturan @page di lembarnya sudah meminta A4 mendatar, dan
                    Chrome desktop menurutinya. Dialog cetak Android tidak: dia
                    memakai setelan sistem (biasanya Letter tegak) sehingga
                    sertifikatnya diciutkan ke lebar kertas dan menyisakan
                    setengah halaman kosong di bawah. CSS tidak bisa memaksa
                    pemilih kertas itu, jadi yang bisa dilakukan halaman ini
                    cuma memberi tahu di mana menggantinya. */}
                <p className="text-xs leading-5 text-[#46464e] text-center md:hidden print:hidden">
                  Kalau di menu cetak HP kertasnya masih <strong>Letter</strong> atau tegak, ubah ke{' '}
                  <strong>ISO A4</strong> dan <strong>Landscape</strong> supaya sertifikatnya memenuhi
                  halaman.
                </p>
                <a
                  href={WHATSAPP_ADMIN_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full text-center text-sm leading-5 text-[#46464e] underline underline-offset-4 hover:text-[#01072b] transition-colors py-2"
                >
                  Ada kendala dengan sertifikat ini? Hubungi panitia
                </a>
              </div>

              {/* Daftarnya dibaca dari katalog, bukan diketik ulang di sini.
                  Kalau nanti ada materi yang ditambahkan atau dicabut dari
                  hadiah bootcamp, halaman ini ikut tanpa disentuh, dan tidak
                  bisa menjanjikan sesuatu yang sudah tidak ditandai sebagai
                  hadiah di katalog. */}
              {hadiah.length > 0 && (
                <section className="mt-14 max-w-3xl mx-auto print:hidden">
                  <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm px-6 md:px-8 py-8">
                    <span className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                      Hadiah Bootcamp
                    </span>
                    <h2 className="text-xl md:text-2xl leading-8 font-bold text-[#01072b] mt-2 mb-3">
                      Anda juga berhak atas {hadiah.length} materi ini
                    </h2>
                    <p className="text-base leading-6 text-[#46464e] mb-6">
                      Selain mendapatkan <strong>Sertifikat Exclusive Bootcamp AI SEO &amp; Digital Marketing</strong>, Anda juga berkesempatan mendapatkan <strong>hadiah eksklusif senilai Rp1.250.000</strong>.
                      <br /><br />
                      Untuk menukarkannya, siapkan <strong>empat digit terakhir nomor WhatsApp</strong> yang Anda isi saat mendaftar bootcamp, dan <strong>email Google</strong> yang akan dipakai membuka materinya.
                      <br /><br />
                      <strong>Tukarkan sekarang dan klaim hadiah GRATIS!</strong>
                    </p>

                    <ul className="flex flex-col gap-3">
                      {hadiah.map((kelas) => (
                        <li key={kelas.slug}>
                          {/* Di ponsel judul ditumpuk di atas "Tukarkan", bukan
                              disandingkan: berdampingan, judul sepanjang "3 Ebook
                              Praktis untuk Membangun Bisnis & Meningkatkan
                              Penjualan" cuma kebagian setengah lebar layar dan
                              pecah jadi enam baris. */}
                          <Link
                            href={`/e-course/${kelas.slug}?klaim=${encodeURIComponent(code as string)}`}
                            className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 rounded-xl border border-[#01072b]/10 px-5 py-4 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors group"
                          >
                            <span className="sm:flex-grow">
                              <span className="block font-bold text-[#01072b] leading-snug">
                                {kelas.title}
                              </span>
                              <span className="block text-sm text-[#46464e] mt-0.5">
                                {kelas.isEbook
                                  ? `${kelas.modules.length} Ebook PDF`
                                  : `${kelas.modules.length} Video · ${kelas.durationHours} Jam`}
                              </span>
                            </span>
                            <span className="shrink-0 text-sm font-bold text-emerald-700 sm:group-hover:translate-x-0.5 transition-transform">
                              Tukarkan →
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>

                    {/* Kodenya tetap ditulis apa adanya: sebagian orang membuka
                        halaman kelasnya sendiri lewat menu, bukan lewat tautan
                        di atas, dan di situ formulirnya kosong. */}
                    <p className="text-sm leading-5 text-[#46464e] mt-6">
                      Nomor sertifikat Anda:{' '}
                      <strong className="text-[#01072b] font-mono tracking-wide select-all">
                        {code}
                      </strong>
                    </p>
                  </div>
                </section>
              )}
            </>
          ) : (
            <FailureCard lookupFailed={lookupFailed} />
          )}
        </div>
      </main>

      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}

function FailureCard({ lookupFailed }: { lookupFailed: boolean }) {
  const { icon, title, body } = lookupFailed
    ? {
      icon: 'cloud_off',
      title: 'Sertifikat Belum Bisa Ditampilkan',
      body: 'Kami sedang tidak bisa membaca data peserta. Sertifikat Anda tidak hilang. Silakan muat ulang halaman ini beberapa saat lagi, atau hubungi panitia.',
    }
    : {
      icon: 'workspace_premium',
      title: 'Sertifikat Tidak Ditemukan',
      body: 'Kode pada tautan ini tidak cocok dengan sertifikat mana pun. Pastikan Anda membuka tautan terbaru yang dikirim panitia lewat WhatsApp, atau hubungi kami untuk dibantu.',
    };

  return (
    <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm px-6 md:px-10 py-12 text-center max-w-xl mx-auto">
      <span className="material-symbols-outlined text-[#46464e] text-5xl mb-4 block">{icon}</span>
      <h1 className="text-xl md:text-2xl leading-8 font-bold text-[#01072b] mb-3">{title}</h1>
      <p className="text-base leading-6 text-[#46464e] mb-8">{body}</p>
      <Link
        href={WHATSAPP_ADMIN_HREF}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block bg-[#01072b] text-white px-7 py-3.5 rounded-lg font-semibold hover:bg-[#01072b]/90 transition-colors"
      >
        Hubungi Panitia via WhatsApp
      </Link>
    </div>
  );
}
