'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Formulir penukaran hadiah bootcamp, dipasang di kartu pembelian halaman
 * detail kelas.
 *
 * Ada di halaman kelasnya sendiri dan bukan di satu halaman klaim terpisah
 * supaya peserta menukarkan haknya di tempat yang sama dengan tempat dia
 * membaca isi kelasnya, dan supaya yang bukan peserta melihat kelas ini memang
 * dijual, bukan barang bagi-bagi.
 *
 * Tertutup secara bawaan: pengunjung biasa hanya melihat satu baris teks, bukan
 * dua kolom isian yang tidak bisa dia isi.
 *
 * Formulirnya sendiri tampil sebagai popup, bukan mekar di dalam kartu beli:
 * dulu ia mekar tepat di bawah tombol "Beli Sekarang", dan itu pernah membuat
 * pembeli mengira penukaran ini bagian dari alur beli lalu benar-benar
 * membayar untuk sesuatu yang seharusnya gratis (satu order sampai harus
 * di-refund). Popup + kalimat "bukan bagian dari pembelian" di dalamnya
 * memisahkan dua alur ini dengan jelas.
 */

const WHATSAPP_PANITIA =
  'https://wa.me/6285211436032?text=' +
  encodeURIComponent('Halo, saya butuh bantuan menukarkan hadiah bootcamp saya.');

type Keadaan =
  | { tahap: 'diam' }
  | { tahap: 'kirim' }
  | { tahap: 'berhasil'; nama: string; sudahPernah: boolean }
  | { tahap: 'gagal'; pesan: string };

