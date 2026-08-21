import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import CheckinScanner from '../components/CheckinScanner';
import { BOOTCAMP_EVENT } from '../lib/bootcampEvent';

const montserrat = Montserrat({ weight: ['400', '600', '700'], subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Check-in Panitia - Bootcamp SDBI',
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Layar panitia. Sengaja tanpa navbar dan footer: dipakai sambil berdiri di meja
 * registrasi dengan satu tangan, jadi seluruh tinggi layar dipakai kamera dan
 * hasil pemindaian — bukan menu situs.
 */
export default function CheckinPage() {
  return (
    <main className={`${montserrat.className} bg-[#f8f9ff] text-[#0b1c30] min-h-screen`}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        rel="stylesheet"
      />
      <style>{`.material-symbols-outlined { font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; }`}</style>

      <div className="max-w-lg mx-auto px-4 py-8">
        <header className="mb-6">
          <p className="text-[11px] leading-4 tracking-[0.18em] font-semibold text-[#46464e] uppercase">
            Meja Registrasi
          </p>
          <h1 className="text-xl leading-7 font-bold text-[#01072b] mt-1">{BOOTCAMP_EVENT.title}</h1>
          <p className="text-sm leading-5 text-[#46464e] mt-1">
            {BOOTCAMP_EVENT.dayName}, {BOOTCAMP_EVENT.date} · {BOOTCAMP_EVENT.location}
          </p>
        </header>

        <CheckinScanner />
      </div>
    </main>
  );
}
