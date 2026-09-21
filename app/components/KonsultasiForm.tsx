'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import IsianJebakan, { bacaIsianJebakan } from './IsianJebakan';
import { useKodeNegara } from './useKodeNegara';
import { kirimEventDataLayer } from '../lib/dataLayer';
import { isEmail, nomorTeleponWajar } from '../lib/formInput';
import {
  JENIS_KONSULTASI,
  TANTANGAN_MAX_LENGTH,
  TOPIK_KONSULTASI,
  WAKTU_MULAI,
  type JenisKonsultasi,
} from '../lib/konsultasi';

type KunciGalat = 'nama' | 'whatsapp' | 'email' | 'organisasi' | 'jabatan' | 'topik' | 'tantangan' | 'mulai';
type Galat = Partial<Record<KunciGalat, string>>;

/**
 * Pembungkus isian yang muncul dan hilang saat jenis konsultasi berpindah.
 *
 * Tingginya dianimasikan lewat `grid-template-rows` 0fr ke 1fr, bukan
 * `max-height` dengan angka tebakan: angka itu harus lebih besar daripada isi
 * tertinggi yang mungkin, dan sisanya terbayar sebagai jeda kosong di awal
 * animasi menutup. Cara ini mengukur tingginya sendiri.
 *
 * Didefinisikan di luar komponen, bukan di dalamnya: fungsi komponen yang
 * dibuat ulang tiap render akan dianggap React sebagai jenis elemen baru, jadi
 * isinya dipasang ulang dari nol setiap kali dan animasinya tidak pernah jalan.
 */
