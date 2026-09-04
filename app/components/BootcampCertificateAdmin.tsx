'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { readStoredKey, useStoredKey, writeStoredKey } from './useStoredKey';

/**
 * Panel admin penerbitan e-sertifikat bootcamp.
 *
 * Kembaran dari BootcampTicketAdmin, dan urutan tombolnya mengikuti urutan
 * kerja yang sama: terbitkan nomor dulu, baru blast ke peserta. Blast massal
 * selalu lewat konfirmasi yang menyebut jumlah persisnya, karena pesan WhatsApp
 * yang sudah keluar tidak bisa ditarik kembali.
 *
 * Yang tidak ada di panel tiket: pemilihan DASAR kepesertaan. Siapa yang berhak
 * menerima sertifikat adalah keputusan panitia, bukan keputusan kode ini.
 */

interface Registrant {
  rowNumber: number;
  nama: string;
  whatsapp: string;
  statusPembayaran: string;
  paid: boolean;
  kodeTiket: string;
  tiketTerkirim: string;
  waktuCheckin: string;
  kodeSertifikat: string;
  nomorSertifikat: string;
  sertifikatTerkirim: string;
}

interface SendOutcome {
  rowNumber: number;
  nama: string;
  target: string;
  ok: boolean;
  error?: string;
  catatan?: string;
}

interface ApiResponse {
  ok: boolean;
  error?: string;
  issued?: number;
  terkirim?: number;
  gagal?: number;
  hasil?: SendOutcome[];
  registrants?: Registrant[];
}

type Dasar = 'hadir' | 'lunas';

/**
 * Kunci yang sama dengan panel tiket: di server memang satu rahasia yang sama
 * (BOOTCAMP_ADMIN_KEY), jadi menyimpannya dua kali cuma memaksa panitia
 * mengetik ulang kunci yang sudah dia masukkan sepuluh menit lalu.
 */
const KEY_STORAGE = 'sdbi-tiket-admin-key';

/** Jeda penyegaran otomatis; server menjawabnya dari snapshot bersama. */
const POLL_MS = 4000;

/**
 * Berapa peserta yang dikirim dalam satu permintaan; alasannya sama persis
 * dengan panel tiket. Satu permintaan untuk seluruh antrean berjalan selama
 * jumlah peserta dikali jeda anti-spam Fonnte, jadi pada rombongan besar ia
 * lewat dari batas waktu proxy hosting dan admin melihat koneksi terputus
 * padahal sebagian pesan sudah keluar, lalu menekan tombolnya lagi.
 */
const UKURAN_POTONGAN = 8;

const jamSekarang = () =>
  new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

async function postAction(payload: Record<string, unknown>): Promise<{
  status: number;
  data: ApiResponse;
}> {
  const response = await fetch('/api/bootcamp-sertifikat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, kunci: readStoredKey(KEY_STORAGE) ?? '' }),
  });
  return { status: response.status, data: (await response.json()) as ApiResponse };
}

