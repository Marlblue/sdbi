import Image from 'next/image';

/**
 * Bilah atas landing page Sinergi Tuntas Solusi.
 *
 * Sengaja bukan StickyHeader milik SDBI: halaman ini merek lain, dan navigasi
 * SDBI di atasnya justru mengajak pengunjung pergi dari satu-satunya hal yang
 * diminta halaman ini, yaitu mengisi formulir.
 */
export default function StsHeader({ logoSrc }: { logoSrc: string }) {
  return (
    <header className="fixed top-0 z-50 flex w-full items-center justify-between border-b border-sts-surface-variant bg-sts-surface/95 px-4 py-2 backdrop-blur-sm md:px-16">
      <span className="flex items-center">
        <Image
          src={logoSrc}
          alt="Sinergi Tuntas Solusi"
          width={180}
          height={48}
          // Logo di paksi atas ikut dinilai LCP, dan ukurannya kecil, jadi
          // lebih murah dimuat lebih awal daripada menunggu giliran lazy load.
          priority
          className="h-10 w-auto object-contain md:h-12"
        />
      </span>
      <a
        href="#konsultasi"
        className="inline-flex items-center justify-center rounded-[4px] bg-sts-primary px-4 py-2 text-sm font-semibold leading-5 tracking-[0.02em] text-white transition-opacity hover:opacity-90"
      >
        Konsultasi
      </a>
    </header>
  );
}
