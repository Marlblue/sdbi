'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import IsianJebakan, { bacaIsianJebakan } from './IsianJebakan';
import { lockPageScroll } from '../lib/scrollLock';
import { isEmail, nomorTeleponWajar } from '../lib/formInput';
import { tautanWajar } from '../lib/lamaranKarir';

interface FormLamaranProps {
  /** Slug lowongan. Judul posisinya ditentukan ulang di server dari nilai ini. */
  posisiSlug: string;
  posisi: string;
}

type KunciIsian = 'nama' | 'email' | 'whatsapp' | 'domisili' | 'tautanCv' | 'tautanPortofolio';
type Galat = Partial<Record<KunciIsian, string>>;

const ISIAN_KOSONG = {
  nama: '',
  email: '',
  whatsapp: '',
  domisili: '',
  tautanCv: '',
  tautanPortofolio: '',
  catatan: '',
};

const kelasInput =
  'w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-[#0A1E3F] placeholder:text-gray-400 focus:border-[#F5821F] focus:outline-none focus:ring-2 focus:ring-[#F5821F]/20 transition-colors';

const kelasLabel = 'block text-xs font-semibold text-[#0A1E3F] mb-1.5';

/**
 * Tombol lamar beserta formulirnya dalam satu dialog.
 *
 * Formulirnya tidak dipasang langsung di halaman karena isinya panjang: di
 * ponsel ia mendorong peringatan penipuan dan tautan kembali jauh ke bawah,
 * padahal keduanya justru yang perlu terbaca oleh orang yang belum memutuskan
 * melamar. Dialog membuat halamannya tetap bisa dibaca utuh, dan isian baru
 * muncul setelah orangnya memang memilih melamar.
 *
 * Isian disusun dua kolom dan dirapatkan supaya seluruh formulirnya muat dalam
 * satu layar laptop tanpa digulir: gulir di dalam dialog menyembunyikan tombol
 * kirim, dan formulir yang tombolnya tidak terlihat sering dikira belum selesai
 * dimuat. `overflow-y-auto` tetap ada sebagai jaring pengaman untuk layar yang
 * benar-benar pendek dan untuk ponsel, bukan sebagai keadaan normal.
 *
 * Isian tidak dikosongkan saat dialog ditutup: menutupnya sering tidak sengaja
 * (klik latar, tombol kembali di ponsel), dan kehilangan seluruh ketikan karena
 * itu adalah cara tercepat membuat orang berhenti melamar.
 */
