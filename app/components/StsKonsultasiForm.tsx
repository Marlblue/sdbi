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
  /** Terisi hanya kalau industri = "Lainnya". Digabung server-side sebelum masuk sheet. */
  industriLainnya: string;
  solusi: string;
  /** Terisi hanya kalau solusi = "Lainnya". */
  solusiLainnya: string;
  kebutuhan: string;
}

type Kolom = keyof Isian;

/** Nilai yang membuka isian bebas di sebelahnya; harus sama persis dengan daftar di stsLanding.ts. */
const LAINNYA = 'Lainnya';

const KOSONG: Isian = {
  nama: '',
  whatsapp: '',
  email: '',
  perusahaan: '',
  ukuran: '',
  industri: '',
  industriLainnya: '',
  solusi: '',
  solusiLainnya: '',
  kebutuhan: '',
};

/**
 * Id elemen tiap isian. Satu tempat karena dipakai tiga kali untuk hal yang
 * harus cocok: `htmlFor` pada label, `aria-describedby` ke pesan galatnya, dan
 * lompatan ke isian bermasalah saat kiriman ditolak.
 */
const ID: Record<Kolom, string> = {
  nama: 'sts-nama',
  whatsapp: 'sts-whatsapp',
  email: 'sts-email',
  perusahaan: 'sts-perusahaan',
  ukuran: 'sts-ukuran',
  industri: 'sts-industri',
  industriLainnya: 'sts-industri-lainnya',
  solusi: 'sts-solusi',
  solusiLainnya: 'sts-solusi-lainnya',
  kebutuhan: 'sts-kebutuhan',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sama dengan pemeriksaan di app/api/midtrans/transaction: 08xx, 628xx, atau +628xx. */
const WHATSAPP_REGEX = /^(\+62|62|0)8[0-9]{7,11}$/;

const KEBUTUHAN_MAX = 2000;

/**
 * Isian nomor menerima apa pun yang biasa diketik orang (spasi, tanda hubung,
 * awalan +62), tapi karakter di luar itu ditolak saat diketik: lebih baik
 * huruf yang nyasar tidak pernah muncul daripada muncul lalu diprotes setelah
 * tombol kirim ditekan.
 */
function saringNomor(nilai: string): string {
  const plus = nilai.trimStart().startsWith('+') ? '+' : '';
  return plus + nilai.replace(/[^\d]/g, '');
}

const KELAS_ISIAN =
  'sts-input w-full text-base leading-6 text-sts-on-surface placeholder:text-[#9a9a9a]';

function Bidang({
  id,
  label,
  galat,
  bantuan,
  children,
}: {
  id: string;
  label: string;
  galat?: string;
  bantuan?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      {/* Label mengalir normal dengan jarak ke isian, bukan diposisikan absolut
          di atasnya: versi sebelumnya menaruh label dan teks isian di baris yang
          sama, dan pada <select> keduanya saling menindih. */}
      <label
        htmlFor={id}
        className="mb-2 block text-xs font-semibold uppercase leading-4 tracking-[0.1em] text-sts-tertiary"
      >
        {label}
      </label>
      {children}
      {galat ? (
        <p id={`${id}-galat`} role="alert" className="mt-1.5 text-sm leading-5 text-sts-primary">
          {galat}
        </p>
      ) : bantuan ? (
        <p id={`${id}-bantuan`} className="mt-1.5 text-xs leading-4 text-sts-tertiary">
          {bantuan}
        </p>
      ) : null}
    </div>
  );
}

function Pilihan({ daftar }: { daftar: StsPilihan[] }) {
  return (
    <>
      {/* Placeholder yang `disabled`: menahan kiriman tanpa pilihan walaupun
          `required` sudah dipasang, karena option pertama yang punya nilai akan
          terhitung terisi oleh browser. */}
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

function IkonCentang() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-8 w-8"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

export default function StsKonsultasiForm() {
  const [isian, setIsian] = useState<Isian>(KOSONG);
  const [galat, setGalat] = useState<Partial<Record<Kolom, string>>>({});
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [terkirim, setTerkirim] = useState(false);

  const ubah =
    (kolom: Kolom) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const nilai = kolom === 'whatsapp' ? saringNomor(e.target.value) : e.target.value;
      setIsian((sebelum) => {
        const sesudah = { ...sebelum, [kolom]: nilai };
        // Isian bebasnya ikut dikosongkan begitu pilihannya berpindah dari
        // "Lainnya": kalau tidak, keterangan yang sudah tidak berlaku tetap
        // terbawa ke spreadsheet tanpa terlihat lagi di layar.
        if (kolom === 'industri' && nilai !== LAINNYA) sesudah.industriLainnya = '';
        if (kolom === 'solusi' && nilai !== LAINNYA) sesudah.solusiLainnya = '';
        return sesudah;
      });
      // Galat dibersihkan begitu kolomnya disentuh lagi, supaya pesan merah
      // tidak menetap padahal orangnya sedang memperbaiki.
      setGalat((sebelum) => (sebelum[kolom] ? { ...sebelum, [kolom]: undefined } : sebelum));
    };

  function periksa(): Partial<Record<Kolom, string>> {
    const hasil: Partial<Record<Kolom, string>> = {};
    if (isian.nama.trim().length < 2) hasil.nama = 'Nama lengkap wajib diisi.';
    if (!WHATSAPP_REGEX.test(isian.whatsapp.replace(/\s/g, ''))) {
      hasil.whatsapp = 'Nomor belum benar. Contoh: 081234567890.';
    }
    if (!EMAIL_REGEX.test(isian.email.trim())) hasil.email = 'Format email belum benar.';
    if (!isian.perusahaan.trim()) hasil.perusahaan = 'Nama perusahaan wajib diisi.';
    if (!isian.ukuran) hasil.ukuran = 'Pilih ukuran perusahaan.';
    if (!isian.industri) hasil.industri = 'Pilih industri.';
    else if (isian.industri === LAINNYA && !isian.industriLainnya.trim()) {
      hasil.industriLainnya = 'Sebutkan industrinya.';
    }
    if (!isian.solusi) hasil.solusi = 'Pilih solusi yang dibutuhkan.';
    else if (isian.solusi === LAINNYA && !isian.solusiLainnya.trim()) {
      hasil.solusiLainnya = 'Sebutkan solusi yang dibutuhkan.';
    }
    // Tanpa panjang minimum: sengaja. Jawaban sependek "stok berantakan" sudah
    // cukup jadi bahan tim menghubungi balik, dan memaksa orang mengarang
    // kalimat lebih panjang cuma menambah alasan untuk menutup formulirnya.
    if (!isian.kebutuhan.trim()) {
      hasil.kebutuhan = 'Ceritakan kebutuhan bisnis perusahaan Anda.';
    }
    return hasil;
  }

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mengirim) return;

    const temuan = periksa();
    setGalat(temuan);
    const pertama = (Object.keys(KOSONG) as Kolom[]).find((kolom) => temuan[kolom]);
    if (pertama) {
      // Ke isian bermasalah yang paling atas, bukan sekadar memerahkan semuanya:
      // di form sepanjang ini yang salah bisa berada di luar layar. Dicari lewat
      // id, bukan ref, karena elemennya memang sudah punya id untuk `htmlFor`
      // dan ini berjalan di penangan submit, bukan saat render.
      const elemen = document.getElementById(ID[pertama]);
      elemen?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      elemen?.focus({ preventScroll: true });
      return;
    }

    setGalatKirim(null);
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
      setGalatKirim(err instanceof Error ? err.message : 'Pengiriman gagal. Silakan coba lagi.');
    } finally {
      setMengirim(false);
    }
  };

  if (terkirim) {
    return (
      <div className="overflow-hidden rounded-lg border border-sts-surface-variant bg-white shadow-sts-ambient">
        {/* Pita merah di atas: tanda selesai yang kelihatan dari jauh, sekaligus
            menutup kesan "halaman kosong" begitu formulir yang panjang tadi hilang. */}
        <div className="h-1.5 w-full bg-sts-primary" />
        <div className="px-6 py-12 text-center md:px-12 md:py-16">
          <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-sts-primary/10 text-sts-primary">
            <IkonCentang />
          </span>
          <h2 className="mb-3 text-2xl font-bold leading-8 tracking-[-0.01em] text-sts-on-surface md:text-[32px] md:leading-10">
            Permintaan Anda sudah kami terima
          </h2>
          <p className="mx-auto mb-8 max-w-[520px] text-base leading-6 text-sts-tertiary">
            Terima kasih, {isian.nama.trim().split(' ')[0]}. Tim Sinergi Tuntas Solusi akan
            mempelajari kebutuhan {isian.perusahaan.trim()} lebih dulu, lalu menghubungi Anda lewat
            WhatsApp atau email dalam 1 sampai 2 hari kerja.
          </p>

          <div className="mx-auto mb-8 max-w-[420px] rounded-lg bg-sts-surface-low px-6 py-2 text-left">
            {[
              ['Nama', isian.nama.trim()],
              ['Perusahaan', isian.perusahaan.trim()],
              // Yang ditampilkan keterangan bebasnya, bukan kata "Lainnya":
              // ringkasan ini gunanya supaya pengirim bisa memastikan yang
              // dikirim memang yang dia maksud.
              [
                'Solusi',
                isian.solusi === LAINNYA ? isian.solusiLainnya.trim() : isian.solusi,
              ],
              ['Email', isian.email.trim()],
            ].map(([label, nilai]) => (
              <div
                key={label}
                className="flex justify-between gap-4 border-b border-sts-surface-variant py-3 last:border-b-0"
              >
                <span className="text-sm leading-5 text-sts-tertiary">{label}</span>
                <span className="text-right text-sm font-semibold leading-5 text-sts-on-surface">
                  {nilai}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setIsian(KOSONG);
              setGalat({});
              setTerkirim(false);
            }}
            className="text-sm font-semibold leading-5 text-sts-primary underline underline-offset-4 transition-opacity hover:opacity-80"
          >
            Kirim permintaan lain
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative rounded-lg border border-sts-surface-variant bg-white p-6 shadow-sts-ambient transition-shadow duration-200 hover:shadow-sts-ambient-hover md:p-12">
      <div className="mb-10 text-center">
        <p className="mb-2 text-xs font-semibold uppercase leading-4 tracking-[0.1em] text-sts-tertiary">
          Sinergi Tuntas Solusi
        </p>
        <h2 className="mb-3 text-2xl font-bold leading-8 tracking-[-0.01em] text-sts-on-surface md:text-[32px] md:leading-10">
          Konsultasikan Kebutuhan Bisnis
        </h2>
        {/* Tanpa max-width: dibiarkan selebar kartunya supaya jatuh jadi dua
            baris seperti rancangan aslinya. Dipersempit sedikit saja, kalimatnya
            langsung pecah jadi tiga. */}
        <p className="text-base leading-6 text-sts-tertiary">
          Ceritakan kebutuhan, proses, atau tantangan operasional yang sedang dihadapi. Tim kami
          akan mempelajari kebutuhan tersebut untuk menentukan solusi yang relevan.
        </p>
      </div>

      {/* noValidate: pemeriksaannya dikerjakan sendiri supaya pesannya berbahasa
          Indonesia dan muncul di bawah isian yang salah, bukan sebagai gelembung
          bawaan browser yang hilang begitu diklik. */}
      <form className="space-y-8" onSubmit={kirim} noValidate>
        <Bidang id={ID.nama} label="Nama Lengkap" galat={galat.nama}>
          <input
            id={ID.nama}
            name="nama"
            type="text"
            autoComplete="name"
            placeholder="Nama lengkap Anda"
            maxLength={120}
            value={isian.nama}
            onChange={ubah('nama')}
            aria-invalid={Boolean(galat.nama)}
            aria-describedby={galat.nama ? 'sts-nama-galat' : undefined}
            className={KELAS_ISIAN}
          />
        </Bidang>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <Bidang
            id={ID.whatsapp}
            label="Nomor WhatsApp"
            galat={galat.whatsapp}
            bantuan="Contoh: 081234567890"
          >
            <input
              id={ID.whatsapp}
              name="whatsapp"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="081234567890"
              maxLength={20}
              value={isian.whatsapp}
              onChange={ubah('whatsapp')}
              aria-invalid={Boolean(galat.whatsapp)}
              aria-describedby={galat.whatsapp ? 'sts-whatsapp-galat' : 'sts-whatsapp-bantuan'}
              className={KELAS_ISIAN}
            />
          </Bidang>
          <Bidang id={ID.email} label="Email" galat={galat.email}>
            <input
              id={ID.email}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nama@perusahaan.com"
              maxLength={254}
              value={isian.email}
              onChange={ubah('email')}
              aria-invalid={Boolean(galat.email)}
              aria-describedby={galat.email ? 'sts-email-galat' : undefined}
              className={KELAS_ISIAN}
            />
          </Bidang>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <Bidang id={ID.perusahaan} label="Nama Perusahaan" galat={galat.perusahaan}>
            <input
              id={ID.perusahaan}
              name="perusahaan"
              type="text"
              autoComplete="organization"
              placeholder="PT Contoh Sejahtera"
              maxLength={120}
              value={isian.perusahaan}
              onChange={ubah('perusahaan')}
              aria-invalid={Boolean(galat.perusahaan)}
              aria-describedby={galat.perusahaan ? 'sts-perusahaan-galat' : undefined}
              className={KELAS_ISIAN}
            />
          </Bidang>
          <Bidang id={ID.ukuran} label="Ukuran Perusahaan" galat={galat.ukuran}>
            <select
              id={ID.ukuran}
              name="ukuran"
              value={isian.ukuran}
              onChange={ubah('ukuran')}
              aria-invalid={Boolean(galat.ukuran)}
              aria-describedby={galat.ukuran ? 'sts-ukuran-galat' : undefined}
              className={`${KELAS_ISIAN} sts-select ${isian.ukuran ? '' : 'sts-select-kosong'}`}
            >
              <Pilihan daftar={STS_UKURAN_PERUSAHAAN} />
            </select>
          </Bidang>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <Bidang id={ID.industri} label="Industri" galat={galat.industri}>
            <select
              id={ID.industri}
              name="industri"
              value={isian.industri}
              onChange={ubah('industri')}
              aria-invalid={Boolean(galat.industri)}
              aria-describedby={galat.industri ? 'sts-industri-galat' : undefined}
              className={`${KELAS_ISIAN} sts-select ${isian.industri ? '' : 'sts-select-kosong'}`}
            >
              <Pilihan daftar={STS_INDUSTRI} />
            </select>
          </Bidang>
          <Bidang id={ID.solusi} label="Solusi yang Dibutuhkan" galat={galat.solusi}>
            <select
              id={ID.solusi}
              name="solusi"
              value={isian.solusi}
              onChange={ubah('solusi')}
              aria-invalid={Boolean(galat.solusi)}
              aria-describedby={galat.solusi ? 'sts-solusi-galat' : undefined}
              className={`${KELAS_ISIAN} sts-select ${isian.solusi ? '' : 'sts-select-kosong'}`}
            >
              <Pilihan daftar={STS_SOLUSI_DIBUTUHKAN} />
            </select>
          </Bidang>
        </div>

        {/* Muncul hanya saat "Lainnya" dipilih. Tanpa ini, satu-satunya jejak yang
            sampai ke tim cuma kata "Lainnya", yang tidak memberi tahu apa pun
            tentang kebutuhan calon klien. */}
        {(isian.industri === LAINNYA || isian.solusi === LAINNYA) && (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {isian.industri === LAINNYA && (
              <Bidang
                id={ID.industriLainnya}
                label="Sebutkan Industrinya"
                galat={galat.industriLainnya}
              >
                <input
                  id={ID.industriLainnya}
                  name="industriLainnya"
                  type="text"
                  placeholder="Contoh: Agrikultur, Otomotif, Media"
                  maxLength={120}
                  value={isian.industriLainnya}
                  onChange={ubah('industriLainnya')}
                  aria-invalid={Boolean(galat.industriLainnya)}
                  aria-describedby={
                    galat.industriLainnya ? 'sts-industri-lainnya-galat' : undefined
                  }
                  className={KELAS_ISIAN}
                />
              </Bidang>
            )}
            {isian.solusi === LAINNYA && (
              <Bidang
                id={ID.solusiLainnya}
                label="Sebutkan Solusi yang Dibutuhkan"
                galat={galat.solusiLainnya}
              >
                <input
                  id={ID.solusiLainnya}
                  name="solusiLainnya"
                  type="text"
                  placeholder="Contoh: Sistem antrean, Dashboard produksi"
                  maxLength={120}
                  value={isian.solusiLainnya}
                  onChange={ubah('solusiLainnya')}
                  aria-invalid={Boolean(galat.solusiLainnya)}
                  aria-describedby={galat.solusiLainnya ? 'sts-solusi-lainnya-galat' : undefined}
                  className={KELAS_ISIAN}
                />
              </Bidang>
            )}
          </div>
        )}

        <Bidang
          id={ID.kebutuhan}
          label="Jelaskan Kebutuhan Bisnis Perusahaan"
          galat={galat.kebutuhan}
        >
          <textarea
            id={ID.kebutuhan}
            name="kebutuhan"
            rows={4}
            placeholder="Contoh: stok antar cabang sering selisih dan rekapnya masih manual."
            maxLength={KEBUTUHAN_MAX}
            value={isian.kebutuhan}
            onChange={ubah('kebutuhan')}
            aria-invalid={Boolean(galat.kebutuhan)}
            aria-describedby={galat.kebutuhan ? 'sts-kebutuhan-galat' : undefined}
            className={`${KELAS_ISIAN} resize-none`}
          />
          {/* Muncul hanya saat sisanya mulai menipis: penghitung yang selalu
              tampil cuma jadi gangguan selama batasnya masih jauh. */}
          {isian.kebutuhan.length > KEBUTUHAN_MAX - 200 && (
            <p className="mt-1.5 text-right text-xs leading-4 text-sts-tertiary">
              {KEBUTUHAN_MAX - isian.kebutuhan.length} karakter tersisa
            </p>
          )}
        </Bidang>

        {galatKirim && (
          <p
            role="alert"
            className="rounded border border-sts-primary/30 bg-sts-primary/5 px-4 py-3 text-sm leading-5 text-sts-primary"
          >
            {galatKirim}
          </p>
        )}

        <div className="pt-2 text-center">
          <button
            type="submit"
            disabled={mengirim}
            className="w-full rounded-[4px] bg-sts-primary px-6 py-3.5 text-sm font-semibold uppercase leading-5 tracking-[0.02em] text-white transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 md:w-[60%] md:hover:scale-[1.02]"
          >
            {mengirim ? 'Mengirim...' : 'Mulai Konsultasi'}
          </button>
          <p className="mt-4 text-xs leading-4 text-sts-tertiary">
            Data Anda hanya dipakai untuk menindaklanjuti permintaan konsultasi ini.
          </p>
        </div>
      </form>
    </div>
  );
}
