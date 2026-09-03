'use client';

import { useState } from 'react';
import {
  STS_INDUSTRI,
  STS_SOLUSI_DIBUTUHKAN,
  STS_UKURAN_PERUSAHAAN,
  type StsPilihan,
} from '../lib/stsLanding';

interface Isian {
  nama: string;
  whatsapp: string;
  email: string;
  perusahaan: string;
  ukuran: string;
  industri: string;
  solusi: string;
  kebutuhan: string;
}

const KOSONG: Isian = {
  nama: '',
  whatsapp: '',
  email: '',
  perusahaan: '',
  ukuran: '',
  industri: '',
  solusi: '',
  kebutuhan: '',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const KELAS_ISIAN =
  'sts-input w-full text-base leading-6 text-sts-on-surface placeholder:text-sts-tertiary/60';
const KELAS_LABEL =
  'absolute left-0 top-0 text-xs font-semibold uppercase leading-4 tracking-[0.1em] text-sts-tertiary';

function Bidang({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative pt-2">
      <label className={KELAS_LABEL} htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

function Pilihan({ daftar }: { daftar: StsPilihan[] }) {
  return (
    <>
      {/* Placeholder kosong yang `disabled`: menahan kiriman tanpa pilihan
          walaupun `required` sudah dipasang, karena option pertama yang punya
          nilai akan terhitung terisi oleh browser. */}
      <option value="" disabled>
        Pilih salah satu
      </option>
      {daftar.map((pilihan) => (
        <option key={pilihan.nilai} value={pilihan.nilai}>
          {pilihan.label}
        </option>
      ))}
    </>
  );
}

export default function StsKonsultasiForm() {
  const [isian, setIsian] = useState<Isian>(KOSONG);
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [terkirim, setTerkirim] = useState(false);

  const ubah =
    (kunci: keyof Isian) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setIsian((sebelum) => ({ ...sebelum, [kunci]: e.target.value }));

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mengirim) return;

    // Diperiksa lagi di server; yang di sini cuma supaya pengisi tidak harus
    // menunggu satu putaran jaringan untuk tahu emailnya salah ketik.
    if (!EMAIL_REGEX.test(isian.email.trim())) {
      setGalat('Format email belum benar.');
      return;
    }

    setGalat(null);
    setMengirim(true);
    try {
      const res = await fetch('/api/sts-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...isian, halaman: window.location.pathname }),
      });
      if (!res.ok) {
        const data: unknown = await res.json().catch(() => null);
        const pesan =
          data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string'
            ? (data as { error: string }).error
            : 'Pengiriman gagal. Silakan coba lagi.';
        throw new Error(pesan);
      }
      setTerkirim(true);
    } catch (err) {
      console.error('Gagal mengirim form konsultasi STS:', err);
      setGalat(err instanceof Error ? err.message : 'Pengiriman gagal. Silakan coba lagi.');
    } finally {
      setMengirim(false);
    }
  };

  if (terkirim) {
    return (
      <div className="rounded-lg border border-sts-surface-variant bg-white p-6 text-center shadow-sts-ambient md:p-12">
        <h2 className="mb-3 text-2xl font-bold leading-8 text-sts-on-surface">
          Terima kasih, permintaan Anda sudah kami terima
        </h2>
        <p className="text-base leading-6 text-sts-tertiary">
          Tim Sinergi Tuntas Solusi akan menghubungi Anda lewat WhatsApp atau email untuk
          menindaklanjuti kebutuhan yang Anda sampaikan.
        </p>
      </div>
    );
  }

  return (
    <div className="relative rounded-lg border border-sts-surface-variant bg-white p-6 shadow-sts-ambient transition-shadow duration-200 hover:shadow-sts-ambient-hover md:p-12">
      <div className="mb-12 text-center">
        <p className="mb-2 text-xs font-semibold uppercase leading-4 tracking-[0.1em] text-sts-tertiary">
          Sinergi Tuntas Solusi
        </p>
        <h2 className="mb-3 text-2xl font-bold leading-8 tracking-[-0.01em] text-sts-on-surface md:text-[32px] md:leading-10">
          Konsultasikan Kebutuhan Bisnis
        </h2>
        <p className="text-base leading-6 text-sts-tertiary">
          Ceritakan kebutuhan, proses, atau tantangan operasional yang sedang dihadapi. Tim kami
          akan mempelajari kebutuhan tersebut untuk menentukan solusi yang relevan.
        </p>
      </div>

      <form className="space-y-12" onSubmit={kirim} noValidate>
        <Bidang id="sts-nama" label="Nama Lengkap">
          <input
            id="sts-nama"
            name="nama"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            value={isian.nama}
            onChange={ubah('nama')}
            className={KELAS_ISIAN}
          />
        </Bidang>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Bidang id="sts-whatsapp" label="Nomor WhatsApp">
            <input
              id="sts-whatsapp"
              name="whatsapp"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={25}
              value={isian.whatsapp}
              onChange={ubah('whatsapp')}
              className={KELAS_ISIAN}
            />
          </Bidang>
          <Bidang id="sts-email" label="Email">
            <input
              id="sts-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={isian.email}
              onChange={ubah('email')}
              className={KELAS_ISIAN}
            />
          </Bidang>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Bidang id="sts-perusahaan" label="Nama Perusahaan">
            <input
              id="sts-perusahaan"
              name="perusahaan"
              type="text"
              autoComplete="organization"
              required
              maxLength={120}
              value={isian.perusahaan}
              onChange={ubah('perusahaan')}
              className={KELAS_ISIAN}
            />
          </Bidang>
          <Bidang id="sts-ukuran" label="Ukuran Perusahaan">
            <select
              id="sts-ukuran"
              name="ukuran"
              required
              value={isian.ukuran}
              onChange={ubah('ukuran')}
              className={`${KELAS_ISIAN} appearance-none`}
            >
              <Pilihan daftar={STS_UKURAN_PERUSAHAAN} />
            </select>
          </Bidang>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Bidang id="sts-industri" label="Industri">
            <select
              id="sts-industri"
              name="industri"
              required
              value={isian.industri}
              onChange={ubah('industri')}
              className={`${KELAS_ISIAN} appearance-none`}
            >
              <Pilihan daftar={STS_INDUSTRI} />
            </select>
          </Bidang>
          <Bidang id="sts-solusi" label="Solusi yang Dibutuhkan">
            <select
              id="sts-solusi"
              name="solusi"
              required
              value={isian.solusi}
              onChange={ubah('solusi')}
              className={`${KELAS_ISIAN} appearance-none`}
            >
              <Pilihan daftar={STS_SOLUSI_DIBUTUHKAN} />
            </select>
          </Bidang>
        </div>

        <Bidang id="sts-kebutuhan" label="Jelaskan Kebutuhan Bisnis Perusahaan">
          <textarea
            id="sts-kebutuhan"
            name="kebutuhan"
            rows={4}
            required
            maxLength={2000}
            value={isian.kebutuhan}
            onChange={ubah('kebutuhan')}
            className={`${KELAS_ISIAN} resize-none`}
          />
        </Bidang>

        {galat && (
          // `role="alert"` supaya pembaca layar mengumumkannya begitu muncul:
          // tanpa itu, pengisi yang tidak melihat layar menekan tombol kirim
          // dan tidak mendapat kabar apa pun bahwa ada yang salah.
          <p role="alert" className="text-sm leading-5 text-sts-primary">
            {galat}
          </p>
        )}

        <div className="pt-3 text-center">
          <button
            type="submit"
            disabled={mengirim}
            className="w-full rounded-[4px] bg-sts-primary px-6 py-3 text-sm font-semibold uppercase leading-5 tracking-[0.02em] text-white transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 md:w-[60%] md:hover:scale-[1.02]"
          >
            {mengirim ? 'Mengirim...' : 'Mulai Konsultasi'}
          </button>
        </div>
      </form>
    </div>
  );
}
