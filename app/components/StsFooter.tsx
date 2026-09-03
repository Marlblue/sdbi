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
        {/* Sengaja teks biasa, bukan tautan. Dua di antaranya tadi mengarah ke
            /kebijakan-privasi dan /syarat-ketentuan milik SDBI, dan itu
            melemparkan pengunjung ke perusahaan yang berbeda dari halaman yang
            sedang dia baca. Dijadikan tautan lagi kalau STS sudah punya
            halamannya sendiri. */}
        <p className="flex flex-wrap items-center justify-center gap-6 text-sm leading-5 text-sts-tertiary">
          <span>Kebijakan Privasi</span>
          <span>Syarat &amp; Ketentuan</span>
          <span>Hubungi Kami</span>
        </p>
      </div>
    </footer>
  );
}
