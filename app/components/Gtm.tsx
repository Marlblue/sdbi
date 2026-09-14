'use client';

import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { useSyncExternalStore } from 'react';
import { tanpaPelacak } from '../lib/pelacak';

const GTM_ID = 'GTM-MNVVRML5';

const tanpaLangganan = () => () => {};

/**
 * Google Tag Manager, kecuali di halaman yang dikecualikan pelacak.ts.
 *
 * Query string dibaca lewat useSyncExternalStore, bukan useSearchParams, supaya
 * komponen di root layout ini tidak memaksa setiap halaman masuk ke Suspense.
 * Snapshot server-nya `true` (anggap sensitif): skripnya memang dimuat
 * `lazyOnload`, jadi tidak ada yang hilang dengan menunggu klien memutuskan.
 *
 * Batasnya: sekali GTM termuat di halaman publik, navigasi sisi klien ke
 * halaman sensitif tidak bisa membongkarnya. Semua jalan masuk ke halaman
 * sensitif saat ini adalah pemuatan penuh (tautan WhatsApp/email, dan
 * `window.location` dari Snap), jadi itu tidak terjadi; tautan internal baru
 * ke halaman-halaman itu sebaiknya tetap pemuatan penuh.
 */
export default function Gtm() {
  const pathname = usePathname();
  const sensitif = useSyncExternalStore(
    tanpaLangganan,
    () => tanpaPelacak(pathname, window.location.search),
    () => true
  );

  if (sensitif) return null;

  return (
    <Script id="gtm-script" strategy="lazyOnload">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
      new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
      j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
      'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
      })(window,document,'script','dataLayer','${GTM_ID}');`}
    </Script>
  );
}