function Lipat({ tampil, children }: { tampil: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
        tampil ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      }`}
    >
      {/* min-h-0 wajib ada: tinggi minimum bawaan item grid adalah tinggi
          isinya, jadi tanpa ini barisnya tidak pernah benar-benar mengerut ke
          nol. overflow-hidden yang memotong isinya selama bergerak, sekaligus
          menelan jarak bawah di dalamnya waktu tertutup, supaya tidak
          meninggalkan celah kosong di antara isian lain.
          inert mencabutnya dari urutan tab dan dari pembaca layar saat
          tersembunyi: isian setinggi nol masih bisa difokus dengan Tab. */}
      <div className="min-h-0 overflow-hidden" inert={!tampil}>
        <div className="pb-6">{children}</div>
      </div>
    </div>
  );
}

export default function KonsultasiForm() {
  const router = useRouter();
  const [jenis, setJenis] = useState<JenisKonsultasi>('Personal');
  const corporate = jenis === 'Corporate';
  const [isian, setIsian] = useState({
    nama: '',
    kodeNegara: 'ID',
    whatsapp: '',
    email: '',
    organisasi: '',
    jabatan: '',
    topik: '',
    tantangan: '',
    mulai: '',
  });
  const [galat, setGalat] = useState<Galat>({});
  const [mengirim, setMengirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState('');

  // Di-destructure, bukan dipakai sebagai satu objek: ref yang masih menempel
  // di objek hasil membuat setiap pembacaan properti lain terbaca sebagai akses
  // ref saat render oleh aturan react-hooks/refs.
  const {
    terbuka,
    setTerbuka,
    kueri,
    setKueri,
    aktif,
    setAktif,
    wadahRef,
    pemicuRef,
    daftarRef,
    hasilCari,
    terpilih,
    tutup,
    pilih,
    tekanTombol,
  } = useKodeNegara(isian.kodeNegara, (kode) =>
    setIsian((prev) => ({ ...prev, kodeNegara: kode }))
  );

  const namaRef = useRef<HTMLInputElement>(null);
  const whatsappRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const organisasiRef = useRef<HTMLInputElement>(null);
  const jabatanRef = useRef<HTMLInputElement>(null);
  const topikRef = useRef<HTMLSelectElement>(null);
  const tantanganRef = useRef<HTMLTextAreaElement>(null);
  const mulaiRef = useRef<HTMLSelectElement>(null);

  const ubah = (kunci: keyof typeof isian, nilai: string) => {
    setIsian((prev) => ({ ...prev, [kunci]: nilai }));
    if (kunci in galat) setGalat((prev) => ({ ...prev, [kunci]: undefined }));
  };

  /**
   * Berpindah jenis membuang galat pada isian yang aturannya ikut berubah.
   * Tanpa ini form terlihat menolak isian yang sudah tidak wajib lagi, atau
   * yang sudah hilang sama sekali dari layar.
   */
  const pilihJenis = (pilihan: JenisKonsultasi) => {
    setJenis(pilihan);
    setGalat((prev) => ({ ...prev, email: undefined, organisasi: undefined, jabatan: undefined }));
  };

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    // Dibaca sebelum await pertama: React melepas currentTarget setelahnya.
    const situs = bacaIsianJebakan(e.currentTarget as HTMLFormElement);
    if (mengirim) return;

    const nama = isian.nama.trim();
    const email = isian.email.trim();
    const organisasi = isian.organisasi.trim();
    // Isian ini tidak pernah tampil di form Personal, jadi nilainya tidak ikut
    // terkirim dari sana walau sempat terisi sebelum berpindah jenis.
    const jabatan = corporate ? isian.jabatan.trim() : '';
    const tantangan = isian.tantangan.trim();
    // Nol di depan dibuang: orang menulis "0812..." padahal kode negaranya
    // sudah terpilih di sebelah, dan "+62 0812..." bukan nomor siapa pun.
    const digit = isian.whatsapp.replace(/\D/g, '').replace(/^0+/, '');
    const nomorPenuh = `+${terpilih.dial}${digit}`;

    const baru: Galat = {};
    if (!nama) baru.nama = 'Nama lengkap wajib diisi.';
    if (!digit) baru.whatsapp = 'Nomor WhatsApp wajib diisi.';
    else if (!nomorTeleponWajar(nomorPenuh)) baru.whatsapp = 'Nomor WhatsApp tidak valid.';
    if (corporate && !email) baru.email = 'Email wajib diisi untuk konsultasi Corporate.';
    // Salah ketik tetap ditolak walau isiannya opsional: email yang keliru
    // membuat tim mengira punya jalur kedua yang sebenarnya tidak pernah sampai.
    else if (email && !isEmail(email)) baru.email = 'Format email tidak valid.';
    if (corporate && !organisasi) baru.organisasi = 'Nama perusahaan atau institusi wajib diisi.';
    if (corporate && !jabatan) baru.jabatan = 'Jabatan atau peran wajib diisi.';
    if (!isian.topik) baru.topik = 'Pilih dulu hal yang ingin didiskusikan.';
    if (!tantangan) baru.tantangan = 'Ceritakan dulu tantangan utamanya.';
    if (!isian.mulai) baru.mulai = 'Pilih dulu kapan ingin mulai.';

    setGalat(baru);
    if (Object.keys(baru).length > 0) {
      const urutan: [KunciGalat, React.RefObject<HTMLElement | null>][] = [
        ['nama', namaRef],
        ['whatsapp', whatsappRef],
        ['email', emailRef],
        ['organisasi', organisasiRef],
        ['jabatan', jabatanRef],
        ['topik', topikRef],
        ['tantangan', tantanganRef],
        ['mulai', mulaiRef],
      ];
      // Urutannya mengikuti susunan di layar, bukan urutan pemeriksaan di atas:
      // keduanya kebetulan sama sekarang, dan daftar ini yang menjaganya tetap
      // begitu kalau isiannya ditambah atau ditukar posisinya nanti.
      const pertama = urutan.find(([kunci]) => baru[kunci])?.[1];
      pertama?.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      pertama?.current?.focus();
      return;
    }

    setMengirim(true);
    setGalatKirim('');
    try {
      const res = await fetch('/api/konsultasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jenis,
          nama,
          whatsapp: nomorPenuh,
          email,
          organisasi,
          jabatan,
          topik: isian.topik,
          tantangan,
          mulai: isian.mulai,
          situs,
        }),
      });

      if (!res.ok) {
        // Pesan dari server dipakai apa adanya kalau ada: ia yang tahu bedanya
        // "terlalu banyak percobaan" dengan "belum tersimpan, kirim ulang".
        const balasan: unknown = await res.json().catch(() => null);
        const pesan =
          balasan && typeof balasan === 'object' && typeof (balasan as { error?: unknown }).error === 'string'
            ? (balasan as { error: string }).error
            : 'Maaf, terjadi kesalahan saat mengirim data. Silakan coba lagi.';
        setGalatKirim(pesan);
        return;
      }

      // Hanya setelah server menerima kirimannya. Isian jebakan yang terisi juga
      // dibalas sukses oleh server, jadi yang itu tidak ikut dihitung sebagai lead.
      if (!situs) {
        kirimEventDataLayer({ event: 'generate_lead', form_id: 'konsultasi_bisnis', layanan: isian.topik });
      }
      // Cookie penjaga halaman terima kasih baru ikut di balasan ini, jadi
      // perpindahannya dilakukan setelah balasan diterima, bukan sebelumnya.
      router.push('/konsultasi/terima-kasih');
    } catch (err) {
      console.error('Gagal mengirim form konsultasi:', err);
      setGalatKirim('Koneksi terputus saat mengirim. Periksa jaringan lalu coba lagi.');
    } finally {
      setMengirim(false);
    }
  };

  // Garis bawah, bukan kotak, supaya sama dengan CTAForm di beranda dan
  // /layanan. Namanya tetap `kotak` karena yang dimaksud kotak isiannya, bukan
  // gaya bingkainya.
  const kotak = (adaGalat: boolean) =>
    `w-full border-b-2 bg-transparent px-1 py-3 text-sm outline-none transition-colors placeholder:text-gray-400 focus:border-[#0A1E3F] ${
      adaGalat ? 'border-red-400' : 'border-gray-200'
    }`;

  // Label sengaja lebih kecil dan abu-abu, bukan navy setebal isiannya. Waktu
  // keduanya sama pekat, tiap isian terbaca sebagai dua baris yang sama
  // pentingnya, dan formulir sependek ini pun terlihat padat. Label tugasnya
  // menuntun, isian yang harus menonjol.
  const label = 'block text-[13px] font-medium text-gray-500 mb-1.5';
  // Label di sini polos, tanpa penanda wajib maupun opsional. Yang menegakkan
  // isian wajib adalah pesan galat di bawah isiannya saat tombol kirim ditekan,
  // dan itu muncul tepat di tempat orangnya sedang melihat.
  const pesanGalat = (kunci: KunciGalat) =>
    galat[kunci] ? <p className="mt-1.5 text-xs text-red-500">{galat[kunci]}</p> : null;

  return (
    <form onSubmit={kirim} noValidate className="@container">
      {/* Pilihan Personal atau Corporate. Tanpa label di atasnya: kedua
          tombolnya sudah menyebutkan dirinya sendiri, dan satu baris teks lagi
          cuma menambah tinggi formulir. aria-label tetap ada, karena yang
          memakai pembaca layar tidak melihat susunan itu dan butuh tahu
          pilihan ini soal apa. */}
      <div className="mb-6">
        {/* role="radiogroup" dan bukan dua tombol biasa: bagi pembaca layar ini
            satu pilihan dengan dua kemungkinan, bukan dua aksi terpisah. */}
        <div
          role="radiogroup"
          aria-label="Anda mewakili siapa"
          className="relative grid grid-cols-2 rounded-xl bg-gray-100 p-1"
        >
          {/* Penanda yang benar-benar bergeser, bukan dua tombol yang bertukar
              warna. Lebarnya setengah wadah dikurangi padding, dan jarak
              gesernya persis selebar dirinya sendiri, jadi translate-x-full
              mendaratkannya tepat di sisi kanan tanpa angka ajaib. Yang
              dianimasikan transform, bukan left, supaya tidak memicu layout
              ulang di tiap frame.
              motion-reduce mematikannya untuk yang menyetel sistemnya begitu:
              gerak yang berjalan sendiri memicu pusing pada sebagian orang. */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm ring-1 ring-black/5 transition-transform duration-300 ease-out motion-reduce:transition-none ${
              corporate ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          {JENIS_KONSULTASI.map((pilihan) => {
            // Bukan `aktif`: nama itu sudah dipakai penanda baris dropdown
            // negara di atas, dan dua arti untuk satu nama di satu berkas
            // adalah cara termurah membuat orang berikutnya salah baca.
            const dipilih = jenis === pilihan;
            return (
              <button
                key={pilihan}
                type="button"
                role="radio"
                aria-checked={dipilih}
                onClick={() => pilihJenis(pilihan)}
                // Yang terpilih ditandai dua hal sekaligus, bukan cuma satu:
                // penanda putihnya di belakang, dan teksnya yang menghitam jadi
                // navy. Kalau cuma warna latar, pembeda satu-satunya adalah
                // sesuatu yang tidak terlihat oleh sebagian orang buta warna.
                className={`relative z-10 rounded-lg py-3 text-sm font-semibold transition-colors duration-300 ${
                  dipilih ? 'text-[#0A1E3F]' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {pilihan}
              </button>
            );
          })}
        </div>
      </div>

      {/* Isian pendek dipasangkan dua per baris, dan menumpuk lagi kalau
          sempit. Ini yang menahan formulir sepanjang delapan baris tetap
          terlihat selesai dalam satu layar, tanpa membuang isian apa pun.
          Ambangnya container query (@md), bukan lebar layar (sm): formulir ini
          menempati separuh kartu mulai dari 768px, jadi ukuran layar justru
          berbanding terbalik dengan ruang yang benar-benar tersedia di sini.
          Dengan sm, rentang 768px sampai sekitar 1100px memampatkan dua isian
          ke panel yang lebarnya tinggal separuh. */}
      <div className="mb-6 grid gap-x-5 gap-y-6 @md:grid-cols-2">
        {/* Nama lengkap */}
        <div>
          <label htmlFor="konsultasi-nama" className={label}>
            Nama Lengkap
          </label>
          <input
            ref={namaRef}
            id="konsultasi-nama"
            type="text"
            autoComplete="name"
            placeholder="Masukkan nama lengkap Anda"
            value={isian.nama}
            onChange={(e) => ubah('nama', e.target.value)}
            className={kotak(Boolean(galat.nama))}
          />
          {pesanGalat('nama')}
        </div>

        {/* WhatsApp dengan pemilih kode negara */}
        <div>
          <label htmlFor="konsultasi-whatsapp" className={label}>
            Nomor WhatsApp
          </label>
          <div
            className={`flex items-center border-b-2 transition-colors focus-within:border-[#0A1E3F] ${
              galat.whatsapp ? 'border-red-400' : 'border-gray-200'
            }`}
          >
            <div className="relative shrink-0" ref={wadahRef}>
              <button
                ref={pemicuRef}
                type="button"
                onClick={() => (terbuka ? tutup() : setTerbuka(true))}
                className="flex cursor-pointer items-center gap-1.5 py-3 pl-1 pr-3 text-sm text-gray-600 outline-none"
                // Kode dialnya adalah teks yang terlihat di tombol, jadi ia harus
                // ikut di nama aksesibelnya: pengguna kendali suara yang menyebut
                // apa yang dilihatnya ("plus enam dua") kalau tidak akan memanggil
                // kontrol yang namanya lain sama sekali.
                aria-label={`Pilih kode negara, saat ini +${terpilih.dial}`}
                aria-expanded={terbuka}
              >
                {/* <img> biasa, sama seperti di CTAForm: next/image akan menuntut
                    flagcdn.com masuk remotePatterns dan melewatkan SVG 20x14 ke
                    /_next/image, satu permintaan per bendera untuk berkas yang
                    sudah lebih kecil daripada perjalanannya sendiri. loading="lazy"
                    yang menahannya keluar dari jalur kritis. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://flagcdn.com/${terpilih.iso2.toLowerCase()}.svg`}
                  alt={terpilih.name}
                  loading="lazy"
                  decoding="async"
                  className="h-3.5 w-5 shrink-0 rounded-sm object-cover"
                />
                <span>+{terpilih.dial}</span>
                <svg
                  className={`h-3 w-3 text-gray-400 transition-transform ${terbuka ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {terbuka && (
                <div className="absolute left-0 top-full z-20 mt-2 w-64 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
                  <div className="border-b border-gray-100 p-2">
                    <input
                      type="text"
                      // Langsung fokus karena alasan orang membuka dropdown ini
                      // hampir selalu mencari satu negara di antara ~180 pilihan.
                      autoFocus
                      value={kueri}
                      onChange={(e) => {
                        setKueri(e.target.value);
                        setAktif(0);
                      }}
                      onKeyDown={tekanTombol}
                      placeholder="Cari negara atau kode, mis. +60"
                      aria-label="Cari negara"
                      role="combobox"
                      aria-expanded
                      aria-controls="konsultasi-daftar-negara"
                      aria-activedescendant={
                        hasilCari[aktif] ? `konsultasi-negara-${hasilCari[aktif].iso2}` : undefined
                      }
                      autoComplete="off"
                      className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none placeholder:text-gray-400 focus:border-[#0A1E3F]"
                    />
                  </div>
                  <ul
                    ref={daftarRef}
                    id="konsultasi-daftar-negara"
                    role="listbox"
                    aria-label="Kode negara"
                    className="max-h-60 overflow-y-auto py-1"
                  >
                    {hasilCari.length === 0 && (
                      <li className="px-3 py-3 text-sm text-gray-400">Negara tidak ditemukan.</li>
                    )}
                    {hasilCari.map((c, i) => (
                      <li
                        key={c.iso2}
                        id={`konsultasi-negara-${c.iso2}`}
                        data-index={i}
                        role="option"
                        aria-selected={c.iso2 === isian.kodeNegara}
                        onClick={() => pilih(c.iso2)}
                        onMouseEnter={() => setAktif(i)}
                        className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${
                          i === aktif ? 'bg-gray-100' : ''
                        } ${c.iso2 === isian.kodeNegara ? 'font-semibold' : ''}`}
                      >
                        {/* Alasan yang sama dengan tombol di atas, dikali jumlah negara. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://flagcdn.com/${c.iso2.toLowerCase()}.svg`}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-3.5 w-5 shrink-0 rounded-sm object-cover"
                        />
                        <span className="flex-1 truncate text-gray-700">{c.name}</span>
                        <span className="text-gray-500">+{c.dial}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <input
              ref={whatsappRef}
              id="konsultasi-whatsapp"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="8123456789"
              value={isian.whatsapp}
              onChange={(e) => ubah('whatsapp', e.target.value.replace(/[^\d]/g, ''))}
              className="min-w-0 flex-1 border-none bg-transparent px-1 py-3 text-sm outline-none placeholder:text-gray-400"
            />
          </div>
          {pesanGalat('whatsapp')}
        </div>
      </div>

      <div className="mb-6 grid gap-x-5 gap-y-6 @md:grid-cols-2">
        {/* Email: wajib untuk Corporate, boleh dilewati untuk Personal. */}
        <div>
          <label htmlFor="konsultasi-email" className={label}>
            Email
          </label>
          <input
            ref={emailRef}
            id="konsultasi-email"
            type="email"
            autoComplete="email"
            placeholder={corporate ? 'Email kantor yang aktif' : 'Masukkan alamat email Anda'}
            value={isian.email}
            onChange={(e) => ubah('email', e.target.value)}
            className={kotak(Boolean(galat.email))}
          />
          {pesanGalat('email')}
        </div>

        {/* Organisasi: pertanyaan yang sama, tuntutan yang berbeda per jenis. */}
        <div>
          <label htmlFor="konsultasi-organisasi" className={label}>
            {corporate ? 'Nama Perusahaan / Institusi' : 'Nama Bisnis / Usaha'}
          </label>
          <input
            ref={organisasiRef}
            id="konsultasi-organisasi"
            type="text"
            autoComplete="organization"
            placeholder={
              corporate ? 'Masukkan nama perusahaan atau institusi' : 'Isi kalau usahanya sudah berjalan'
            }
            value={isian.organisasi}
            onChange={(e) => ubah('organisasi', e.target.value)}
            className={kotak(Boolean(galat.organisasi))}
          />
          {pesanGalat('organisasi')}
        </div>
      </div>

      {/* Jabatan: hanya ada di Corporate. Di Personal pertanyaannya tidak
          bermakna, dan tanpa itu form perorangan jadi satu baris lebih pendek. */}
      <Lipat tampil={corporate}>
        <label htmlFor="konsultasi-jabatan" className={label}>
          Jabatan / Peran
        </label>
        <input
          ref={jabatanRef}
          id="konsultasi-jabatan"
          type="text"
          autoComplete="organization-title"
          placeholder="Contoh: Direktur, Kepala Pemasaran, Manajer HR"
          value={isian.jabatan}
          onChange={(e) => ubah('jabatan', e.target.value)}
          className={kotak(Boolean(galat.jabatan))}
        />
        {pesanGalat('jabatan')}
      </Lipat>

      <div className="mb-6 grid gap-x-5 gap-y-6 @md:grid-cols-2">
        {/* Topik */}
        <div>
          <label htmlFor="konsultasi-topik" className={label}>
            Apa yang ingin didiskusikan?
          </label>
          <div className="relative">
            <select
              ref={topikRef}
              id="konsultasi-topik"
              value={isian.topik}
              onChange={(e) => ubah('topik', e.target.value)}
              className={`${kotak(Boolean(galat.topik))} appearance-none pr-8 ${
                isian.topik ? 'text-[#0A1E3F]' : 'text-gray-400'
              }`}
            >
              <option value="">Pilih topik konsultasi</option>
              {TOPIK_KONSULTASI.map((topik) => (
                <option key={topik} value={topik} className="text-[#0A1E3F]">
                  {topik}
                </option>
              ))}
            </select>
            <svg
              className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
          {pesanGalat('topik')}
        </div>

        {/* Kapan mulai */}
        <div>
          <label htmlFor="konsultasi-mulai" className={label}>
            Kapan ingin mulai?
          </label>
          <div className="relative">
            <select
              ref={mulaiRef}
              id="konsultasi-mulai"
              value={isian.mulai}
              onChange={(e) => ubah('mulai', e.target.value)}
              className={`${kotak(Boolean(galat.mulai))} appearance-none pr-8 ${
                isian.mulai ? 'text-[#0A1E3F]' : 'text-gray-400'
              }`}
            >
              <option value="">Pilih perkiraan waktu</option>
              {WAKTU_MULAI.map((waktu) => (
                <option key={waktu} value={waktu} className="text-[#0A1E3F]">
                  {waktu}
                </option>
              ))}
            </select>
            <svg
              className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
          {pesanGalat('mulai')}
        </div>
      </div>

      {/* Tantangan */}
      <div className="mb-6">
        <label htmlFor="konsultasi-tantangan" className={label}>
          Apa tantangan utama saat ini?
        </label>
        <textarea
          ref={tantanganRef}
          id="konsultasi-tantangan"
          rows={3}
          maxLength={TANTANGAN_MAX_LENGTH}
          placeholder={
            corporate
              ? 'Ceritakan singkat kondisi perusahaan dan hambatan yang sedang dihadapi'
              : 'Ceritakan singkat kondisi usaha dan hambatan yang sedang dihadapi'
          }
          value={isian.tantangan}
          onChange={(e) => ubah('tantangan', e.target.value)}
          // resize-y tetap ada, tapi dipagari min dan max. Tanpa batas atas,
          // pegangan di pojoknya bisa ditarik sampai ribuan piksel dan
          // formulirnya jadi satu kotak kosong raksasa dengan tombol kirim
          // terdorong jauh ke bawah layar. Browser menghormati max-height saat
          // menarik, jadi pagarnya cukup di CSS dan tidak perlu JavaScript.
          className={`${kotak(Boolean(galat.tantangan))} min-h-24 max-h-60 resize-y`}
        />
        {pesanGalat('tantangan')}
      </div>

      {galatKirim && (
        // role="alert" supaya pembaca layar mengumumkannya: kegagalan kirim
        // muncul jauh dari tempat mata sedang tertuju, yaitu tombolnya.
        <p role="alert" className="mb-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {galatKirim}
        </p>
      )}

      <button
        type="submit"
        disabled={mengirim}
        className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A1E3F] py-4 text-sm font-bold text-white transition-colors hover:bg-[#1A365D] disabled:opacity-70"
      >
        {mengirim ? (
          <>
            <svg className="h-5 w-5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Mengirim...
          </>
        ) : (
          'Konsultasikan Kebutuhan Saya'
        )}
      </button>

      <p className="text-center text-xs text-gray-500">
        Tim kami menghubungi Anda lewat WhatsApp, biasanya dalam 1x24 jam kerja.
      </p>

      <IsianJebakan />
    </form>
  );
}