export default function FormLamaran({ posisiSlug, posisi }: FormLamaranProps) {
  const [buka, setBuka] = useState(false);
  const [isian, setIsian] = useState(ISIAN_KOSONG);
  const [galat, setGalat] = useState<Galat>({});
  const [mengirim, setMengirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState('');
  const [terkirim, setTerkirim] = useState(false);

  const tutupRef = useRef<HTMLButtonElement>(null);
  const namaRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const whatsappRef = useRef<HTMLInputElement>(null);
  const domisiliRef = useRef<HTMLInputElement>(null);
  const cvRef = useRef<HTMLInputElement>(null);
  const portofolioRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!buka) return;

    // Tombol tutup, bukan isian pertama: memfokuskan input teks di ponsel
    // langsung membuka papan ketik dan menutupi separuh dialognya.
    tutupRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBuka(false);
    };
    document.addEventListener('keydown', onKeyDown);

    const unlockScroll = lockPageScroll();
    // Menyembunyikan tombol WhatsApp mengambang, yang fixed di z-index 999 dan
    // mendarat tepat di atas tombol kirim pada lebar ponsel.
    document.body.classList.add('modal-open');

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      unlockScroll();
      document.body.classList.remove('modal-open');
    };
  }, [buka]);

  const ubah = (kunci: keyof typeof isian, nilai: string) => {
    setIsian((prev) => ({ ...prev, [kunci]: nilai }));
    if (kunci in galat) setGalat((prev) => ({ ...prev, [kunci]: undefined }));
  };

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    // Dibaca sebelum await pertama: React melepas currentTarget setelahnya.
    const situs = bacaIsianJebakan(e.currentTarget as HTMLFormElement);
    if (mengirim) return;

    const nama = isian.nama.trim();
    const email = isian.email.trim();
    const domisili = isian.domisili.trim();
    const tautanCv = isian.tautanCv.trim();
    const tautanPortofolio = isian.tautanPortofolio.trim();
    const catatan = isian.catatan.trim();
    // Nomor lokal "0812..." dijadikan bentuk internasional di sini, karena itu
    // yang ditulis ke sheet dan dipakai tim untuk menghubungi pelamar.
    const digit = isian.whatsapp.replace(/\D/g, '').replace(/^0+/, '').replace(/^62/, '');
    const whatsapp = digit ? `+62${digit}` : '';

    const baru: Galat = {};
    if (!nama) baru.nama = 'Nama lengkap wajib diisi.';
    if (!email) baru.email = 'Email wajib diisi.';
    else if (!isEmail(email)) baru.email = 'Format email tidak valid.';
    if (!digit) baru.whatsapp = 'Nomor WhatsApp wajib diisi.';
    else if (!nomorTeleponWajar(whatsapp)) baru.whatsapp = 'Nomor WhatsApp tidak valid.';
    if (!domisili) baru.domisili = 'Domisili wajib diisi.';
    if (!tautanCv) baru.tautanCv = 'Tautan CV wajib diisi.';
    else if (!tautanWajar(tautanCv)) baru.tautanCv = 'Isi alamat lengkap, diawali https://';
    if (tautanPortofolio && !tautanWajar(tautanPortofolio)) {
      baru.tautanPortofolio = 'Isi alamat lengkap, diawali https://';
    }

    setGalat(baru);
    if (Object.keys(baru).length > 0) {
      // Urutannya mengikuti susunan di layar, supaya yang disorot adalah isian
      // pertama yang benar-benar dilihat pelamar.
      const urutan: [KunciIsian, React.RefObject<HTMLInputElement | null>][] = [
        ['nama', namaRef],
        ['email', emailRef],
        ['whatsapp', whatsappRef],
        ['domisili', domisiliRef],
        ['tautanCv', cvRef],
        ['tautanPortofolio', portofolioRef],
      ];
      const pertama = urutan.find(([kunci]) => baru[kunci])?.[1];
      pertama?.current?.focus();
      return;
    }

    setMengirim(true);
    setGalatKirim('');
    try {
      const res = await fetch('/api/karir/lamaran', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          posisi: posisiSlug,
          nama,
          email,
          whatsapp,
          domisili,
          tautanCv,
          tautanPortofolio,
          catatan,
          situs,
        }),
      });

      if (!res.ok) {
        // Pesan dari server dipakai apa adanya kalau ada: ia yang tahu bedanya
        // "terlalu banyak percobaan" dengan "belum tersimpan, kirim ulang".
        const balasan: unknown = await res.json().catch(() => null);
        const pesan =
          balasan &&
          typeof balasan === 'object' &&
          typeof (balasan as { error?: unknown }).error === 'string'
            ? (balasan as { error: string }).error
            : 'Maaf, terjadi kesalahan saat mengirim lamaran. Silakan coba lagi.';
        setGalatKirim(pesan);
        return;
      }

      setTerkirim(true);
    } catch (err) {
      console.error('Gagal mengirim lamaran:', err);
      setGalatKirim('Koneksi terputus saat mengirim. Periksa jaringan lalu coba lagi.');
    } finally {
      setMengirim(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        className="inline-block bg-[#F5821F] hover:bg-[#d96f13] text-white font-semibold text-sm px-7 py-3 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5821F]"
      >
        {terkirim ? 'Lihat Status Lamaran' : 'Lamar Posisi Ini'}
      </button>

      {/* Lewat portal ke <body>, bukan dirender di tempat: tombol ini dipasang
          di dalam AnimateOnScroll, yang menahan `transform` pada pembungkusnya
          bahkan setelah animasinya selesai. Elemen ber-transform jadi
          containing block untuk `position: fixed` sekaligus stacking context
          sendiri, jadi dialognya cuma memenuhi kotak pembungkus itu (sempit,
          tanpa latar gelap yang menutupi halaman) dan kotak peringatan
          penipuan sesudahnya tetap tergambar di atasnya.

          Tanpa penjaga `mounted`: `buka` hanya bisa jadi true dari klik
          pengguna, jadi tidak pernah ada render server yang memanggil
          createPortal. Alasan yang sama seperti menu mobile di Navbar.tsx. */}
      {buka && createPortal(
        <div
          className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-[#0A1E3F]/60 backdrop-blur-sm p-0 sm:p-4 animate-[fadeIn_200ms_ease-out]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lamaran-title"
          onClick={() => setBuka(false)}
        >
          <div
            className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl animate-[popIn_260ms_cubic-bezier(0.2,0.8,0.2,1)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 md:px-7 py-4">
              <div>
                <h2 id="lamaran-title" className="text-base md:text-lg font-bold text-[#0A1E3F]">
                  {terkirim ? 'Lamaran Terkirim' : 'Lamar Posisi Ini'}
                </h2>
                <p className="text-[#6B7280] text-xs mt-0.5">{posisi}</p>
              </div>
              <button
                ref={tutupRef}
                type="button"
                onClick={() => setBuka(false)}
                aria-label="Tutup formulir lamaran"
                className="shrink-0 w-8 h-8 rounded-full border border-gray-200 text-[#0A1E3F] hover:bg-gray-50 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5821F]"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  &times;
                </span>
              </button>
            </div>

            <div className="px-6 md:px-7 py-5">
              {terkirim ? (
                <div>
                  <p className="text-[#4B5563] text-sm leading-relaxed mb-5">
                    Terima kasih, lamaran Anda untuk posisi <strong>{posisi}</strong> sudah kami
                    terima. Hasil seleksi kami kabarkan ke email Anda dalam 2 sampai 3 minggu. Kami
                    tidak pernah memungut biaya pada tahap mana pun.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBuka(false)}
                    className="bg-[#F5821F] hover:bg-[#d96f13] text-white font-semibold text-sm px-7 py-2.5 rounded-full transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              ) : (
                <form onSubmit={kirim} noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                    <div>
                      <label htmlFor="lamaran-nama" className={kelasLabel}>
                        Nama lengkap <span className="text-[#F5821F]">*</span>
                      </label>
                      <input
                        id="lamaran-nama"
                        ref={namaRef}
                        type="text"
                        value={isian.nama}
                        onChange={(e) => ubah('nama', e.target.value)}
                        className={kelasInput}
                        placeholder="Nama sesuai KTP"
                        autoComplete="name"
                      />
                      {galat.nama && <p className="text-red-600 text-xs mt-1.5">{galat.nama}</p>}
                    </div>

                    <div>
                      <label htmlFor="lamaran-email" className={kelasLabel}>
                        Email <span className="text-[#F5821F]">*</span>
                      </label>
                      <input
                        id="lamaran-email"
                        ref={emailRef}
                        type="email"
                        value={isian.email}
                        onChange={(e) => ubah('email', e.target.value)}
                        className={kelasInput}
                        placeholder="nama@email.com"
                        autoComplete="email"
                      />
                      {galat.email && <p className="text-red-600 text-xs mt-1.5">{galat.email}</p>}
                    </div>

                    <div>
                      <label htmlFor="lamaran-whatsapp" className={kelasLabel}>
                        Nomor WhatsApp <span className="text-[#F5821F]">*</span>
                      </label>
                      <input
                        id="lamaran-whatsapp"
                        ref={whatsappRef}
                        type="tel"
                        inputMode="numeric"
                        value={isian.whatsapp}
                        onChange={(e) => ubah('whatsapp', e.target.value)}
                        className={kelasInput}
                        placeholder="0812xxxxxxxx"
                        autoComplete="tel"
                      />
                      {galat.whatsapp && (
                        <p className="text-red-600 text-xs mt-1.5">{galat.whatsapp}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="lamaran-domisili" className={kelasLabel}>
                        Domisili <span className="text-[#F5821F]">*</span>
                      </label>
                      <input
                        id="lamaran-domisili"
                        ref={domisiliRef}
                        type="text"
                        value={isian.domisili}
                        onChange={(e) => ubah('domisili', e.target.value)}
                        className={kelasInput}
                        placeholder="Kota atau kabupaten"
                      />
                      {galat.domisili && (
                        <p className="text-red-600 text-xs mt-1.5">{galat.domisili}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="lamaran-cv" className={kelasLabel}>
                        Tautan CV <span className="text-[#F5821F]">*</span>
                      </label>
                      <input
                        id="lamaran-cv"
                        ref={cvRef}
                        type="url"
                        value={isian.tautanCv}
                        onChange={(e) => ubah('tautanCv', e.target.value)}
                        className={kelasInput}
                        placeholder="https://drive.google.com/..."
                      />
                      {galat.tautanCv ? (
                        <p className="text-red-600 text-xs mt-1.5">{galat.tautanCv}</p>
                      ) : (
                        <p className="text-[#6B7280] text-xs mt-1.5">
                          Google Drive, akses &ldquo;siapa saja yang memiliki link&rdquo;.
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="lamaran-portofolio" className={kelasLabel}>
                        Portofolio atau LinkedIn
                      </label>
                      <input
                        id="lamaran-portofolio"
                        ref={portofolioRef}
                        type="url"
                        value={isian.tautanPortofolio}
                        onChange={(e) => ubah('tautanPortofolio', e.target.value)}
                        className={kelasInput}
                        placeholder="https://"
                      />
                      {galat.tautanPortofolio ? (
                        <p className="text-red-600 text-xs mt-1.5">{galat.tautanPortofolio}</p>
                      ) : (
                        <p className="text-[#6B7280] text-xs mt-1.5">Opsional.</p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="lamaran-catatan" className={kelasLabel}>
                        Kenapa Anda cocok untuk posisi ini?
                      </label>
                      <textarea
                        id="lamaran-catatan"
                        rows={3}
                        value={isian.catatan}
                        onChange={(e) => ubah('catatan', e.target.value)}
                        className={`${kelasInput} resize-none`}
                        placeholder="Pengalaman yang paling relevan, secukupnya."
                      />
                    </div>
                  </div>

                  <IsianJebakan />

                  {galatKirim && (
                    <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                      {galatKirim}
                    </p>
                  )}

                  <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
                    <button
                      type="submit"
                      disabled={mengirim}
                      className="shrink-0 bg-[#F5821F] hover:bg-[#d96f13] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm px-7 py-2.5 rounded-full transition-colors"
                    >
                      {mengirim ? 'Mengirim...' : 'Kirim Lamaran'}
                    </button>
                    <p className="text-[#6B7280] text-xs leading-relaxed">
                      Data Anda kami simpan untuk keperluan rekrutmen. Prosesnya tidak dipungut
                      biaya apa pun.
                    </p>
                  </div>
                </form>
              )}
            </div>
          </div>

          <style>{`
            @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
            @keyframes popIn {
              from { opacity: 0; transform: translateY(12px) scale(.96) }
              to { opacity: 1; transform: none }
            }
            @media (prefers-reduced-motion: reduce) {
              .animate-\\[fadeIn_200ms_ease-out\\],
              .animate-\\[popIn_260ms_cubic-bezier\\(0\\.2\\,0\\.8\\,0\\.2\\,1\\)\\] { animation: none }
            }
          `}</style>
        </div>,
        document.body
      )}
    </>
  );
}