export default function ClaimBootcampGift({ slug }: { slug: string }) {
  const [terbuka, setTerbuka] = useState(false);
  const [kode, setKode] = useState('');
  const [wa, setWa] = useState('');
  const [email, setEmail] = useState('');
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: 'diam' });
  const kodeInputRef = useRef<HTMLInputElement>(null);

  /**
   * Nomor sertifikat dari `?klaim=`: halaman sertifikat menautkan ke sini
   * dengan kodenya sudah menempel.
   *
   * Datangnya lewat tautan, jadi formulirnya langsung terbuka dan terisi:
   * peserta membuka tautan itu dari WhatsApp di ponsel, dan menyalin kode
   * delapan huruf antar-aplikasi di layar kecil adalah langkah yang paling
   * mungkin membuat orang berhenti di tengah jalan.
   *
   * Dibaca di sini, bukan diterima sebagai prop dari page.tsx: membacanya di
   * server membuat seluruh rute /e-course/[slug] jadi dinamis. `window.location`
   * dipakai alih-alih useSearchParams supaya komponen ini tidak perlu duduk di
   * dalam Suspense, yang berarti barisnya hilang dari HTML statis.
   */
  useEffect(() => {
    const dariTautan = new URLSearchParams(window.location.search).get('klaim');
    if (!dariTautan) return;
    /* eslint-disable react-hooks/set-state-in-effect -- membaca URL browser, bukan menurunkan state dari props */
    setKode(dariTautan);
    setTerbuka(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!terbuka) return;

    kodeInputRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTerbuka(false);
    };
    document.addEventListener('keydown', onKeyDown);

    // Sama seperti PaymentSuccessDialog: kunci scroll halaman di belakang dan
    // sembunyikan tombol WhatsApp mengambang, supaya popup ini tidak berebut
    // sentuhan dengan elemen lain di layar sempit.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove('modal-open');
    };
  }, [terbuka]);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (keadaan.tahap === 'kirim') return;
    setKeadaan({ tahap: 'kirim' });
    try {
      const res = await fetch('/api/bootcamp-klaim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, kode, email, wa }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setKeadaan({
          tahap: 'gagal',
          pesan: data?.error ?? 'Penukaran gagal. Coba lagi sebentar lagi.',
        });
        return;
      }
      setKeadaan({
        tahap: 'berhasil',
        nama: data?.nama ?? '',
        sudahPernah: Boolean(data?.sudahPernah),
      });
    } catch {
      setKeadaan({ tahap: 'gagal', pesan: 'Koneksi terputus. Coba lagi sebentar lagi.' });
    }
  }

  if (keadaan.tahap === 'berhasil') {
    return (
      <div className="mt-6 pt-6 border-t border-gray-100">
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-5 py-4">
          <p className="font-bold text-emerald-900 mb-1">
            {keadaan.sudahPernah ? 'Akses dikirim ulang' : 'Berhasil ditukarkan'}
          </p>
          <p className="text-sm text-emerald-800 leading-relaxed">
            {keadaan.nama ? `Halo ${keadaan.nama}, materi` : 'Materi'} ini sudah dibuka untuk{' '}
            <strong className="break-all">{email}</strong>. Google mengirim undangannya ke email
            itu. Cek juga folder spam kalau belum masuk dalam beberapa menit. Materinya dibuka
            sambil login dengan email tersebut.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 pt-6 border-t border-gray-100">
      <button
        type="button"
        onClick={() => setTerbuka(true)}
        className="w-full rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-left transition-colors hover:bg-emerald-100/70"
      >
        <span className="block text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-1">
          Hadiah Bootcamp
        </span>
        <span className="block text-sm font-bold text-emerald-900">
          Peserta bootcamp? Tukarkan gratis
        </span>
        <span className="block text-xs text-emerald-800/80 mt-1 leading-relaxed">
          Pakai nomor sertifikat dari pesan WhatsApp panitia.
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 mt-2">
          Klik di sini untuk menukarkan
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </span>
      </button>

      {terbuka && (
        <div
          className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-[#0A1E3F]/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="klaim-hadiah-title"
          onClick={() => setTerbuka(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-1">
              <p id="klaim-hadiah-title" className="text-sm font-bold text-[#0A1E3F]">
                Tukarkan Hadiah Bootcamp
              </p>
              <button
                type="button"
                onClick={() => setTerbuka(false)}
                aria-label="Tutup"
                className="shrink-0 -mt-1 -mr-1 p-1.5 rounded-lg text-[#6B7280] hover:bg-gray-100 hover:text-[#0A1E3F] transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {/* Baris ini yang membedakan popup ini dari alur beli: jelas
                tertulis supaya tidak lagi ada yang membayar untuk sesuatu
                yang seharusnya gratis. */}
            <p className="text-xs font-semibold text-emerald-700 mb-3">
              Gratis untuk peserta bootcamp, bukan bagian dari pembelian kelas ini.
            </p>
            <p className="text-xs text-[#6B7280] leading-relaxed mb-4">
              Masukkan nomor sertifikat dari pesan WhatsApp panitia, lalu empat digit terakhir
              nomor WhatsApp yang Anda isi saat mendaftar bootcamp. Materinya dibuka lewat akun
              Google, jadi isi email Google yang Anda pakai.
            </p>

            <form onSubmit={kirim}>
              <label className="block text-xs font-medium text-[#6B7280] mb-1" htmlFor="kode-sertifikat">
                Nomor sertifikat
              </label>
              <input
                id="kode-sertifikat"
                ref={kodeInputRef}
                value={kode}
                onChange={(e) => setKode(e.target.value)}
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="SERT-XXXXXXXX"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-[#F5821F]/40 focus:border-[#F5821F]"
              />

              {/* Nomor sertifikat tercetak di lembar sertifikat dan ikut
                  ter-encode di QR-nya, dan lembar itu memang dibuat untuk
                  dibagikan. Empat digit ini satu-satunya syarat yang TIDAK ikut
                  terbawa saat sertifikatnya difoto dan diposting. Alasan
                  lengkapnya di app/lib/bootcampKlaim.ts. */}
              <label className="block text-xs font-medium text-[#6B7280] mb-1" htmlFor="wa-klaim">
                4 digit terakhir WhatsApp
              </label>
              <input
                id="wa-klaim"
                value={wa}
                onChange={(e) => setWa(e.target.value.replace(/\D/g, '').slice(0, 4))}
                required
                // Memunculkan papan angka di HP, tempat hampir semua peserta
                // membuka tautan ini.
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder="7890"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm mb-3 tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-[#F5821F]/40 focus:border-[#F5821F]"
              />

              <label className="block text-xs font-medium text-[#6B7280] mb-1" htmlFor="email-klaim">
                Email Google
              </label>
              <input
                id="email-klaim"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="nama@gmail.com"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-[#F5821F]/40 focus:border-[#F5821F]"
              />

              {keadaan.tahap === 'gagal' && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 mb-4">
                  <p className="text-sm text-red-800 leading-relaxed">{keadaan.pesan}</p>
                  <a
                    href={WHATSAPP_PANITIA}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-red-900 underline underline-offset-2 font-medium"
                  >
                    Hubungi panitia
                  </a>
                </div>
              )}

              <button
                type="submit"
                disabled={keadaan.tahap === 'kirim'}
                className="w-full bg-[#0A1E3F] text-white py-3.5 rounded-xl font-bold hover:bg-[#0A1E3F]/90 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {keadaan.tahap === 'kirim' ? 'Memproses…' : 'Tukarkan Sekarang'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
