import Image from 'next/image';
import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import StickyHeader from '../components/StickyHeader';
import Footer from '../components/Footer';
import BootcampForm from '../components/BootcampForm';
import BootcampClosedNotice from '../components/BootcampClosedNotice';
import { BOOTCAMP_EVENT } from '../lib/bootcampEvent';

const montserrat = Montserrat({
  weight: ['400', '600', '700'],
  subsets: ['latin'],
});

export const metadata: Metadata = {
  alternates: { canonical: '/bootcamp' },
  title: `${BOOTCAMP_EVENT.title} | Sekolah Digital Bisnis Indonesia`,
  description: BOOTCAMP_EVENT.tagline,
  openGraph: {
    title: BOOTCAMP_EVENT.title,
    description: BOOTCAMP_EVENT.tagline,
    url: 'https://sekolahdigitalbisnis.com/bootcamp',
    type: 'website',
    locale: 'id_ID',
  },
};

const IMG = {
  workshopMobile:
    'https://lh3.googleusercontent.com/aida/AP1WRLs1-qGzhdNsK9t75G-a4svWHlYFtnRrawsXzfT-c1DFnFJaeZMI70AXWkXT9LsyECR4hObDdAGo7B5ZIswLuIXfji4PqKpVoe_k8Qmw4QN3n3ay_7Bc1kUMx5lI8cbXxbuVd2iviIzxDGToxeT5TMsTCOTla1KhzKDhjGTXg3qV7b2N44itMW7igAKlswA51ryJXlaeoWzll2SAjQis_NNdRnlrzA8CIwPaiBYRhVqa9K1N19umhNP_xQ',
};

const infoCards = [
  { icon: 'calendar_today', label: 'Tanggal', value: BOOTCAMP_EVENT.date },
  { icon: 'location_on', label: 'Lokasi', value: BOOTCAMP_EVENT.location },
  // Diambil dari konstanta, bukan diketik ulang: jam yang di-hardcode di sini
  // pernah tertinggal di 09.00 sementara semua permukaan lain sudah 08.00.
  { icon: 'schedule', label: 'Waktu', value: BOOTCAMP_EVENT.time },
  { icon: 'groups', label: 'Kuota', value: `${BOOTCAMP_EVENT.quota} Peserta` },
];

const mobileBenefits = [
  '10 Video E-Course',
  '3 E-Book Eksklusif',
  'Modul Belajar',
  '2x Coffee Break',
  '1x Makan Siang',
  'Networking Session',
];

/**
 * Partner logo lockup. The three logos have very different aspect ratios (LAZ
 * Rabbani is near-square, SDBI is ~4:1), so each one is fitted inside a fixed
 * box rather than locked to a single height — otherwise the wide marks swamp
 * the square one.
 */
function PartnerLockup({ boxClass, gapClass }: { boxClass: string; gapClass: string }) {
  return (
    <div className={`flex flex-wrap items-center justify-center ${gapClass}`}>
      {BOOTCAMP_EVENT.partners.map((partner) => (
        <div key={partner.name} className={`${boxClass} flex items-center justify-center`}>
          <Image
            src={partner.logo}
            alt={partner.name}
            width={600}
            height={600}
            className="max-h-full max-w-full w-auto h-auto object-contain"
          />
        </div>
      ))}
    </div>
  );
}

