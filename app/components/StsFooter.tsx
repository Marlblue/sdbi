import Image from 'next/image';

export default function StsFooter({ logoSrc }: { logoSrc: string }) {
  // Tahun dihitung saat render, bukan ditulis mati: halaman ini dirender di
  // server tiap permintaan, jadi angkanya tidak akan tertinggal di tahun lalu
  // seperti "2024" pada rancangan aslinya.
  const tahun = new Date().getFullYear();

  return (
    <footer className="w-full border-t border-sts-surface-variant bg-white px-4 py-6 md:px-16">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-2 text-center md:flex-row md:gap-6 md:text-left">
        <div className="flex flex-col items-center gap-2 sm:flex-row md:gap-6">
          <Image
            src={logoSrc}
            alt="Sinergi Tuntas Solusi"
            width={120}
            height={24}
            className="h-6 w-auto flex-shrink-0 object-contain"
          />
          <span className="hidden text-sts-surface-variant sm:inline-block">|</span>
          <p className="text-sm leading-5 text-sts-tertiary">
            &copy; {tahun} Sinergi Tuntas Solusi. Seluruh hak cipta dilindungi.
          </p>
        </div>
        <nav className="flex flex-wrap items-center justify-center gap-6">
          {[
            { label: 'Kebijakan Privasi', href: '/kebijakan-privasi' },
            { label: 'Syarat & Ketentuan', href: '/syarat-ketentuan' },
            { label: 'Hubungi Kami', href: '#konsultasi' },
          ].map((tautan) => (
            <a
              key={tautan.label}
              href={tautan.href}
              className="text-sm leading-5 text-sts-tertiary transition-colors duration-200 hover:text-sts-primary"
            >
              {tautan.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
