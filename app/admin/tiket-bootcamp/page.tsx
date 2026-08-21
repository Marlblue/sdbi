import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import BootcampTicketAdmin from '../../components/BootcampTicketAdmin';
import { BOOTCAMP_EVENT } from '../../lib/bootcampEvent';

const montserrat = Montserrat({ weight: ['400', '600', '700'], subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Panel E-Tiket Bootcamp - SDBI',
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminTiketBootcampPage() {
  return (
    <main className={`${montserrat.className} bg-[#f8f9ff] text-[#0b1c30] min-h-screen`}>
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-10">
        <header className="mb-8">
          <p className="text-[11px] leading-4 tracking-[0.18em] font-semibold text-[#46464e] uppercase">
            Panel Panitia
          </p>
          <h1 className="text-2xl leading-8 font-bold text-[#01072b] mt-1">E-Tiket Bootcamp</h1>
          <p className="text-sm leading-5 text-[#46464e] mt-1">
            {BOOTCAMP_EVENT.dayName}, {BOOTCAMP_EVENT.date} · {BOOTCAMP_EVENT.location}
          </p>
        </header>

        <BootcampTicketAdmin />
      </div>
    </main>
  );
}
