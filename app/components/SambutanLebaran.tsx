import localFont from 'next/font/local';
import Image from 'next/image';
import KetupatGantung from './KetupatGantung';
import { kabarLibur, type MasaLebaran } from '../lib/lebaran';

// Rakkas (OFL, subset latin dari Google Fonts), khusus ucapan ini. Tanpa preload:
// preload menempel ke rute, bukan ke komponennya, jadi beranda akan mengunduh font
// ini sepanjang tahun walau ucapannya cuma tampil dua minggu.
const rakkas = localFont({
  src: '../fonts/rakkas-400-latin.woff2',
  weight: '400',
  display: 'swap',
  preload: false,
});

// Ketiganya hasil render 3D dengan latar transparan (sumbernya
// scripts/lebaran-render.py), dipisah per benda supaya tiap ketupat bisa berayun
// sendiri dan satu set gambar cukup untuk semua ukuran layar.
//
// Semua ukuran kelipatan --k (lebar gambar ketupat utama), jadi susunan bulan dan
// ketupat tetap sama persis saat mengecil di HP.
const KETUPAT = [
  { src: '/lebaran/ketupat-2.webp', skala: 0.56, kiri: -0.58, naik: 0.3, kelas: '', jeda: '0.15s' },
  { src: '/lebaran/ketupat-1.webp', skala: 1, kiri: 0, naik: 0.55, kelas: '', jeda: '0s' },
  // Paling dekat ke mata, jadi di luar fokus dan terpotong tepi layar.
  { src: '/lebaran/ketupat-3.webp', skala: 1.25, kiri: 0.76, naik: 1.0, kelas: 'blur-[5px] brightness-75', jeda: '0.3s' },
];

// Lampu yang berkelip, ditumpuk di atas bokeh yang diam. Posisi dalam persen section;
// tidak ada yang di belakang teks.
const LAMPU = [
  { x: 58, y: 12, u: 46, lama: '5.5s', jeda: '-1s' },
  { x: 91, y: 27, u: 58, lama: '7s', jeda: '-4s' },
  { x: 66, y: 45, u: 38, lama: '6.2s', jeda: '-2.5s' },
  { x: 86, y: 55, u: 50, lama: '8s', jeda: '-6s' },
  { x: 97, y: 44, u: 34, lama: '5s', jeda: '-3.2s' },
  { x: 72, y: 8, u: 34, lama: '6.8s', jeda: '-5s' },
];

/**
 * Layar pembuka beranda selama masa Lebaran (lihat app/lib/lebaran.ts), di atas Hero.
 *
 * Section sendiri, bukan Hero yang didandani: Hero menjual jasa dan isinya tidak
 * berubah, sedangkan ucapan hari raya sengaja tidak memuat tombol jualan apa pun.
 * Tingginya disisakan sedikit supaya Hero mengintip di bawah dan jelas bisa digulir.
 *
 * `ringkas` untuk /contact-us: pita pendek, karena pengunjung linkhub datang dari bio
 * untuk mengeklik tautan dan tautannya harus tetap terlihat tanpa menggulir jauh.
 */
