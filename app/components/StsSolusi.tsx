import StsMarquee from './StsMarquee';
import { STS_KARTU_SOLUSI } from '../lib/stsLanding';

export default function StsSolusi() {
  return (
    <section className="bg-sts-surface-low px-4 py-12 md:px-16">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-6 text-center">
          <p className="mb-2 text-xs font-semibold uppercase leading-4 tracking-[0.1em] text-sts-tertiary">
            Solusi Sistem yang Memudahkan Proses Bisnis
          </p>
          <h2 className="mb-3 text-2xl font-bold leading-8 tracking-[-0.01em] text-sts-on-surface md:text-[32px] md:leading-10">
            Solusi Terintegrasi untuk Mendukung Transformasi Bisnis
          </h2>
          <p className="text-base leading-6 text-sts-tertiary">
            Optimalkan berbagai proses bisnis melalui solusi teknologi yang terintegrasi dan
            disesuaikan dengan kebutuhan perusahaan.
          </p>
        </div>

        <StsMarquee durasiDetik={38}>
          {STS_KARTU_SOLUSI.map((kartu) => (
            <article
              key={kartu.judul}
              // 340px lebih lebar daripada ruang yang tersisa di layar 360px
              // (dikurangi padding kiri-kanan tinggal 328px), jadi kartunya
              // terpotong di ponsel kecil. Menyempit dulu, melebar dari sm.
              className="flex w-[272px] flex-shrink-0 flex-col justify-between rounded-lg border border-[#d9d9d9] bg-white p-6 shadow-sts-ambient transition-shadow sm:w-[340px] hover:shadow-sts-ambient-hover"
            >
              <div>
                <h3 className="mb-3 text-2xl font-semibold leading-8 text-sts-on-surface">
                  {kartu.judul}
                </h3>
                <div className="mb-6 h-1 w-8 bg-sts-primary" />
                <p className="text-sm leading-5 text-sts-tertiary">{kartu.deskripsi}</p>
              </div>
            </article>
          ))}
        </StsMarquee>
      </div>
    </section>
  );
}
