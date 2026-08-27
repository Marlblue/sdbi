'use client';

import { useState } from 'react';

/**
 * Formulir penukaran hadiah bootcamp, dipasang di kartu pembelian halaman
 * detail kelas.
 *
 * Ada di halaman kelasnya sendiri dan bukan di satu halaman klaim terpisah
 * supaya peserta menukarkan haknya di tempat yang sama dengan tempat dia
 * membaca isi kelasnya — dan supaya yang bukan peserta melihat kelas ini memang
 * dijual, bukan barang bagi-bagi.
 *
 * Tertutup secara bawaan: pengunjung biasa hanya melihat satu baris teks, bukan
 * dua kolom isian yang tidak bisa dia isi.
 */

const WHATSAPP_PANITIA =
  'https://wa.me/6285211436032?text=' +
  encodeURIComponent('Halo, saya butuh bantuan menukarkan hadiah bootcamp saya.');

type Keadaan =
  | { tahap: 'diam' }
  | { tahap: 'kirim' }
  | { tahap: 'berhasil'; nama: string; sudahPernah: boolean }
  | { tahap: 'gagal'; pesan: string };

export default function ClaimBootcampGift({
  slug,
  kodeAwal = null,
}: {
  slug: string;
  /**
   * Nomor sertifikat dari `?klaim=` — halaman sertifikat menautkan ke sini
   * dengan kodenya sudah menempel.
   *
   * Datangnya lewat tautan, jadi formulirnya langsung terbuka dan terisi:
   * peserta membuka tautan itu dari WhatsApp di ponsel, dan menyalin kode
   * delapan huruf antar-aplikasi di layar kecil adalah langkah yang paling
   * mungkin membuat orang berhenti di tengah jalan.
   */
  kodeAwal?: string | null;
}) {
  const [terbuka, setTerbuka] = useState(Boolean(kodeAwal));
  const [kode, setKode] = useState(kodeAwal ?? '');
  const [email, setEmail] = useState('');
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: 'diam' });

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (keadaan.tahap === 'kirim') return;
    setKeadaan({ tahap: 'kirim' });
    try {
      const res = await fetch('/api/bootcamp-klaim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, kode, email }),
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
            itu — cek juga folder spam kalau belum masuk dalam beberapa menit. Materinya dibuka
            sambil login dengan email tersebut.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 pt-6 border-t border-gray-100">
      {!terbuka ? (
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
        </button>
      ) : (
        <form onSubmit={kirim}>
          <p className="text-sm font-bold text-[#0A1E3F] mb-1">Tukarkan Hadiah Bootcamp</p>
          <p className="text-xs text-[#6B7280] leading-relaxed mb-4">
            Masukkan nomor sertifikat dari pesan WhatsApp panitia. Materinya dibuka lewat akun
            Google, jadi isi email Google yang Anda pakai.
          </p>

          <label className="block text-xs font-medium text-[#6B7280] mb-1" htmlFor="kode-sertifikat">
            Nomor sertifikat
          </label>
          <input
            id="kode-sertifikat"
            value={kode}
            onChange={(e) => setKode(e.target.value)}
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="SERT-XXXXXXXX"
            className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-[#F5821F]/40 focus:border-[#F5821F]"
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
      )}
    </div>
  );
}