export default function SambutanLebaran({ masa, ringkas = false }: { masa: MasaLebaran; ringkas?: boolean }) {
  const libur = kabarLibur(masa);
  return (
    <>
    <section
      aria-label="Ucapan Idulfitri"
      className={`sambutan ${ringkas ? 'sambutan-ringkas' : ''} relative isolate overflow-hidden bg-[#06142E] text-[#FFE9BF]`}
    >
      <style>{`
        .sambutan {
          --k: 236px;
          min-height: max(650px, min(100svh - 156px, 720px));
          background-image:
            radial-gradient(60% 75% at 72% 48%, rgba(245, 130, 31, 0.34), transparent 70%),
            linear-gradient(#050F24, #0A1E3F 70%, #12305E);
        }
        .sambutan-gugus { right: 50%; margin-right: calc(var(--k) * -0.62); }
        @media (min-width: 768px) {
          .sambutan { --k: 300px; min-height: max(540px, min(100svh - 190px, 720px)); }
          .sambutan-gugus { right: 11%; margin-right: 0; }
        }
        @media (min-width: 1024px) { .sambutan { --k: 360px; } }
        @media (min-width: 1280px) { .sambutan { --k: 430px; } }

        /* Ditulis sesudah semua breakpoint di atas, dengan dua kelas, supaya menang di
           semua lebar. Isinya mengikuti kolom 480px milik /contact-us. */
        .sambutan.sambutan-ringkas { --k: 122px; min-height: 212px; }
        .sambutan-ringkas .sambutan-gugus { right: calc(50% - min(50vw, 240px) + 30px); margin-right: 0; }

        @keyframes terbitHilal {
          from { opacity: 0; transform: translateY(12%) rotate(-14deg); filter: blur(10px); }
        }
        .sambutan-hilal { animation: terbitHilal 1.8s cubic-bezier(0.16, 1, 0.3, 1) both; }
        /* Pelan dan hanya opacity: cukup untuk terasa hidup, tidak sampai menarik
           mata dari teks, dan tidak memicu layout atau paint. */
        @keyframes kelipLampu {
          0%, 100% { opacity: 0.08; }
          50% { opacity: 0.6; }
        }
        .sambutan-lampu {
          border-radius: 50%;
          background: radial-gradient(circle, #FFC069 0%, #F59A3C 62%, transparent 72%);
          filter: blur(3px);
          animation: kelipLampu ease-in-out infinite;
        }
        @keyframes munculUcapan {
          from { opacity: 0; transform: translateY(0.25em); filter: blur(8px); }
        }
        .sambutan-baris { display: block; animation: munculUcapan 1s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {/* Latar bokehnya hitam, jadi mode screen hanya menambahkan cahayanya. Memudar ke
          bawah karena di HP teksnya ada di sana. */}
      <Image
        src="/lebaran/bokeh.webp"
        alt=""
        fill
        sizes="100vw"
        priority
        className="-z-10 object-cover object-right mix-blend-screen opacity-75 mask-b-from-35% mask-b-to-75% md:mask-b-from-60% md:mask-b-to-115%"
      />

      {LAMPU.map(({ x, y, u, lama, jeda }) => (
        <span
          key={`${x}-${y}`}
          aria-hidden="true"
          className="sambutan-lampu absolute -z-10"
          style={{ left: `${x}%`, top: `${y}%`, width: ringkas ? u / 2 : u, height: ringkas ? u / 2 : u, animationDuration: lama, animationDelay: jeda }}
        />
      ))}

      <div aria-hidden="true" className="sambutan-gugus pointer-events-none absolute top-0" style={{ width: 'var(--k)' }}>
        <div
          className="sambutan-hilal absolute"
          style={{ width: 'calc(var(--k) * 1.36)', left: 'calc(var(--k) * -0.28)', top: 'calc(var(--k) * -0.06)' }}
        >
          <Image src="/lebaran/hilal.webp" alt="" width={828} height={828} sizes={ringkas ? '170px' : '(max-width: 768px) 330px, 600px'} className="w-full h-auto" priority />
        </div>
        {/* Ketupat kecil di kiri dilewati di versi ringkas: tempatnya dipakai teks. */}
        {KETUPAT.filter(({ kiri }) => !ringkas || kiri >= 0).map(({ src, skala, kiri, naik, kelas, jeda }) => (
          <KetupatGantung
            key={src}
            src={src}
            lebar={`calc(var(--k) * ${skala})`}
            kiri={`calc(var(--k) * ${kiri})`}
            naik={naik / skala}
            sizes={ringkas ? '160px' : '(max-width: 768px) 260px, 440px'}
            kelas={kelas}
            jeda={jeda}
            priority={skala === 1}
          />
        ))}
      </div>

      <div
        className={`relative mx-auto flex min-h-[inherit] flex-col ${
          ringkas
            ? 'max-w-[480px] justify-center px-6 pt-5 pb-9'
            : 'max-w-7xl justify-end px-4 pt-[336px] pb-12 sm:px-6 md:justify-center md:py-10 lg:px-8'
        }`}
      >
        <p>
          <span className={`${rakkas.className} block ${ringkas ? 'text-[clamp(2.1rem,10vw,2.75rem)]' : 'text-[clamp(4.1rem,8.6vw,7.75rem)]'} leading-[0.88] tracking-[-0.01em]`}>
            <span className="sambutan-baris" style={{ animationDelay: '0.1s' }}>Selamat </span>
            <span className="sambutan-baris" style={{ animationDelay: '0.2s' }}>Hari Raya </span>
            <span className="sambutan-baris" style={{ animationDelay: '0.3s' }}>
              Idulfitri{' '}
              <span className="whitespace-nowrap text-[0.38em] tracking-normal">{masa.hijriah} H</span>{' '}
            </span>
          </span>
          <span
            className={`sambutan-baris font-medium leading-relaxed text-white ${
              ringkas ? 'mt-2.5 text-xs' : 'mt-5 max-w-[34ch] text-base md:mt-7 md:text-lg'
            }`}
            style={{ animationDelay: '0.45s' }}
          >
            {ringkas ? 'Mohon maaf lahir dan batin' : 'Mohon maaf lahir dan batin dari keluarga besar Sekolah Digital Bisnis Indonesia.'}
          </span>
        </p>
        {libur && (
          <p
            className={`sambutan-baris leading-relaxed text-[#C5D2E6] ${
              ringkas ? 'mt-2 max-w-[27ch] text-[11px]' : 'mt-4 max-w-[40ch] text-sm md:text-base'
            }`}
            style={{ animationDelay: '0.55s' }}
          >
            {libur}
          </p>
        )}
      </div>
    </section>
    {/* Anyaman janur di sambungan malam ke putih. Di luar section karena ujung
        zigzagnya menjuntai menimpa Hero, sedangkan section memotong isinya. */}
    <div
      aria-hidden="true"
      className="relative z-10 -my-4 h-8 bg-[url(/lebaran/tepi.webp)] bg-repeat-x bg-top bg-[length:auto_100%] drop-shadow-[0_5px_6px_rgba(6,20,46,0.35)] md:-my-5 md:h-10"
    />
    </>
  );
}