export default function BootcampPage() {
  const [ustadz, coach] = BOOTCAMP_EVENT.speakers;

  return (
    <>
      <StickyHeader />
      {/* Loaded here rather than in the root layout on purpose: this icon font
          is used by the two bootcamp pages and nowhere else, so hoisting it
          would add a stylesheet request to all ~140 other routes. React lifts
          this tag into <head> itself. The lint rule below predates the App
          Router and assumes a pages/_document.js that does not exist here.

          display=block, not swap: these are ligature icons, so the fallback
          font paints the literal word ("calendar_today") before the glyph
          arrives. block keeps them invisible until the font is ready. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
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
            <PartnerLockup boxClass="h-10 w-[88px]" gapClass="gap-5" />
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
                {/* Badge urgensi berubah jadi pengumuman setelah ditutup —
                    "Hanya 50 Peserta" di atas formulir yang sudah tidak ada
                    hanya membuat orang mencari tombol daftar yang tidak akan
                    mereka temukan. */}
                <span className="bg-[#01072b] text-white text-[10px] font-semibold tracking-[0.05em] px-3 py-1 rounded-full border border-[#7f5600]">
                  {BOOTCAMP_EVENT.registrationClosed
                    ? 'Kuota Terpenuhi'
                    : `Hanya ${BOOTCAMP_EVENT.quota} Peserta`}
                </span>
              </div>
              <h2 className="text-2xl leading-8 font-bold text-white">Pendaftaran {BOOTCAMP_EVENT.title}</h2>
              <p className="text-sm leading-tight text-white opacity-90">{BOOTCAMP_EVENT.tagline}</p>
            </div>
          </div>
        </section>

        {/* Event Info & Speakers Bento Grid */}
        <section className="w-full px-[20px] py-[80px] space-y-6">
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
                  {BOOTCAMP_EVENT.dayName}, {BOOTCAMP_EVENT.date}
                </p>
                <p className="text-sm leading-5 text-[#46464e] mt-1">{BOOTCAMP_EVENT.time}</p>
              </div>
            </div>
            <hr className="border-[#E2E8F0]" />
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-[#e5eeff] flex items-center justify-center text-[#01072b] shrink-0">
                <span className="material-symbols-outlined">location_on</span>
              </div>
              <div>
                <h3 className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#46464e]">Lokasi</h3>
                <p className="text-base leading-6 text-[#01072b] font-semibold mt-1">{BOOTCAMP_EVENT.location}</p>
                <p className="text-sm leading-5 text-[#46464e] mt-1">{BOOTCAMP_EVENT.address}</p>
              </div>
            </div>
          </div>

          {/* Speakers — stacked horizontal cards, photo only where we have one */}
          <h3 className="text-[22px] font-bold text-[#01072b] text-center pt-4 mb-2">Pembicara Utama</h3>
          <div className="flex flex-col gap-4 pb-4">
            {BOOTCAMP_EVENT.speakers.map((speaker) => (
              <div
                key={speaker.name}
                className={`bg-white rounded-xl overflow-hidden shadow-[0px_4px_20px_rgba(1,7,43,0.05)] border border-[#E2E8F0] flex items-center p-3 gap-4 ${speaker.image ? '' : 'justify-center'
                  }`}
              >
                {speaker.image && (
                  <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 bg-[#eff4ff]">
                    <Image
                      src={speaker.image}
                      alt={speaker.name}
                      width={160}
                      height={160}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className={`flex flex-col gap-0.5 ${speaker.image ? '' : 'text-center'}`}>
                  <span className="text-[9px] font-semibold tracking-widest text-[#7f5600] uppercase">
                    {speaker.session}
                  </span>
                  <h4 className="text-[13px] font-bold text-[#01072b] leading-tight uppercase">{speaker.name}</h4>
                  <p className="text-[10px] leading-tight text-[#46464e] font-semibold">{speaker.short.role}</p>
                  {speaker.short.badge && (
                    <div className="mt-0.5">
                      <span className="bg-[#dde1ff] text-[#11193c] text-[8px] font-semibold tracking-[0.05em] px-1 py-0.5 rounded uppercase">
                        {speaker.short.badge}
                      </span>
                    </div>
                  )}
                  <p className="text-[10px] leading-tight text-[#01072b] italic mt-1">
                    &lsquo;{speaker.short.topic}&rsquo;
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing Highlight */}
        <section className="w-full py-[80px] px-[20px] text-center relative overflow-hidden bg-gradient-to-b from-[#01072b] to-[#171f42]">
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
                {BOOTCAMP_EVENT.registrationClosed
                  ? 'PENDAFTARAN DITUTUP'
                  : `HANYA ${BOOTCAMP_EVENT.quota} SEAT`}
              </span>
            </div>
            <hr className="border-white/10 w-full" />
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-semibold tracking-[0.05em] text-[#ffdeae] uppercase">
                TOTAL BENEFIT
              </span>
              <span className="text-2xl leading-8 font-bold text-[#ffdeae]">{BOOTCAMP_EVENT.totalBenefitLabel}</span>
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
        <section className="w-full px-[20px] py-[80px]" id="form-section">
          <div className="bg-white rounded-xl p-6 shadow-[0px_4px_20px_rgba(1,7,43,0.05)] border border-[#E2E8F0]">
            {BOOTCAMP_EVENT.registrationClosed ? (
              <BootcampClosedNotice />
            ) : (
              <>
                <h2 className="text-2xl leading-8 font-semibold text-[#01072b] mb-6 text-center">
                  Formulir Pendaftaran Bootcamp
                </h2>
                <BootcampForm variant="mobile" />
              </>
            )}
          </div>
        </section>

        {/* Supported By */}
        <section className="w-full bg-[#F8FAFC] py-8 px-[20px] border-t border-[#E2E8F0]">
          <div className="w-full max-w-[1200px] mx-auto flex flex-col items-center gap-6">
            <span className="text-[10px] font-semibold tracking-widest text-[#46464e] uppercase opacity-80">
              SUPPORTED BY
            </span>
            <PartnerLockup boxClass="h-12 w-[104px]" gapClass="gap-8" />
          </div>
        </section>
      </div>

      {/* ================= DESKTOP (mockup desktop) ================= */}
      <div className={`${montserrat.className} hidden md:flex bg-[#F8FAFC] text-[#0b1c30] text-base leading-6 min-h-screen flex-col`}>
        {/* Header Section */}
        <header className="w-full max-w-[1200px] mx-auto px-[32px] pt-16 pb-8 text-center flex flex-col items-center">
          {/* Partnership Logos */}
          <div className="mb-8">
            <PartnerLockup boxClass="h-20 w-44" gapClass="gap-10" />
          </div>
          <span className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#01072b] mb-4 uppercase max-w-3xl">
            {BOOTCAMP_EVENT.collaboration}
          </span>
          <h1 className="text-[40px] leading-[48px] tracking-[-0.02em] font-bold text-[#01072b] mb-4 max-w-3xl">
            {BOOTCAMP_EVENT.title}
          </h1>
          <p className="text-lg leading-7 text-[#46464e] max-w-2xl mx-auto mb-8">{BOOTCAMP_EVENT.tagline}</p>

          {/* Pemateri */}
          <div className="w-full max-w-4xl mx-auto mt-10 mb-12">
            <div className="text-center mb-8">
              <span className="text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#01072b] uppercase">
                PEMATERI
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
              {/* Speaker 1 — tausiyah singkat */}
              <div className="bg-white rounded-2xl p-8 shadow-sm border border-[#E2E8F0] flex flex-col h-full">
                <div className="mb-6 flex justify-center">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-[#01072b]/10 bg-[#eff4ff] flex items-center justify-center text-[#01072b]">
                    {ustadz.image ? (
                      <Image
                        src={ustadz.image}
                        alt={ustadz.name}
                        width={192}
                        height={192}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="material-symbols-outlined text-[40px]">record_voice_over</span>
                    )}
                  </div>
                </div>
                <div className="flex-grow text-center">
                  <span className="text-[10px] font-semibold text-[#46464e] uppercase tracking-widest mb-2 block">
                    {ustadz.session}
                  </span>
                  <h3 className="text-2xl leading-8 font-semibold text-[#01072b] mb-1">{ustadz.name}</h3>
                  <p className="text-sm leading-5 text-[#46464e] mb-3">{ustadz.role}</p>
                  <p className="text-base leading-6 text-[#01072b] italic">&ldquo;{ustadz.topic}&rdquo;</p>
                </div>
              </div>

              {/* Speaker 2 — main session */}
              <div className="bg-white rounded-2xl p-8 shadow-sm border border-[#E2E8F0] flex flex-col h-full">
                <div className="mb-6 flex justify-center">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-[#01072b]/10 bg-[#eff4ff]">
                    {coach.image && (
                      <Image
                        src={coach.image}
                        alt={coach.name}
                        width={192}
                        height={192}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                </div>
                <div className="flex-grow text-center">
                  <span className="text-[10px] font-semibold text-[#46464e] uppercase tracking-widest mb-2 block">
                    {coach.session}
                  </span>
                  <h3 className="text-2xl leading-8 font-semibold text-[#01072b] mb-1">{coach.name}</h3>
                  <p className="text-sm leading-5 text-[#46464e] mb-2">{coach.role}</p>
                  {coach.badge && (
                    <div className="bg-[#01072b]/5 py-1 px-3 rounded-full inline-block mb-3">
                      <span className="text-[10px] font-bold text-[#01072b] uppercase tracking-wider">
                        {coach.badge}
                      </span>
                    </div>
                  )}
                  <p className="text-base leading-6 text-[#01072b] italic">&ldquo;{coach.topic}&rdquo;</p>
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
            {BOOTCAMP_EVENT.registrationClosed ? (
              <BootcampClosedNotice />
            ) : (
              <>
                <div className="text-center mb-10">
                  <h2 className="text-2xl leading-8 font-semibold text-[#01072b] mb-2">Formulir Pendaftaran Bootcamp</h2>
                  <p className="text-sm leading-5 text-[#46464e]">Lengkapi data berikut untuk mengamankan seat Anda.</p>
                </div>

                <BootcampForm variant="desktop" />
              </>
            )}
          </div>
        </main>
      </div>

      <Footer />
    </>
  );
}
