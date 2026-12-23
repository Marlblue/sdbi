'use client';

import { usePathname } from 'next/navigation';
import StickyHeader from './StickyHeader';
import type { MasaLebaran } from '../lib/lebaran';

// Halaman kerja internal yang punya tampilannya sendiri dan tidak boleh
// memuat navbar publik (Studio bahkan memakai layar penuh).
const TANPA_HEADER = ['/admin', '/checkin', '/studio'];

/**
 * Header situs, dipasang sekali di layout root, bukan di setiap halaman.
 *
 * Dulu setiap page.tsx memasang StickyHeader sendiri, sehingga header dibuat
 * ulang di setiap perpindahan halaman: marquee meloncat balik ke awal dan menu
 * HP kehilangan keadaannya. Dengan satu header yang bertahan antar-navigasi,
 * marquee jalan terus dan animasi pindah halaman di layout cukup menggerakkan
 * isi halaman saja.
 *
 * Pengecualiannya berdasarkan path, bukan route group, supaya puluhan folder
 * halaman tidak perlu dipindah hanya untuk ini.
 */
export default function HeaderSitus({ lebaran }: { lebaran: MasaLebaran | null }) {
  const pathname = usePathname();
  const tanpaHeader = TANPA_HEADER.some(
    (awalan) => pathname === awalan || pathname.startsWith(`${awalan}/`)
  );
  if (tanpaHeader) return null;
  return <StickyHeader lebaran={lebaran} />;
}
