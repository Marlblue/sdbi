import Image from 'next/image';
import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import StickyHeader from '../components/StickyHeader';
import Footer from '../components/Footer';
import BootcampForm from '../components/BootcampForm';

const montserrat = Montserrat({
  weight: ['400', '600', '700'],
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Bootcamp Digital Marketing & Business Growth | Sekolah Digital Bisnis Indonesia',
  description: 'Agar Brand Anda Lebih Mudah Ditemukan & Direkomendasikan oleh AI',
  openGraph: {
    title: 'Bootcamp Digital Marketing & Business Growth',
    description: 'Agar Brand Anda Lebih Mudah Ditemukan & Direkomendasikan oleh AI',
    url: 'https://sekolahdigitalbisnis.com/bootcamp',
    type: 'website',
    locale: 'id_ID',
  },
};

const IMG = {
  sdbiLogo:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDGDQqEvJdF2TvtVM-qAosspQwPsPHLmyd80dQbjBdpF7yFmYjAGE6oHKX8BgoA825JlelO4UY-TjoeQA_2uGA117VjKgwqSIs4L2i4pCDajB3oEdGMlM0fLe1xYwmJc2M3621Y-2FDDslaQojh8H9GGd22_wuSSo9ybe1dq-gkk73DtyDSAeCAK-RFZUYmaiidktRoeEx4t--PSTde7Dt_eEu4SsVZPu5NDLmQtHAraS6MhlBWuHpPOGlE8TKacycP8UEFjsSDhgDUSw',
  sdbiLogoAlt:
    'https://lh3.googleusercontent.com/aida/AP1WRLuqTB67MNz9c1aCrUdMrBs0vC0eYuw9WP2bhmMy6waz5IjA_PisTxZpBawZG9WAtbAXizL-HME6-Yt7sZxa67yw24_5rXz6XXh_tpyepnFF6eOqOLKRRYvo9e-o16uLV5zuTH4DJm1qtufcux3winuzpGINdHHySOe0rXxKj2qg2NsVmpdxtwh8AxZURuzTMj-NNnkqzQHcX1YDSoX0T2KfYBheT-1TaoMBrVYvA4gyUEHwIzhEXW45RH8',
  workshopDesktop:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCu7RDeiLaULbSVJW2HIXOuUYgz6_FUN9aneJFeNJ_G62lFWLFXaOdxZ2kkHvELe7V7qLuBBls63zm4wpoaRtt0JO-mbW3TJ7UaEhBKFRLs8_jGvqN_BBWh99NQW8F9_Xun1IuP6-q1X5NTuesYU9MJhFnvnoZRn9hD7wYcNvQG_UjMP7c6LOxyHoZnH_9HSh1M5mzI01TJT25hZ8Qy6_TDluw6L0qgOI8hOeacY6tOABkG9e2HzZpG',
  workshopMobile:
    'https://lh3.googleusercontent.com/aida/AP1WRLs1-qGzhdNsK9t75G-a4svWHlYFtnRrawsXzfT-c1DFnFJaeZMI70AXWkXT9LsyECR4hObDdAGo7B5ZIswLuIXfji4PqKpVoe_k8Qmw4QN3n3ay_7Bc1kUMx5lI8cbXxbuVd2iviIzxDGToxeT5TMsTCOTla1KhzKDhjGTXg3qV7b2N44itMW7igAKlswA51ryJXlaeoWzll2SAjQis_NNdRnlrzA8CIwPaiBYRhVqa9K1N19umhNP_xQ',
  ustadzDesktop:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDkYvDxWeHstC4SIukQAU24e6gcfjKZtuD_EbZC1HsfEOHtBfx4UvutOHCeswyp6BxyaEfp4R5CgHlYvClCW4Ym9-wlt-aaI8jIpeaIsdQ7xvcUsf8HggWVWjd98AT8UU8lr5p6BBpmCjuNCEMhQ5h987bFzm5Rltnd7Pg1DlRnJYf_eAcuhUNG1xyjCWUrVdO7hVojwDMHMsvmgA5qCmJJoX_t64o3bawPmzJUAj3iM_hQYTER6SXl',
  ustadzMobile:
    'https://lh3.googleusercontent.com/aida/AP1WRLsw0rwtVypB6aUsnpcboX-rPCB-BxVSrfnnYjs4khDABjL2BASty89qn05YrT4cJ8nZRprCceNSLTuslT_kmLfjPQXqS2XlB0CpR4iEKG8QCAfgRwlrDyVFJ2t8XWy2R_3zvE_OUhFSjGGyQ958kgGnep1i7cYyEw5ZgNDEkWab2iZ-W58u4_TmH-yG1qSOc0rKxD2A1opg6Vfsn5qzQWQRhL_H66GJF3jLpGXb_k6KPZ0T8BtVoMwavlU',
  yosoDesktop:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCfo_R-Cv5JFI6-BqV4oY3tIPWz2ycqU5FFRgW3Syjk9YMxHlwdm0QyJWHXSF8NtibM_6FqQWPQnhcF1elaxnfGAeYFYzVjr-CCtEXyESgfQB83-cvI5utH5Emomoj0qcq5q1q4SOuqaME_Z7OLc12SmPxx9ZG5BD6tc0IUYC3F6Dlk2z84xzajKz8XaASrLQi-Vawo2z-TTzuLhkKFjjso0sw5s1qCZoFDmFkT8FXwdnHTri7MUCGv',
  yosoMobile:
    'https://lh3.googleusercontent.com/aida/AP1WRLsO1_7P5wAF8imLEY2yeR_hJeQlc5fS283Ean6eTcK5aPM3WU_NMLd0fcXdNQOCyjq0Vby7UmSlfY2viYbm3gSkfVzJDS9STClFCrezwaoWAqlcrqLfAxnt_yUNR7p2lq3lkU6nf5ZUYTW6JsfDDWBxueWIiogw8EOlY1ZlX0twqbEkX3BNLN7G78NEipD9m9eifTyuXuYyXTScz7s9wy8d7LipFKjTiYz54r4BfR3qzVOFB1N0w1Jrzxw',
};

const infoCards = [
  { icon: 'calendar_today', label: 'Tanggal', value: '25 Agustus 2026' },
  { icon: 'location_on', label: 'Lokasi', value: 'Hotel Malaka' },
  { icon: 'schedule', label: 'Waktu', value: '09.00 - 15.00' },
  { icon: 'groups', label: 'Kuota', value: '30 Peserta' },
];

const mobileBenefits = [
  '10 Video E-Course',
  '3 E-Book Eksklusif',
  'Modul Belajar',
  '2x Coffee Break',
  '1x Makan Siang',
  'Networking Session',
];

const supportedBy = [
  { alt: 'LAZ Rabbani', src: IMG.sdbiLogoAlt },
  { alt: 'Paketin Cargo', src: IMG.sdbiLogoAlt },
  { alt: 'SDBI Logo', src: IMG.sdbiLogoAlt },
];

export default function BootcampPage() {
  return (
    <>
      <StickyHeader />
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
        rel="stylesheet"
      />
      <style>{`.material-symbols-outlined { font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; }`}</style>

      {/* ================= MOBILE (mockup mobile) ================= */}
      <div className={`${montserrat.className} md:hidden bg-[#f8f9ff] text-[#0b1c30] antialiased relative overflow-x-hidden`}>
        {/* Partner Logos (Header Extension) */}
        <section className="w-full bg-[#F8FAFC] py-4 px-[20px] flex justify-around items-center border-b border-[#E2E8F0]">
          <div className="w-full max-w-[1200px] mx-auto flex flex-col items-center gap-4 justify-center">
            <span className="text-[10px] font-semibold tracking-widest text-[#46464e] uppercase opacity-80">
              Exclusive Business Partners
            </span>
            <div className="w-full flex items-center gap-4 justify-center">
              <div className="h-8 w-auto flex items-center justify-center grayscale opacity-80 hover:grayscale-0 hover:opacity-100 transition-all">
                <Image
                  src={IMG.sdbiLogoAlt}
                  alt="SDBI Logo"
                  width={80}
                  height={32}
                  className="h-full w-auto object-contain"
                  unoptimized
                />
              </div>
            </div>
          </div>
        </section>

        {/* Hero Section */}
        <section className="w-full relative">
          <div className="w-full h-[280px] bg-[#01072b] relative">
            <Image
              src={IMG.workshopMobile}
              alt="Workshop"
              fill
              className="w-full h-full object-cover opacity-80 mix-blend-overlay"
              unoptimized
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#01072b] to-transparent opacity-90" />
            <div className="absolute bottom-0 left-0 w-full p-[20px] flex flex-col gap-3">
              <div className="flex gap-2 mb-1">
                <span className="bg-[#01072b] text-white text-[10px] font-semibold tracking-[0.05em] px-3 py-1 rounded-full border border-[#7f5600]">
                  Hanya 30 Peserta
                </span>
              </div>
              <h2 className="text-2xl leading-8 font-bold text-white">
                Pendaftaran Eklusif Bootcamp AI SEO Digital Marketing
              </h2>
              <p className="text-sm leading-tight text-white opacity-90">
                Agar Brand Anda Lebih Mudah Ditemukan &amp; Direkomendasikan oleh AI
              </p>
            </div>
          </div>
        </section>

        {/* Event Info & Speakers Bento Grid */}
        <section className="w-full px-[20px] py-[48px] space-y-6">
          <h3 className="text-2xl leading-8 font-semibold text-[#01072b] text-center mb-6">Detail Acara</h3>
          <div className="bg-white rounded-xl p-6 shadow-[0px_4px_20px_rgba(1,7,43,0.05)] border border-[#E2E8F0] flex flex-col gap-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-[#e5eeff] flex items-center justify-center text-[#01072b] shrink-0">
                <span className="material-symbols-outlined">calendar_today</span>
              </div>
              <div>
                <h3 className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#46464e]">
                  Tanggal &amp; Waktu
                </h3>
                <p className="text-base leading-6 text-[#01072b] font-semibold mt-1">
                  Selasa, 25 Agustus 2026
                  <br />
                  09:00 - 15:00 WIB
                </p>
              </div>
            </div>
            <hr className="border-[#E2E8F0]" />
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-[#e5eeff] flex items-center justify-center text-[#01072b] shrink-0">
                <span className="material-symbols-outlined">location_on</span>
              </div>
              <div>
                <h3 className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#46464e]">Lokasi</h3>
                <p className="text-base leading-6 text-[#01072b] font-semibold mt-1">Hotel Malaka</p>
                <p className="text-sm leading-5 text-[#46464e] mt-1">Bandung</p>
              </div>
            </div>
          </div>

          {/* Speakers */}
          <h3 className="text-2xl leading-8 font-semibold text-[#01072b] text-center pt-4">Pembicara Utama</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white rounded-xl overflow-hidden shadow-[0px_4px_20px_rgba(1,7,43,0.05)] border border-[#E2E8F0] flex flex-col">
              <div className="h-32 w-full bg-[#e5eeff] relative">
                <Image
                  src={IMG.ustadzMobile}
                  alt="Ustadz Chandra Aditya"
                  fill
                  className="w-full h-full object-cover"
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#01072b]/80 to-transparent" />
              </div>
              <div className="p-4 flex-grow flex flex-col justify-center text-center bg-[#01072b]">
                <h4 className="font-bold text-white mb-1">Ustadz Chandra Aditya</h4>
                <p className="text-[#ffdeae] mb-2">Business Speaker</p>
                <p className="text-sm leading-5 text-white opacity-80 italic">
                  &ldquo;Strategi Keberkahan dalam Bisnis Digital&rdquo;
                </p>
              </div>
            </div>
            <div className="bg-white rounded-xl overflow-hidden shadow-[0px_4px_20px_rgba(1,7,43,0.05)] border border-[#E2E8F0] flex flex-col">
              <div className="h-32 w-full bg-[#e5eeff] relative">
                <Image
                  src={IMG.yosoMobile}
                  alt="Coach Yoso Lukito"
                  fill
                  className="w-full h-full object-cover"
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#01072b]/80 to-transparent" />
              </div>
              <div className="p-4 flex-grow flex flex-col justify-center text-center bg-[#01072b]">
                <h4 className="font-bold text-white mb-1">Coach Yoso Lukito</h4>
                <p className="text-[#ffdeae] mb-2">Founder SDBI</p>
                <p className="text-sm leading-5 text-white opacity-80 italic">
                  &ldquo;Digital Marketing &amp; Growth Strategy&rdquo;
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Highlight */}
        <section className="w-full py-8 px-[20px] text-center relative overflow-hidden bg-gradient-to-b from-[#01072b] to-[#171f42]">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-[#7f5600] rounded-full blur-3xl opacity-20" />
          <div className="relative z-10 flex flex-col gap-6 px-4 py-6">
            <div className="flex flex-col items-center gap-2">
              <span className="text-[10px] font-semibold tracking-widest text-[#ffdeae] uppercase">
                INVESTASI BOOTCAMP
              </span>
              <div className="flex items-baseline gap-1">
                <span className="text-[40px] leading-[48px] tracking-[-0.02em] text-[#feba42] font-bold">Rp149K</span>
                <span className="text-sm leading-5 text-[#dde1ff]">/ Peserta</span>
              </div>
              <span className="px-3 py-1 bg-[#7f5600] text-white text-[10px] font-semibold tracking-[0.05em] rounded-full border border-[#ffdeae]">
                HANYA 30 SEAT
              </span>
            </div>
            <hr className="border-white/10 w-full" />
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-semibold tracking-[0.05em] text-[#ffdeae] uppercase">
                TOTAL BENEFIT
              </span>
              <span className="text-2xl leading-8 font-bold text-[#ffdeae]">Rp1.250.000</span>
              <span className="text-[10px] text-[#dde1ff] opacity-80">Benefit yang didapatkan setiap peserta</span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-left w-full">
              {mobileBenefits.map((benefit) => (
                <div key={benefit} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-base text-[#10B981]">check_circle</span>
                  <span className="text-sm leading-tight text-white">{benefit}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Registration Form */}
        <section className="w-full px-[20px] py-[48px]" id="form-section">
          <div className="bg-white rounded-xl p-6 shadow-[0px_4px_20px_rgba(1,7,43,0.05)] border border-[#E2E8F0]">
            <h2 className="text-2xl leading-8 font-semibold text-[#01072b] mb-6 text-center">
              Formulir Pendaftaran Bootcamp
            </h2>
            <BootcampForm variant="mobile" />
          </div>
        </section>

        {/* Supported By */}
        <section className="w-full bg-[#F8FAFC] py-8 px-[20px] border-t border-[#E2E8F0]">
          <div className="w-full max-w-[1200px] mx-auto flex flex-col items-center gap-6">
            <span className="text-[10px] font-semibold tracking-widest text-[#46464e] uppercase opacity-80">
              SUPPORTED BY
            </span>
            <div className="flex flex-wrap items-center justify-center gap-8">
              {supportedBy.map((logo) => (
                <div
                  key={logo.alt}
                  className="h-10 w-auto flex items-center justify-center grayscale opacity-70 hover:grayscale-0 hover:opacity-100 transition-all"
                >
                  <Image
                    src={logo.src}
                    alt={logo.alt}
                    width={100}
                    height={40}
                    className="h-full w-auto object-contain"
                    unoptimized
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* ================= DESKTOP (mockup desktop) ================= */}
      <div className={`${montserrat.className} hidden md:flex bg-[#F8FAFC] text-[#0b1c30] text-base leading-6 min-h-screen flex-col`}>
        {/* Header Section */}
        <header className="w-full max-w-[1200px] mx-auto px-[32px] pt-16 pb-8 text-center flex flex-col items-center">
          {/* Partnership Logos */}
          <div className="flex items-center justify-center mb-6">
            <Image
              src={IMG.sdbiLogo}
              alt="SDBI Logo"
              width={220}
              height={96}
              className="h-24 md:h-32 w-auto object-contain"
              unoptimized
            />
          </div>
          <div className="w-full max-w-3xl mx-auto mb-10">
            <Image
              src={IMG.workshopDesktop}
              alt="Modern business workshop seminar"
              width={600}
              height={400}
              className="max-w-md mx-auto h-auto rounded-xl shadow-md object-contain"
              unoptimized
            />
          </div>
          <span className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#01072b] mb-4 uppercase">
            Kolaborasi LAZ Rabbani bersama Sekolah Digital Bisnis Indonesia dan Paketin Cargo
          </span>
          <h1 className="text-[40px] leading-[48px] tracking-[-0.02em] font-bold text-[#01072b] mb-4 max-w-3xl">
            Eksklusif Bootcamp AI SEO Digital Marketing
          </h1>
          <p className="text-lg leading-7 text-[#46464e] max-w-2xl mx-auto mb-8">
            Agar Brand Anda Lebih Mudah Ditemukan &amp; Direkomendasikan oleh AI
          </p>

          {/* Pemateri */}
          <div className="w-full max-w-4xl mx-auto mt-10 mb-12">
            <div className="text-center mb-8">
              <span className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#01072b] uppercase">
                PEMATERI
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Speaker 1 */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E2E8F0] hover:scale-105 transition-transform duration-200 flex flex-col items-center text-center">
                <div className="w-32 h-32 rounded-full overflow-hidden mb-4 border-2 border-[#01072b]/10">
                  <Image
                    src={IMG.ustadzDesktop}
                    alt="USTADZ CHANDRA ADITYA"
                    width={128}
                    height={128}
                    className="w-full h-full object-cover"
                    unoptimized
                  />
                </div>
                <h3 className="text-2xl leading-8 font-semibold text-[#01072b] mb-1">USTADZ CHANDRA ADITYA</h3>
                <p className="text-base leading-6 text-[#46464e]">Kaidah Bisnis Islam</p>
              </div>
              {/* Speaker 2 */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E2E8F0] hover:scale-105 transition-transform duration-200 flex flex-col items-center text-center">
                <div className="w-32 h-32 rounded-full overflow-hidden mb-4 border-2 border-[#01072b]/10">
                  <Image
                    src={IMG.yosoDesktop}
                    alt="COACH YOSO LUKITO"
                    width={128}
                    height={128}
                    className="w-full h-full object-cover"
                    unoptimized
                  />
                </div>
                <h3 className="text-2xl leading-8 font-semibold text-[#01072b] mb-1">COACH YOSO LUKITO</h3>
                <div className="text-base leading-6 text-[#46464e]">
                  Google Certified | Founder Sekolah Digital Bisnis Indonesia
                  <div>&ldquo;Bongkar AI Algorithm Secrets&rdquo;</div>
                </div>
              </div>
            </div>
          </div>

          {/* Info Cards */}
          <div className="w-full max-w-4xl mx-auto mb-12">
            <div className="grid grid-cols-4 gap-4">
              {infoCards.map((card) => (
                <div
                  key={card.label}
                  className="bg-[#eff4ff] p-4 rounded-xl border border-[#01072b]/5 flex flex-col items-center text-center hover:bg-[#dce9ff] transition-colors duration-300"
                >
                  <div className="w-10 h-10 rounded-full bg-[#01072b]/10 flex items-center justify-center mb-3">
                    <span className="material-symbols-outlined text-[#01072b]">{card.icon}</span>
                  </div>
                  <span className="text-xs font-semibold text-[#46464e] uppercase tracking-wider mb-1">
                    {card.label}
                  </span>
                  <span className="text-sm font-bold text-[#01072b]">{card.value}</span>
                </div>
              ))}
            </div>
          </div>
        </header>

        {/* Main Content / Registration Form */}
        <main className="flex-grow w-full max-w-[1200px] mx-auto px-[32px] pb-[80px] flex justify-center">
          <div className="bg-white w-full max-w-[850px] rounded-2xl shadow-[0_4px_40px_rgba(1,7,43,0.08)] p-12 border border-[#E2E8F0]">
            <div className="text-center mb-10">
              <h2 className="text-2xl leading-8 font-semibold text-[#01072b] mb-2">Formulir Pendaftaran Bootcamp</h2>
              <p className="text-sm leading-5 text-[#46464e]">Lengkapi data berikut untuk mengamankan seat Anda.</p>
            </div>

            <BootcampForm variant="desktop" />
          </div>
        </main>
      </div>

      <Footer />
    </>
  );
}
