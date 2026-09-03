import Image from 'next/image';
import StsMarquee from './StsMarquee';
import { STS_LOGO_KLIEN, type StsLogoKlien } from '../lib/stsLanding';

/**
 * Bentuk logo klien digambar sebagai SVG kecil, bukan berkas gambar, karena
 * semuanya masih placeholder: satu daftar nama di stsLanding.ts lebih gampang
 * ditukar daripada enam berkas di public/ yang harus ikut lewat pipeline varian.
 */
function LogoBentuk({ bentuk }: { bentuk: StsLogoKlien['bentuk'] }) {
  return (
    <svg className="h-6 w-6 fill-current text-white" viewBox="0 0 24 24" aria-hidden>
      {bentuk === 'segitiga' && <polygon points="12 2 2 22 22 22" />}
      {bentuk === 'cincin' && (
        <>
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="4" fill="transparent" />
        </>
      )}
      {bentuk === 'puncak' && <path d="M12 2L2 19.5h20L12 2zm0 6l5 8.5H7L12 8z" />}
      {bentuk === 'kotak' && (
        <>
          <rect x="3" y="3" width="8" height="8" rx="1" />
          <rect x="13" y="3" width="8" height="8" rx="1" />
          <rect x="3" y="13" width="8" height="8" rx="1" />
          <rect x="13" y="13" width="8" height="8" rx="1" />
        </>
      )}
      {bentuk === 'kompas' && (
        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 14.93V17a1 1 0 0 1-2 0v-.07A8 8 0 1 1 19.93 11H17a1 1 0 0 1 0-2h2.93A8 8 0 0 0 13 4.07V7a1 1 0 0 1-2 0V4.07A8 8 0 0 0 4.07 11H7a1 1 0 0 1 0 2H4.07A8 8 0 0 0 11 19.93z" />
      )}
      {bentuk === 'bintang' && (
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      )}
    </svg>
  );
}

export default function StsHero({ latarSrc }: { latarSrc: string }) {
  return (
    <section className="relative w-full overflow-hidden bg-[#0a0a0a] px-4 pb-[60px] pt-[80px] text-center md:px-16 md:pb-[70px] md:pt-[100px]">
      <div className="absolute inset-0 h-full w-full">
        <Image
          src={latarSrc}
          alt=""
          fill
          // Latar dekoratif: alt kosong plus aria-hidden supaya pembaca layar
          // melewatinya, dan `priority` karena inilah elemen terbesar di layar
          // pertama, jadi ia yang menentukan angka LCP halaman ini.
          aria-hidden
          priority
          sizes="100vw"
          className="object-cover opacity-60"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/80" />
      </div>

      <div className="relative z-10 mx-auto mb-12 max-w-[900px]">
        <p className="mb-6 text-xs font-semibold uppercase leading-4 tracking-[0.1em] text-white/80">
          Konsultasi Sistem Bisnis
        </p>
        <h1 className="mb-3 text-2xl font-bold uppercase leading-8 tracking-[-0.01em] text-sts-primary md:text-[48px] md:leading-[56px] md:tracking-[-0.02em]">
          Sinergi Tuntas Solusi
        </h1>
        {/* Kalimat penjelas, bukan judul kedua: dibuat <p> supaya urutan heading
            halaman ini tetap h1 lalu h2, tidak melompat ke h3 seperti markup asalnya. */}
        <p className="mb-6 text-2xl font-semibold leading-8 text-white">
          Solusi Sistem Bisnis yang Disesuaikan dengan Kebutuhan Perusahaan
        </p>
        <p className="mx-auto max-w-[700px] text-lg leading-7 text-white/80">
          Konsultasikan kebutuhan, proses, dan tantangan operasional bersama tim Sinergi Tuntas
          Solusi untuk memetakan solusi yang relevan dengan proses bisnis.
        </p>
      </div>

      <div className="relative z-10 mx-auto max-w-[1000px] border-t border-white/10 pt-6">
        <p className="mb-2 text-xs font-semibold uppercase leading-4 tracking-[0.1em] text-white/60">
          Dipercaya Berbagai Perusahaan Terkemuka
        </p>
        <div className="opacity-70">
          <StsMarquee durasiDetik={28} jarak="gap-12">
            {STS_LOGO_KLIEN.map((klien) => (
              <div key={klien.nama} className="flex flex-shrink-0 items-center gap-2 px-6">
                <LogoBentuk bentuk={klien.bentuk} />
                <span className="text-[18px] font-bold tracking-wider text-white">
                  {klien.nama}
                </span>
              </div>
            ))}
          </StsMarquee>
        </div>
      </div>
    </section>
  );
}