export default function BootcampCertificateAdmin() {
  const storedKey = useStoredKey(KEY_STORAGE);
  const keyReady = storedKey !== null;
  const [keyInput, setKeyInput] = useState('');
  const [registrants, setRegistrants] = useState<Registrant[]>([]);
  const [dasar, setDasar] = useState<Dasar>('hadir');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [outcomes, setOutcomes] = useState<SendOutcome[]>([]);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncFailed, setSyncFailed] = useState(false);
  // Cermin dari `busy` yang bisa dibaca loop poll tanpa ikut memicu pemasangan
  // ulang interval tiap kali tombol ditekan.
  const busyRef = useRef<string | null>(null);

  const apply = useCallback((status: number, data: ApiResponse): ApiResponse | null => {
    // Kunci ditolak server: buang yang tersimpan supaya layarnya kembali ke
    // gerbang kunci, bukan diam-diam gagal di setiap tombol berikutnya.
    if (status === 401) {
      writeStoredKey(KEY_STORAGE, null);
      return null;
    }
    if (data.registrants) {
      setRegistrants(data.registrants);
      setLastSync(jamSekarang());
      setSyncFailed(false);
    }
    if (data.hasil) setOutcomes(data.hasil);
    if (!data.ok && data.error) setNotice({ tone: 'bad', text: data.error });
    return data;
  }, []);

  const call = useCallback(
    async (payload: Record<string, unknown>, label: string) => {
      busyRef.current = label;
      setBusy(label);
      setNotice(null);
      try {
        const { status, data } = await postAction(payload);
        return apply(status, data);
      } catch {
        setNotice({ tone: 'bad', text: 'Tidak ada koneksi ke server.' });
        return null;
      } finally {
        busyRef.current = null;
        setBusy(null);
      }
    },
    [apply]
  );

  /**
   * Blast massal, dijalankan sebagai deretan permintaan kecil. Kembaran dari
   * `kirimBertahap` di panel tiket, termasuk alasan antreannya ditentukan di
   * sini: kalau server yang memilih sendiri di tiap potongan, peserta yang
   * pengirimannya gagal akan terus terpilih lagi tanpa henti.
   */
  const kirimBertahap = useCallback(
    async (baris: number[]) => {
      busyRef.current = 'kirim';
      setBusy('kirim');
      setNotice(null);

      const kumpulan: SendOutcome[] = [];
      let terkirim = 0;
      let gagal = 0;

      try {
        for (let i = 0; i < baris.length; i += UKURAN_POTONGAN) {
          const potongan = baris.slice(i, i + UKURAN_POTONGAN);
          let jawaban;
          try {
            jawaban = await postAction({
              aksi: 'kirim',
              dasar,
              baris: potongan,
              hanyaBelumTerkirim: true,
            });
          } catch {
            // Yang sudah terkirim sudah tercatat di sheet, jadi menekan tombol
            // lagi melanjutkan sisanya, bukan mengulang dari awal.
            setNotice({
              tone: 'bad',
              text: `Koneksi terputus setelah ${terkirim + gagal} dari ${baris.length} peserta. Tekan Kirim lagi untuk melanjutkan sisanya.`,
            });
            return;
          }

          const data = apply(jawaban.status, jawaban.data);
          if (!data?.ok) return;

          terkirim += data.terkirim ?? 0;
          gagal += data.gagal ?? 0;
          kumpulan.push(...(data.hasil ?? []));
          // Setelah `apply`, yang baru saja mengisinya dengan hasil satu potongan.
          setOutcomes([...kumpulan]);
          setNotice({
            tone: 'ok',
            text: `Mengirim… ${terkirim + gagal} dari ${baris.length} peserta.`,
          });
        }

        setNotice({
          tone: gagal ? 'bad' : 'ok',
          text: `${terkirim} sertifikat terkirim${gagal ? `, ${gagal} gagal` : ''}.`,
        });
      } finally {
        busyRef.current = null;
        setBusy(null);
      }
    },
    [apply, dasar]
  );

  /**
   * Pemuatan awal + penyegaran otomatis, dengan alasan yang sama seperti di
   * panel tiket: angka di layar berubah karena orang lain menekan tombol di
   * tempat lain, dan tidak ada apa pun di layar yang memberi tahu kalau yang
   * terbaca sudah basi.
   */
  useEffect(() => {
    if (!keyReady) return;
    let alive = true;

    const tarik = (aksi: 'daftar' | 'pantau') => {
      postAction({ aksi })
        .then(({ status, data }) => {
          if (!alive) return;
          if (status === 401) {
            writeStoredKey(KEY_STORAGE, null);
            return;
          }
          if (data.registrants) {
            setRegistrants(data.registrants);
            setLastSync(jamSekarang());
          }
          setSyncFailed(!data.ok);
        })
        .catch(() => {
          if (alive) setSyncFailed(true);
        });
    };

    tarik('daftar');

    const timer = setInterval(() => {
      // Tab di belakang, atau ada aksi yang sedang jalan: lewati giliran ini.
      // Blast punya jawabannya sendiri yang lebih lengkap, dan poll yang balapan
      // dengannya cuma menimpa daftar peserta dengan versi yang lebih tua.
      if (document.hidden || busyRef.current !== null) return;
      tarik('pantau');
    }, POLL_MS);

    const onVisible = () => {
      if (!document.hidden && busyRef.current === null) tarik('pantau');
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [keyReady]);

  if (!keyReady) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const value = keyInput.trim();
          if (!value) return;
          writeStoredKey(KEY_STORAGE, value);
        }}
        className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-6 md:p-8 max-w-md"
      >
        <h2 className="text-lg leading-7 font-bold text-[#01072b] mb-2">Kunci Admin</h2>
        <p className="text-sm leading-5 text-[#46464e] mb-5">
          Panel ini bisa mengirim WhatsApp ke seluruh peserta. Masukkan kunci admin untuk lanjut.
        </p>
        <input
          type="password"
          value={keyInput}
          onChange={(event) => setKeyInput(event.target.value)}
          autoComplete="off"
          placeholder="Kunci admin"
          className="w-full border border-[#CBD5E1] rounded-lg px-4 py-3 text-base mb-4 focus:outline-none focus:border-[#01072b]"
        />
        <button
          type="submit"
          className="w-full bg-[#01072b] text-white font-semibold py-3.5 rounded-lg hover:bg-[#01072b]/90 transition-colors"
        >
          Masuk
        </button>
      </form>
    );
  }

  const lunas = registrants.filter((entry) => entry.paid);
  const hadir = registrants.filter((entry) => entry.waktuCheckin);
  const berhak = dasar === 'hadir' ? hadir : lunas;
  const belumBernomor = berhak.filter((entry) => !entry.kodeSertifikat);
  const bersertifikat = registrants.filter((entry) => entry.kodeSertifikat);
  const belumTerkirim = berhak.filter(
    (entry) => entry.kodeSertifikat && !entry.sertifikatTerkirim
  );

  return (
    <div className="space-y-6">
      {/* RINGKASAN */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Pendaftar" value={registrants.length} />
        <Stat label="Lunas" value={lunas.length} />
        <Stat label="Check-in" value={hadir.length} />
        <Stat label="Bersertifikat" value={bersertifikat.length} />
        <Stat label="Belum Dikirim" value={belumTerkirim.length} />
      </div>

      {notice && (
        <p
          className={`text-sm leading-5 rounded-lg px-4 py-3 border ${
            notice.tone === 'ok'
              ? 'bg-[#10B981]/10 border-[#10B981]/40 text-[#047857]'
              : 'bg-[#EF4444]/10 border-[#EF4444]/40 text-[#B91C1C]'
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* AKSI */}
      <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-5 md:p-6 space-y-5">
        <Step
          number={1}
          title="Tentukan siapa yang berhak"
          desc="Pilihan ini menentukan siapa yang dapat nomor sertifikat di langkah 2, dan siapa saja yang masuk antrean blast di langkah 3."
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <PilihanDasar
              aktif={dasar === 'hadir'}
              label="Yang hadir"
              desc="Ada stempel check-in di pintu"
              jumlah={hadir.length}
              onClick={() => setDasar('hadir')}
            />
            <PilihanDasar
              aktif={dasar === 'lunas'}
              label="Semua yang lunas"
              desc="Termasuk yang tidak datang"
              jumlah={lunas.length}
              onClick={() => setDasar('lunas')}
            />
          </div>
        </Step>

        <Step
          number={2}
          title="Terbitkan nomor sertifikat"
          desc={`Memberi nomor sertifikat ke ${belumBernomor.length} peserta yang berhak dan belum punya. Aman diulang: nomor yang sudah terbit tidak pernah diacak ulang.`}
        >
          <button
            type="button"
            disabled={busy !== null || belumBernomor.length === 0}
            onClick={async () => {
              const data = await call({ aksi: 'terbitkan', dasar }, 'terbitkan');
              if (data?.ok) {
                setNotice({
                  tone: 'ok',
                  text:
                    data.issued === 0
                      ? 'Semua peserta yang berhak sudah punya nomor sertifikat.'
                      : `${data.issued} nomor sertifikat baru diterbitkan.`,
                });
              }
            }}
            className="bg-[#01072b] text-white font-semibold px-5 py-3 rounded-lg hover:bg-[#01072b]/90 transition-colors disabled:opacity-50"
          >
            {busy === 'terbitkan'
              ? 'Memproses…'
              : belumBernomor.length === 0
                ? 'Semua sudah bernomor'
                : `Terbitkan ${belumBernomor.length} Nomor`}
          </button>
        </Step>

        <Step
          number={3}
          title="Kirim ke peserta"
          desc="Mengirim tautan e-sertifikat lewat WhatsApp ke peserta berhak yang belum pernah menerimanya."
        >
          <button
            type="button"
            disabled={busy !== null || belumTerkirim.length === 0}
            onClick={async () => {
              const konfirmasi = window.confirm(
                `Kirim e-sertifikat ke ${belumTerkirim.length} peserta sekarang?\n\n` +
                  'Pesan WhatsApp yang sudah terkirim tidak bisa ditarik kembali.'
              );
              if (!konfirmasi) return;

              await kirimBertahap(belumTerkirim.map((entry) => entry.rowNumber));
            }}
            className="bg-[#10B981] text-white font-semibold px-5 py-3 rounded-lg hover:bg-[#059669] transition-colors disabled:opacity-50"
          >
            {busy === 'kirim'
              ? 'Mengirim…'
              : belumTerkirim.length === 0
                ? 'Tidak ada yang perlu dikirim'
                : `Kirim ke ${belumTerkirim.length} Peserta`}
          </button>
        </Step>
      </div>

      {/* HASIL PENGIRIMAN TERAKHIR */}
      {outcomes.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-5">
          <h2 className="text-sm leading-5 font-bold text-[#01072b] mb-3">
            Hasil Pengiriman Terakhir
          </h2>
          <ul className="divide-y divide-[#E2E8F0] text-sm leading-5">
            {outcomes.map((item) => (
              <li key={`${item.rowNumber}-${item.target}`} className="py-2">
                <span className={item.ok ? 'text-[#047857]' : 'text-[#B91C1C]'}>
                  {item.ok ? 'OK' : 'GAGAL'} {item.nama} · {item.target}
                </span>
                {item.error && <span className="block text-xs text-[#B91C1C]">{item.error}</span>}
                {item.catatan && <span className="block text-xs text-[#7f5600]">{item.catatan}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* DAFTAR PESERTA */}
      <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-sm leading-5 font-bold text-[#01072b] shrink-0">Peserta</h2>
          <div className="flex items-center gap-3 min-w-0">
            <StatusSegar gagal={syncFailed} jam={lastSync} />
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void call({ aksi: 'daftar' }, 'daftar')}
              className="shrink-0 text-sm leading-5 text-[#46464e] underline underline-offset-4 hover:text-[#01072b] disabled:opacity-50"
            >
              {busy === 'daftar' ? 'Memuat…' : 'Muat ulang'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm leading-5 min-w-[760px]">
            <thead>
              <tr className="text-left text-[11px] tracking-[0.1em] uppercase text-[#46464e] border-b border-[#E2E8F0]">
                <th className="px-5 py-3 font-semibold">Nama</th>
                <th className="px-3 py-3 font-semibold">WhatsApp</th>
                <th className="px-3 py-3 font-semibold">Check-in</th>
                <th className="px-3 py-3 font-semibold">Nomor Sertifikat</th>
                <th className="px-3 py-3 font-semibold">Terkirim</th>
                <th className="px-5 py-3 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {registrants.map((entry) => (
                <tr key={entry.rowNumber} className="border-b border-[#E2E8F0]/70 last:border-0">
                  <td className="px-5 py-3 font-semibold text-[#01072b]">{entry.nama}</td>
                  <td className="px-3 py-3 text-[#46464e]">{entry.whatsapp}</td>
                  <td className="px-3 py-3">
                    {entry.waktuCheckin ? (
                      <span className="text-[#047857] font-semibold">{entry.waktuCheckin}</span>
                    ) : (
                      <span className="text-[#94A3B8]">
                        {entry.paid ? 'Tidak hadir' : entry.statusPembayaran || '—'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-[#01072b]">
                    {entry.kodeSertifikat ? (
                      <a
                        href={`/sertifikat/${entry.kodeSertifikat}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-4"
                      >
                        {entry.nomorSertifikat || entry.kodeSertifikat}
                      </a>
                    ) : (
                      <span className="text-[#94A3B8]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-[#46464e]">{entry.sertifikatTerkirim || '—'}</td>
                  <td className="px-5 py-3 text-right">
                    {entry.kodeSertifikat && (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={async () => {
                          if (!window.confirm(`Kirim ulang sertifikat ke ${entry.nama}?`)) return;
                          const data = await call(
                            { aksi: 'kirim', dasar, baris: [entry.rowNumber] },
                            `kirim-${entry.rowNumber}`
                          );
                          if (data?.ok) {
                            setNotice({
                              tone: data.gagal ? 'bad' : 'ok',
                              text: data.gagal
                                ? `Gagal mengirim ke ${entry.nama}.`
                                : `Sertifikat dikirim ulang ke ${entry.nama}.`,
                            });
                          }
                        }}
                        className="text-[#01072b] underline underline-offset-4 disabled:opacity-50 whitespace-nowrap"
                      >
                        {busy === `kirim-${entry.rowNumber}` ? 'Mengirim…' : 'Kirim ulang'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {registrants.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-[#46464e]">
                    {busy === 'daftar' ? 'Memuat data peserta…' : 'Belum ada data peserta.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          writeStoredKey(KEY_STORAGE, null);
          setRegistrants([]);
        }}
        className="text-sm leading-5 text-[#46464e] underline underline-offset-4 hover:text-[#01072b] py-2"
      >
        Keluar
      </button>
    </div>
  );
}

function PilihanDasar({
  aktif,
  label,
  desc,
  jumlah,
  onClick,
}: {
  aktif: boolean;
  label: string;
  desc: string;
  jumlah: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={`flex-1 text-left rounded-lg border px-4 py-3 transition-colors ${
        aktif
          ? 'border-[#01072b] bg-[#01072b]/5'
          : 'border-[#CBD5E1] hover:border-[#94A3B8] bg-white'
      }`}
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-bold text-[#01072b]">{label}</span>
        <span className="text-sm font-semibold text-[#46464e]">{jumlah} orang</span>
      </span>
      <span className="block text-xs leading-4 text-[#46464e] mt-0.5">{desc}</span>
    </button>
  );
}

/**
 * Penanda bahwa angka di layar masih hidup: begitu panel menyegarkan diri
 * sendiri, tidak ada lagi tindakan memuat ulang yang membuktikan datanya baru.
 */
function StatusSegar({ gagal, jam }: { gagal: boolean; jam: string | null }) {
  if (gagal) {
    return (
      <span className="flex items-center gap-1.5 text-xs leading-4 text-[#B91C1C] min-w-0">
        <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] shrink-0" />
        <span className="truncate">Tidak tersambung{jam ? ` (angka per ${jam})` : ''}</span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-xs leading-4 text-[#46464e] min-w-0">
      <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0 animate-pulse" />
      <span className="truncate">{jam ? `Otomatis · ${jam}` : 'Menyambung…'}</span>
    </span>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-xl border border-[#01072b]/15 px-4 py-3">
      <p className="text-[11px] leading-4 tracking-[0.1em] uppercase text-[#46464e] font-semibold">
        {label}
      </p>
      <p className="text-2xl leading-8 font-bold text-[#01072b] mt-0.5">{value}</p>
    </div>
  );
}

function Step({
  number,
  title,
  desc,
  children,
}: {
  number: number;
  title: string;
  desc: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4 pb-5 border-b border-[#E2E8F0] last:border-0 last:pb-0">
      <span className="shrink-0 w-8 h-8 rounded-full bg-[#01072b] text-white font-bold flex items-center justify-center text-sm">
        {number}
      </span>
      <div className="flex-grow min-w-0">
        <h3 className="font-bold text-[#01072b] mb-1">{title}</h3>
        <p className="text-sm leading-5 text-[#46464e] mb-3">{desc}</p>
        {children}
      </div>
    </div>
  );
}
