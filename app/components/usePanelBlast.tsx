'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { readStoredKey, useStoredKey, writeStoredKey } from './useStoredKey';

/**
 * Mesin panel blast panitia: gerbang kunci, penyegaran otomatis, dan blast
 * massal yang dipecah jadi potongan.
 *
 * Panel tiket dan panel sertifikat memakai seluruhnya, dan sebelumnya keduanya
 * memilikinya masing-masing sebagai salinan yang identik baris per baris. Yang
 * dikendalikan kode ini adalah tombol yang mengirim WhatsApp ke puluhan orang
 * sekaligus, jadi perbaikan di satu panel yang tidak ikut sampai ke panel
 * sebelahnya bukan cuma cacat kerapian.
 *
 * Yang TIDAK ikut ke sini: tabel dan tombolnya. Kedua panel menampilkan kolom
 * yang berbeda dan mengambil keputusan yang berbeda soal siapa yang berhak, dan
 * memaksa keduanya berbagi satu tata letak akan mengisi berkas ini dengan
 * cabang yang justru lebih sulit dibaca daripada duplikasinya.
 */

export interface PanelRegistrant {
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

export interface PanelSendOutcome {
  rowNumber: number;
  nama: string;
  target: string;
  ok: boolean;
  error?: string;
  /** Terkirim, tapi tidak persis seperti yang dimaksud, mis. tanpa gambar QR. */
  catatan?: string;
}

export interface PanelResponse {
  ok: boolean;
  error?: string;
  issued?: number;
  terkirim?: number;
  gagal?: number;
  hasil?: PanelSendOutcome[];
  registrants?: PanelRegistrant[];
}

export interface PanelNotice {
  tone: 'ok' | 'bad';
  text: string;
}

/**
 * Satu penyimpanan untuk kedua panel: di server memang satu rahasia yang sama
 * (BOOTCAMP_ADMIN_KEY), jadi menyimpannya dua kali cuma memaksa panitia
 * mengetik ulang kunci yang sudah dia masukkan sepuluh menit lalu.
 */
export const KUNCI_PANEL_ADMIN = 'sdbi-tiket-admin-key';

/**
 * Jeda antar penyegaran otomatis.
 *
 * Empat detik terasa langsung tanpa menagih spreadsheet empat kali sedetik:
 * server menjawab poll dari snapshot bersama, jadi yang menentukan beban ke
 * Google adalah SNAPSHOT_TTL_MS di bootcampSheet, bukan angka ini maupun berapa
 * banyak tab yang terbuka.
 */
const POLL_MS = 4000;

/**
 * Berapa peserta yang dikirim dalam satu permintaan ke server.
 *
 * Blast dipecah karena satu permintaan untuk seluruh antrean berjalan selama
 * jumlah peserta dikali jeda anti-spam Fonnte plus perjalanan ke servernya:
 * pada rombongan besar itu lewat dari batas waktu proxy hosting, dan yang
 * dilihat browser adalah koneksi terputus padahal sebagian pesan sudah keluar.
 * Errornya bukan bagian terburuknya. Yang terburuk adalah apa yang dilakukan
 * admin setelah membacanya: menekan tombol yang sama sekali lagi.
 *
 * Delapan menahan tiap permintaan di kisaran belasan detik, jauh di bawah batas
 * mana pun yang lazim dipasang, sambil menyisakan cukup sedikit perjalanan
 * bolak-balik supaya angka di layar tetap terlihat bergerak.
 */
const UKURAN_POTONGAN = 8;

const jamSekarang = () =>
  new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

export function usePanelBlast(opsi: {
  /** Route panel, mis. '/api/bootcamp-tiket'. */
  endpoint: string;
  /** Kata benda di pesan hasil: "12 tiket terkirim". */
  namaKiriman: string;
}) {
  const { endpoint, namaKiriman } = opsi;

  const storedKey = useStoredKey(KUNCI_PANEL_ADMIN);
  const keyReady = storedKey !== null;
  const [registrants, setRegistrants] = useState<PanelRegistrant[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<PanelNotice | null>(null);
  const [outcomes, setOutcomes] = useState<PanelSendOutcome[]>([]);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncFailed, setSyncFailed] = useState(false);
  // Cermin dari `busy` yang bisa dibaca loop poll tanpa ikut memicu pemasangan
  // ulang interval tiap kali tombol ditekan.
  const busyRef = useRef<string | null>(null);

  /** Satu permintaan ke panel; dipakai handler tombol maupun pemuatan awal. */
  const postAction = useCallback(
    async (payload: Record<string, unknown>): Promise<{ status: number; data: PanelResponse }> => {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Kunci dibaca ulang tiap permintaan, bukan ditahan di state: panel ini
        // hidup lama dan tidak boleh memegang kunci versi lama.
        body: JSON.stringify({ ...payload, kunci: readStoredKey(KUNCI_PANEL_ADMIN) ?? '' }),
      });
      return { status: response.status, data: (await response.json()) as PanelResponse };
    },
    [endpoint]
  );

  const apply = useCallback((status: number, data: PanelResponse): PanelResponse | null => {
    // Kunci ditolak server: buang yang tersimpan supaya layarnya kembali ke
    // gerbang kunci, bukan diam-diam gagal di setiap tombol berikutnya.
    if (status === 401) {
      writeStoredKey(KUNCI_PANEL_ADMIN, null);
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
    [apply, postAction]
  );

  /**
   * Blast massal, dijalankan sebagai deretan permintaan kecil.
   *
   * Antreannya ditentukan pemanggil, bukan server, supaya setiap peserta dicoba
   * tepat sekali: kalau server yang memilih sendiri "yang belum terkirim" di
   * tiap potongan, peserta yang pengirimannya gagal tetap memenuhi syarat itu
   * dan akan terus terpilih lagi selamanya. Server tetap memeriksa ulang catatan
   * terkirim (`hanyaBelumTerkirim`), jadi yang hilang cuma pemilihannya, bukan
   * penjagaan kiriman gandanya.
   *
   * Sengaja tidak lewat `call`: hasil tiap potongan harus ditumpuk, bukan saling
   * menimpa, dan status sibuk harus bertahan melintasi seluruh deretan.
   */
  const kirimBertahap = useCallback(
    async (baris: number[], tambahan: Record<string, unknown> = {}) => {
      busyRef.current = 'kirim';
      setBusy('kirim');
      setNotice(null);

      const kumpulan: PanelSendOutcome[] = [];
      let terkirim = 0;
      let gagal = 0;

      try {
        for (let i = 0; i < baris.length; i += UKURAN_POTONGAN) {
          const potongan = baris.slice(i, i + UKURAN_POTONGAN);
          let jawaban;
          try {
            jawaban = await postAction({
              aksi: 'kirim',
              ...tambahan,
              baris: potongan,
              hanyaBelumTerkirim: true,
            });
          } catch {
            // Sisanya belum tersentuh, dan yang sudah terkirim sudah tercatat di
            // sheet, jadi menekan tombol lagi melanjutkan, bukan mengulang.
            setNotice({
              tone: 'bad',
              text: `Koneksi terputus setelah ${terkirim + gagal} dari ${baris.length} peserta. Tekan Kirim lagi untuk melanjutkan sisanya.`,
            });
            return;
          }

          const data = apply(jawaban.status, jawaban.data);
          // Kunci ditolak, atau server menjawab error: alasannya sudah terpasang
          // di layar oleh `apply`, dan meneruskan potongan berikutnya cuma akan
          // menabrak penolakan yang sama berkali-kali.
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
          text: `${terkirim} ${namaKiriman} terkirim${gagal ? `, ${gagal} gagal` : ''}.`,
        });
      } finally {
        busyRef.current = null;
        setBusy(null);
      }
    },
    [apply, namaKiriman, postAction]
  );

  /**
   * Pemuatan awal + penyegaran otomatis.
   *
   * Hari-H panel ini terbuka berjam-jam di layar yang tidak ada yang menyentuh,
   * sementara angkanya berubah karena panitia lain memindai di meja registrasi.
   * Tanpa ini, yang terbaca adalah keadaan saat halaman terakhir dimuat, dan
   * tidak ada apa pun di layar yang memberi tahu bahwa itu sudah basi.
   *
   * Sengaja tidak lewat `call`: poll tidak boleh menyalakan status sibuk (tombol
   * jadi berkedip mati-hidup tiap empat detik) maupun menghapus notice hasil
   * blast yang baru saja dibaca admin. Semua perubahan state juga terjadi di
   * dalam callback promise, bukan di badan effect, supaya tidak memicu render
   * bertingkat yang ditolak aturan lint React di CI.
   */
  useEffect(() => {
    if (!keyReady) return;
    let alive = true;

    const tarik = (aksi: 'daftar' | 'pantau') => {
      postAction({ aksi })
        .then(({ status, data }) => {
          if (!alive) return;
          // Kunci dicabut di server saat panel menganggur: kembalikan ke gerbang
          // kunci, jangan biarkan angka lama terus terpampang seolah masih hidup.
          if (status === 401) {
            writeStoredKey(KUNCI_PANEL_ADMIN, null);
            return;
          }
          if (data.registrants) {
            setRegistrants(data.registrants);
            setLastSync(jamSekarang());
          }
          setSyncFailed(!data.ok);
        })
        .catch(() => {
          // Sinyal putus sesaat itu wajar di WiFi hotel. Angka terakhir
          // dibiarkan di layar, tapi ditandai basi, supaya tidak ada yang
          // mengambil keputusan dari angka yang sudah berhenti bergerak.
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

    // Layar HP yang baru dinyalakan lagi: jangan tunggu giliran berikutnya.
    const onVisible = () => {
      if (!document.hidden && busyRef.current === null) tarik('pantau');
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [keyReady, postAction]);

  /** Tombol Keluar: buang kunci tersimpan, dan jangan tinggalkan data di layar. */
  const keluar = useCallback(() => {
    writeStoredKey(KUNCI_PANEL_ADMIN, null);
    setRegistrants([]);
  }, []);

  return {
    keyReady,
    keluar,
    registrants,
    busy,
    notice,
    setNotice,
    outcomes,
    lastSync,
    syncFailed,
    call,
    kirimBertahap,
  };
}

/**
 * Layar gerbang kunci, sama persis untuk kedua panel.
 *
 * Kuncinya diperiksa ke server DULU, baru disimpan. Versi sebelumnya menyimpan
 * apa pun yang diketik, dan yang memberitahu bahwa kuncinya salah adalah poll
 * empat detik kemudian yang dijawab 401, yang lalu membuang kunci itu diam-diam
 * dan mengembalikan layar ini. Buat panitia yang salah ketik satu huruf, itu
 * terbaca sebagai tombol Masuk yang tidak melakukan apa-apa.
 */
export function GerbangKunciPanel({ endpoint }: { endpoint: string }) {
  const [keyInput, setKeyInput] = useState('');
  const [memeriksa, setMemeriksa] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        const value = keyInput.trim();
        if (!value || memeriksa) return;

        setMemeriksa(true);
        setGalat(null);
        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ periksaKunci: true, kunci: value }),
          });
          if (response.ok) {
            writeStoredKey(KUNCI_PANEL_ADMIN, value);
            return;
          }
          setGalat(
            response.status === 401
              ? 'Kunci admin salah.'
              : 'Server tidak bisa memeriksa kunci. Coba lagi sebentar lagi.'
          );
        } catch {
          setGalat('Tidak ada koneksi ke server.');
        } finally {
          // Komponen ini hilang dari layar begitu kuncinya benar, jadi
          // penyetelan state setelah itu tidak pernah sampai ke mana-mana.
          setMemeriksa(false);
        }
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
        onChange={(event) => {
          setKeyInput(event.target.value);
          setGalat(null);
        }}
        autoComplete="off"
        placeholder="Kunci admin"
        disabled={memeriksa}
        className="w-full border border-[#CBD5E1] rounded-lg px-4 py-3 text-base mb-4 focus:outline-none focus:border-[#01072b] disabled:opacity-60"
      />
      {galat && (
        <p role="alert" className="text-sm leading-5 text-[#b3261e] -mt-2 mb-4">
          {galat}
        </p>
      )}
      <button
        type="submit"
        disabled={memeriksa || !keyInput.trim()}
        className="w-full bg-[#01072b] text-white font-semibold py-3.5 rounded-lg hover:bg-[#01072b]/90 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {memeriksa ? 'Memeriksa...' : 'Masuk'}
      </button>
    </form>
  );
}
