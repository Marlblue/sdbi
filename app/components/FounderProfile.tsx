import Link from 'next/link';
import Image from 'next/image';
import Counter from './Counter';
import AnimateOnScroll from './AnimateOnScroll';
import { SOSMED_YOSO, IkonSosmed } from './SosmedYoso';

export default function FounderProfile() {
  const credentials = [
    'Google Certified',
    'Digital Business Consultant',
    '5 BNSP bidang Digital Marketing & web seo analitics',
    '1 BNSP Profesional Instructor Nasional',
    'Entrepreneur',
  ];

  const stats = [
    { end: 200, suffix: '+', label: 'Corporate Events', color: 'text-[#F5821F]' },
    { end: 20, suffix: '+', label: 'Tahun Pengalaman', color: 'text-[#F5821F]' },
    { end: 10000, suffix: '+', label: 'Peserta Terinspirasi', color: 'text-[#F5821F]' },
  ];

  return (
    <section className="bg-white py-16 md:py-24 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Left - Photo (no card, directly on background) */}
          <AnimateOnScroll className="md:col-span-5">
            <Image
              src="/images-founder-profile/coach-yoso-lukito.webp"
              alt="Coach Yoso Lukito - Founder & CEO SDBI"
              width={700}
              height={500}
              className="w-full h-auto object-contain"
              sizes="(max-width: 768px) 100vw, 42vw"
            />
          </AnimateOnScroll>

          {/* Middle - Profile Info */}
          <AnimateOnScroll delay={150} className="md:col-span-5">
            <span className="inline-block bg-[#FFD54F] text-[#0A1E3F] font-bold text-xs px-3 py-1.5 rounded uppercase tracking-wider mb-2">
              Founder & CEO SDBI
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-[#0A1E3F] mb-4 mt-1">
              Coach Yoso Lukito
            </h2>
            <p className="text-[#0A1E3F] font-semibold text-base mb-4">
              Digital Business Expert & International Speaker
            </p>

            {/* Credentials */}
            <ul className="space-y-2.5 mb-5">
              {credentials.map((cred, index) => (
                <AnimateOnScroll
                  key={index}
                  as="li"
                  delay={200 + index * 80}
                  className="flex items-start gap-3"
                >
                  <svg className="w-5 h-5 text-[#0A1E3F] mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="text-sm font-bold text-black">{cred}</span>
                </AnimateOnScroll>
              ))}
            </ul>

            <p className="text-sm text-[#6B7280] mb-6 leading-relaxed">
              Telah berbicara & melatih di 200+ event bersama perusahaan dan institusi besar
            </p>

            {/* Container query, bukan breakpoint layar: yang menentukan muat atau tidak
                adalah lebar kolom ini, dan kolomnya justru lebih sempit di tablet daripada
                di HP (di HP ia selebar layar). Tombol + sosmed butuh sekitar 450px, jadi
                ambangnya 29rem. Di bawah itu keduanya ditumpuk dengan sengaja (tombol
                penuh, sosmed di tengah), bukan dibiarkan flex-wrap jatuh ke kiri. */}
            <div className="@container">
              <div className="flex flex-col items-stretch gap-4 @[29rem]:flex-row @[29rem]:items-center">
                <Link
                  href="/profil-yoso-lukito"
                  className="block text-center shrink-0 bg-[#0A1E3F] text-white px-6 py-3.5 rounded-xl font-medium hover:bg-[#0A1E3F]/90 transition-colors text-sm whitespace-nowrap"
                >
                  Cek Profile Lengkap & Portofolio
                </Link>

                <div className="flex items-center justify-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider whitespace-nowrap mr-1">
                    Follow Us
                  </span>
                  {SOSMED_YOSO.map((akun) => (
                    <a
                      key={akun.nama}
                      href={akun.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${akun.nama} Coach Yoso`}
                      className="w-9 h-9 rounded-full bg-[#0A1E3F]/5 text-[#0A1E3F] hover:bg-[#F5821F] hover:text-white flex items-center justify-center transition-colors"
                    >
                      <IkonSosmed path={akun.path} className="w-5 h-5" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </AnimateOnScroll>

          {/* Right - Stats (vertical stack) */}
          <AnimateOnScroll delay={300} className="md:col-span-2">
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-gray-100 flex flex-row justify-between gap-2 md:flex-col md:justify-start md:gap-6">
              {stats.map((stat, index) => (
                <div key={index} className="text-center flex-1 md:flex-auto">
                  <p className={`text-xl sm:text-2xl lg:text-3xl font-bold ${stat.color}`}>
                    <Counter end={stat.end} suffix={stat.suffix} />
                  </p>
                  <p className="text-[9px] sm:text-[10px] lg:text-xs text-[#6B7280] mt-1">{stat.label}</p>
                </div>
              ))}
            </div>
          </AnimateOnScroll>
        </div>
      </div>
    </section>
  );
}
