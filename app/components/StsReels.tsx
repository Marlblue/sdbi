import StsMarquee from './StsMarquee';
import { STS_REELS, type StsReel } from '../lib/stsLanding';

function KartuReel({ reel }: { reel: StsReel }) {
  const warnaKategori =
    reel.kategoriAksen === 'accent' ? 'bg-sts-accent text-[#642f00]' : 'bg-sts-primary text-white';

  return (
    <figure className="group relative flex h-[515px] w-[290px] flex-shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#171717] p-2 shadow-sts-ambient transition-transform duration-200 hover:scale-[1.02]">
      <video
        // Latar bergerak tanpa suara dan tanpa kendali: `muted` wajib supaya
        // browser mengizinkan autoplay sama sekali, dan `playsInline` menahan
        // iOS membuka pemutar layar penuh begitu videonya jalan.
        autoPlay
        loop
        muted
        playsInline
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover opacity-60 transition-opacity duration-200 group-hover:opacity-75"
      >
        <source src={reel.videoUrl} type="video/mp4" />
      </video>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/60" />

      <div className="relative z-10 flex items-center justify-between">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${warnaKategori}`}
        >
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden />
          {reel.kategori}
        </span>
        <span className="flex items-center gap-1 rounded-full border border-white/20 bg-black/60 px-2 py-0.5 text-[12px] text-white/90 backdrop-blur-sm">
          <span className="material-symbols-outlined text-[14px]" aria-hidden>
            volume_off
          </span>
          Muted
        </span>
      </div>

      {/* Deretan tombol ala aplikasi video: murni hiasan, dan setiap angka di
          dalamnya sudah disebut lagi di kartu bawah, jadi disembunyikan dari
          pembaca layar daripada dibacakan dua kali. */}
      <div
        className="absolute bottom-24 right-3 z-10 flex flex-col items-center gap-3 text-white"
        aria-hidden
      >
        {[
          { ikon: reel.ikonMetrik, teks: reel.metrik },
          { ikon: 'verified', teks: 'Valid' },
          { ikon: 'share', teks: 'Kirim' },
        ].map((aksi) => (
          <div key={aksi.ikon} className="flex flex-col items-center gap-0.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/50 backdrop-blur-sm transition-colors group-hover:bg-sts-primary">
              <span className="material-symbols-outlined text-[18px]">{aksi.ikon}</span>
            </span>
            <span className="text-[10px] font-semibold">{aksi.teks}</span>
          </div>
        ))}
      </div>

      <figcaption className="relative z-10 pr-10 text-white">
        <span className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sts-inverse-primary">
          <span className="material-symbols-outlined text-[13px]" aria-hidden>
            {reel.ikonPerusahaan}
          </span>
          {reel.perusahaan}
        </span>
        <blockquote className="mb-2 line-clamp-3 text-[13px] font-semibold leading-snug text-white">
          &ldquo;{reel.kutipan}&rdquo;
        </blockquote>
        <div className="flex items-center justify-between border-t border-white/20 pt-1.5">
          <div>
            <div className="text-[12px] font-semibold text-white">{reel.nama}</div>
            <div className="text-[11px] text-white/75">{reel.jabatan}</div>
          </div>
          <div className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 text-right">
            <div className="text-[12px] font-bold leading-tight text-white">{reel.metrik}</div>
            <div className="text-[9px] text-white/80">{reel.metrikLabel}</div>
          </div>
        </div>
      </figcaption>
    </figure>
  );
}

export default function StsReels() {
  return (
    <section className="relative overflow-hidden border-t border-sts-surface-variant bg-white px-4 py-16 md:px-16 md:py-24">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-12 text-center">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-sts-primary/10 px-2 py-1 text-xs font-semibold uppercase leading-4 tracking-[0.1em] text-sts-primary">
            <span className="h-2 w-2 animate-pulse rounded-full bg-sts-primary" aria-hidden />
            Live Showcase • Reels Testimoni
          </p>
          <h2 className="mb-3 text-2xl font-bold leading-8 tracking-[-0.01em] text-sts-on-surface md:text-[32px] md:leading-10">
            Perjalanan <span className="sts-kilau">Sukses</span> dan Transformasi{' '}
            <span className="sts-kilau">Bisnis</span>
          </h2>
          <p className="mx-auto max-w-[720px] text-base leading-6 text-sts-tertiary">
            Temukan bagaimana Sinergi Tuntas Solusi membantu berbagai perusahaan dari beragam
            industri mengembangkan sistem yang lebih terintegrasi dan sesuai dengan kebutuhan
            operasional bisnis.
          </p>
        </div>

        {/* Tiga kartu saja hampir pas muat di layar, jadi marquee-nya kelihatan
            diam lalu melompat. Dirender dua kali supaya track-nya pasti lebih
            lebar dari viewport; StsMarquee menggandakan lagi untuk loop mulus. */}
        <StsMarquee durasiDetik={60} ratakan="items-center">
          {STS_REELS.map((reel) => (
            <KartuReel key={`a-${reel.perusahaan}`} reel={reel} />
          ))}
          {STS_REELS.map((reel) => (
            <KartuReel key={`b-${reel.perusahaan}`} reel={reel} />
          ))}
        </StsMarquee>
      </div>
    </section>
  );
}
