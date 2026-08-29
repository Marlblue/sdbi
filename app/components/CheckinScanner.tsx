'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeTicketCode } from '../lib/bootcampTicket';
import { readStoredKey, useStoredKey, writeStoredKey } from './useStoredKey';

/**
 * Layar pemindai untuk panitia di meja registrasi.
 *
 * Pemindaian memakai BarcodeDetector bawaan browser, bukan library pembaca QR:
 * di Chrome Android, HP yang akan dipegang panitia, dukungannya sudah ada dan
 * dikerjakan secara native, jadi tidak ada ratusan kilobyte JavaScript yang
 * harus terunduh lebih dulu di WiFi hotel. Browser yang belum punya (Safari iOS)
 * jatuh ke pengetikan kode manual, yang tetap jalur penuh dan bukan darurat:
 * kode tiket memang dirancang untuk bisa dibaca dan diketik ulang manusia.
 */

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
  getSupportedFormats?(): Promise<string[]>;
}

type ScanStatus = 'ok' | 'sudah-checkin' | 'belum-lunas' | 'tidak-ditemukan' | 'kunci-salah' | 'error';

interface ScanResult {
  status: ScanStatus;
  message: string;
  nama?: string;
  kode?: string;
  waktu?: string;
}

interface LogEntry extends ScanResult {
  id: number;
  at: string;
}

interface Ringkasan {
  lunas: number;
  hadir: number;
  terbaru: Array<{ nama: string; waktu: string }>;
}

const KEY_STORAGE = 'sdbi-checkin-key';

/**
 * Jeda penyegaran penghitung hadir.
 *
 * Dengan lebih dari satu meja registrasi, panitia di meja A harus bisa melihat
 * hasil pindaian meja B tanpa memuat ulang halaman, karena memuat ulang berarti
 * menutup kamera, dan menutup kamera di tengah antrean berarti antreannya
 * berhenti. Bebannya ke spreadsheet tidak ikut naik seiring jumlah HP: server
 * menjawab semuanya dari satu snapshot bersama.
 */
const RINGKASAN_POLL_MS = 5000;
/**
 * QR yang sama akan terbaca puluhan kali per detik selama masih di depan
 * kamera. Selama jendela ini, pembacaan berulang atas kode yang sama diabaikan
 * begitu saja: tanpa ini, satu peserta memicu antrean permintaan ke server dan
 * balasan "sudah check-in" atas check-in-nya sendiri yang baru sedetik lalu.
 */
const REPEAT_IGNORE_MS = 4000;

const STATUS_STYLES: Record<ScanStatus, { bg: string; border: string; text: string; icon: string }> = {
  ok: { bg: 'bg-[#10B981]/10', border: 'border-[#10B981]/40', text: 'text-[#047857]', icon: 'check_circle' },
  'sudah-checkin': { bg: 'bg-[#EF4444]/10', border: 'border-[#EF4444]/40', text: 'text-[#B91C1C]', icon: 'block' },
  'belum-lunas': { bg: 'bg-[#ffdeae]/50', border: 'border-[#feba42]/50', text: 'text-[#7f5600]', icon: 'payments' },
  'tidak-ditemukan': { bg: 'bg-[#F1F5F9]', border: 'border-[#CBD5E1]', text: 'text-[#334155]', icon: 'help' },
  'kunci-salah': { bg: 'bg-[#EF4444]/10', border: 'border-[#EF4444]/40', text: 'text-[#B91C1C]', icon: 'lock' },
  error: { bg: 'bg-[#F1F5F9]', border: 'border-[#CBD5E1]', text: 'text-[#334155]', icon: 'cloud_off' },
};

export default function CheckinScanner() {
  const storedKey = useStoredKey(KEY_STORAGE);
  const keyReady = storedKey !== null;
  const [keyInput, setKeyInput] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Alasan kenapa panitia berada di layar gerbang. Hidup terpisah dari
  // `result` karena justru dibutuhkan saat kunci dibuang dan komponen ini
  // kembali merender form, dan saat itu blok hasil pemindaian tidak ikut dirender.
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateBusy, setGateBusy] = useState(false);
  const [ringkasan, setRingkasan] = useState<Ringkasan | null>(null);
  const [ringkasanGagal, setRingkasanGagal] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recentRef = useRef<Map<string, number>>(new Map());
  const busyRef = useRef(false);
  // Diisi oleh effect penyegaran, dipanggil lagi tepat setelah pemindaian yang
  // berhasil supaya angkanya bergerak saat panitia masih menatap layar, bukan
  // lima detik kemudian, saat pandangannya sudah pindah ke peserta berikutnya.
  const segarkanRingkasanRef = useRef<(() => void) | null>(null);

  const submitCode = useCallback(async (raw: string) => {
    const code = normalizeTicketCode(raw);
    if (!code) {
      setResult({ status: 'tidak-ditemukan', message: 'Yang dipindai bukan kode tiket bootcamp.' });
      return;
    }

    const now = Date.now();
    const last = recentRef.current.get(code);
    if (last && now - last < REPEAT_IGNORE_MS) return;
    recentRef.current.set(code, now);

    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);

    try {
      const response = await fetch('/api/bootcamp-checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Dibaca langsung dari penyimpanan tiap kali, bukan dari closure: loop
        // pemindai hidup lama dan tidak boleh memegang kunci versi lama.
        body: JSON.stringify({ kode: code, kunci: readStoredKey(KEY_STORAGE) ?? '' }),
      });
      const data = (await response.json()) as ScanResult;

      setResult(data);
      setLog((entries) =>
        [
          {
            ...data,
            id: now,
            at: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          },
          ...entries,
        ].slice(0, 30)
      );

      if (data.status === 'kunci-salah') {
        setGateError('Kunci panitia yang tersimpan di HP ini salah. Masukkan ulang.');
        writeStoredKey(KEY_STORAGE, null);
      }

      // Getaran pendek untuk yang lolos, pola panjang-putus-panjang untuk yang
      // ditolak: panitia sering tidak sempat menatap layar di tengah antrean.
      navigator.vibrate?.(data.status === 'ok' ? 120 : [90, 70, 90, 70, 90]);

      if (data.status === 'ok') segarkanRingkasanRef.current?.();
    } catch {
      setResult({ status: 'error', message: 'Tidak ada koneksi ke server. Coba lagi.' });
      // Percobaan yang gagal karena jaringan tidak boleh dianggap sudah dicoba,
      // supaya pemindaian ulang atas kode yang sama langsung diproses.
      recentRef.current.delete(code);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);

    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
      .BarcodeDetector;
    if (!Detector) {
      setCameraError(
        'Browser ini belum mendukung pemindai QR bawaan. Pakai Chrome di Android, atau ketik kode tiketnya manual di bawah.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);

      const detector = new Detector({ formats: ['qr_code'] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0) await submitCode(codes[0].rawValue);
        } catch {
          // Satu frame gagal dibaca itu wajar (fokus meleset, gerak, gelap):
          // loop-nya harus terus jalan, bukan mati di frame pertama yang jelek.
        }
        if (streamRef.current) setTimeout(tick, 250);
      };
      void tick();
    } catch {
      setCameraError(
        'Kamera tidak bisa dibuka. Pastikan izin kamera diberikan dan halaman ini dibuka lewat HTTPS.'
      );
    }
  }, [submitCode]);

  useEffect(() => stopCamera, [stopCamera]);

  /**
   * Penyegaran penghitung hadir.
   *
   * Semua perubahan state terjadi di dalam callback promise, bukan di badan
   * effect, mengikuti pola yang sama dengan panel admin.
   */
  useEffect(() => {
    if (!keyReady) return;
    let alive = true;

    const tarik = () => {
      fetch('/api/bootcamp-checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ringkasan: true, kunci: readStoredKey(KEY_STORAGE) ?? '' }),
      })
        .then((response) => response.json() as Promise<Partial<Ringkasan> & { status?: string }>)
        .then((data) => {
          if (!alive) return;
          if (data.status !== 'ringkasan') {
            setRingkasanGagal(true);
            return;
          }
          setRingkasan({
            lunas: data.lunas ?? 0,
            hadir: data.hadir ?? 0,
            terbaru: data.terbaru ?? [],
          });
          setRingkasanGagal(false);
        })
        .catch(() => {
          // WiFi hotel putus sebentar itu wajar. Angka terakhir dibiarkan di
          // layar tapi ditandai, supaya tidak ada yang menyimpulkan 'sudah tidak
          // ada yang datang' dari penghitung yang sebenarnya berhenti.
          if (alive) setRingkasanGagal(true);
        });
    };

    segarkanRingkasanRef.current = tarik;
    tarik();

    const timer = setInterval(() => {
      if (!document.hidden) tarik();
    }, RINGKASAN_POLL_MS);
    const onVisible = () => {
      if (!document.hidden) tarik();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      alive = false;
      segarkanRingkasanRef.current = null;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [keyReady]);

  if (!keyReady) {
    return (
      <form
        // Kuncinya diuji ke server dulu, baru disimpan. Sebelumnya apa pun yang
        // diketik langsung diterima dan salah ketik baru ketahuan pada scan
        // pertama, di depan antrean, dan tanpa pesan apa pun karena layar
        // sudah keburu kembali ke form ini.
        onSubmit={async (event) => {
          event.preventDefault();
          const value = keyInput.trim();
          if (!value || gateBusy) return;

          setGateBusy(true);
          setGateError(null);
          try {
            const response = await fetch('/api/bootcamp-checkin', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ periksaKunci: true, kunci: value }),
            });
            const data = (await response.json()) as { status?: string; message?: string };
            if (data.status !== 'kunci-ok') {
              setGateError(data.message ?? 'Kunci panitia salah.');
              return;
            }
            setKeyInput('');
            writeStoredKey(KEY_STORAGE, value);
          } catch {
            setGateError('Tidak ada koneksi ke server. Cek sinyal WiFi, lalu coba lagi.');
          } finally {
            setGateBusy(false);
          }
        }}
        className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-6 md:p-8"
      >
        <h2 className="text-lg leading-7 font-bold text-[#01072b] mb-2">Kunci Panitia</h2>
        <p className="text-sm leading-5 text-[#46464e] mb-5">
          Masukkan kunci check-in sekali saja. Kunci disimpan di HP ini sampai Anda keluar.
        </p>
        <input
          type="password"
          value={keyInput}
          onChange={(event) => setKeyInput(event.target.value)}
          placeholder="Kunci check-in"
          autoComplete="off"
          className="w-full border border-[#CBD5E1] rounded-lg px-4 py-3 text-base focus:outline-none focus:border-[#01072b]"
        />
        {gateError && (
          <p className="flex items-start gap-2 text-sm leading-5 text-[#B91C1C] mt-3">
            <span
              className="material-symbols-outlined text-lg shrink-0"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              lock
            </span>
            {gateError}
          </p>
        )}
        <button
          type="submit"
          disabled={gateBusy}
          className="w-full bg-[#01072b] text-white font-semibold py-3.5 rounded-lg mt-4 hover:bg-[#01072b]/90 transition-colors disabled:opacity-50"
        >
          {gateBusy ? 'Memeriksa…' : 'Masuk'}
        </button>
      </form>
    );
  }

  const style = result ? STATUS_STYLES[result.status] : null;

  const persen =
    ringkasan && ringkasan.lunas > 0 ? Math.round((ringkasan.hadir / ringkasan.lunas) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* PENGHITUNG HADIR: ikut bergerak oleh pindaian meja lain */}
      <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-5">
        <div className="flex items-end justify-between gap-3 mb-3">
          <div className="min-w-0">
            <p className="text-[11px] leading-4 tracking-[0.1em] uppercase text-[#46464e] font-semibold">
              Sudah Check-in
            </p>
            <p className="text-3xl leading-9 font-bold text-[#01072b] mt-0.5">
              {ringkasan ? ringkasan.hadir : '—'}
              <span className="text-lg leading-7 font-semibold text-[#46464e]">
                {ringkasan ? ` / ${ringkasan.lunas}` : ''}
              </span>
            </p>
          </div>
          {ringkasanGagal ? (
            <span className="flex items-center gap-1.5 text-xs leading-4 text-[#B91C1C] shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
              Tidak tersambung
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs leading-4 text-[#46464e] shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
              Otomatis
            </span>
          )}
        </div>

        <div className="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
          <div
            className="h-full bg-[#10B981] transition-[width] duration-500"
            style={{ width: `${persen}%` }}
          />
        </div>

        {ringkasan && ringkasan.terbaru.length > 0 && (
          <ul className="mt-4 space-y-1.5">
            {ringkasan.terbaru.slice(0, 5).map((entry) => (
              <li
                key={`${entry.nama}-${entry.waktu}`}
                className="flex items-center gap-2 text-sm leading-5 min-w-0"
              >
                <span className="flex-grow min-w-0 truncate text-[#01072b]">{entry.nama}</span>
                <span className="text-xs leading-4 text-[#46464e] shrink-0">
                  {entry.waktu.split(' ')[1] ?? entry.waktu}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* HASIL PEMINDAIAN TERAKHIR */}
      {result && style && (
        <div className={`${style.bg} ${style.border} border rounded-2xl px-5 py-5 flex items-start gap-3`}>
          <span
            className={`material-symbols-outlined ${style.text} text-3xl shrink-0`}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            {style.icon}
          </span>
          <div className="min-w-0">
            {result.nama && (
              <p className={`text-lg leading-7 font-bold ${style.text} truncate`}>{result.nama}</p>
            )}
            <p className={`text-sm leading-5 ${style.text}`}>{result.message}</p>
            {result.kode && (
              <p className="text-xs leading-4 text-[#46464e] mt-1 tracking-[0.1em]">{result.kode}</p>
            )}
          </div>
        </div>
      )}

      {/* KAMERA */}
      <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm overflow-hidden">
        <div className="relative bg-[#01072b] aspect-[4/3]">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${scanning ? '' : 'opacity-0'}`}
          />
          {scanning && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-48 border-2 border-[#feba42] rounded-2xl shadow-[0_0_0_9999px_rgba(1,7,43,0.45)]" />
            </div>
          )}
          {!scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white/70 px-6 text-center">
              <span className="material-symbols-outlined text-5xl mb-2">qr_code_scanner</span>
              <p className="text-sm leading-5">Kamera mati</p>
            </div>
          )}
          {busy && (
            <div className="absolute top-3 right-3 bg-black/60 text-white text-xs px-3 py-1.5 rounded-full">
              Memproses…
            </div>
          )}
        </div>

        <div className="p-4">
          {scanning ? (
            <button
              type="button"
              onClick={stopCamera}
              className="w-full border border-[#01072b] text-[#01072b] font-semibold py-3.5 rounded-lg hover:bg-[#F8FAFC] transition-colors"
            >
              Hentikan Kamera
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="w-full bg-[#01072b] text-white font-semibold py-3.5 rounded-lg hover:bg-[#01072b]/90 transition-colors"
            >
              Mulai Pindai QR
            </button>
          )}
          {cameraError && (
            <p className="text-sm leading-5 text-[#B91C1C] mt-3">{cameraError}</p>
          )}
        </div>
      </div>

      {/* INPUT MANUAL */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const value = manualInput.trim();
          if (!value) return;
          void submitCode(value);
          setManualInput('');
        }}
        className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-5"
      >
        <label htmlFor="kode-manual" className="block text-sm leading-5 font-semibold text-[#01072b] mb-2">
          Ketik kode tiket
        </label>
        <div className="flex gap-2">
          <input
            id="kode-manual"
            value={manualInput}
            onChange={(event) => setManualInput(event.target.value)}
            placeholder="SDBI-XXXXXXXX"
            autoCapitalize="characters"
            autoComplete="off"
            className="flex-grow min-w-0 border border-[#CBD5E1] rounded-lg px-4 py-3 text-base tracking-[0.1em] uppercase focus:outline-none focus:border-[#01072b]"
          />
          <button
            type="submit"
            disabled={busy}
            className="shrink-0 bg-[#feba42] text-[#01072b] font-semibold px-5 rounded-lg hover:bg-[#ffdeae] transition-colors disabled:opacity-50"
          >
            Cek
          </button>
        </div>
      </form>

      {/* RIWAYAT */}
      {log.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-5">
          <h2 className="text-sm leading-5 font-bold text-[#01072b] mb-3">
            Riwayat Pindai ({log.filter((entry) => entry.status === 'ok').length} masuk)
          </h2>
          <ul className="divide-y divide-[#E2E8F0]">
            {log.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 py-2.5">
                <span
                  className={`material-symbols-outlined text-lg shrink-0 ${STATUS_STYLES[entry.status].text}`}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {STATUS_STYLES[entry.status].icon}
                </span>
                <span className="flex-grow min-w-0 truncate text-sm leading-5 text-[#01072b]">
                  {entry.nama ?? entry.kode ?? 'Tidak dikenal'}
                </span>
                <span className="text-xs leading-4 text-[#46464e] shrink-0">{entry.at}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          writeStoredKey(KEY_STORAGE, null);
          stopCamera();
        }}
        className="w-full text-sm leading-5 text-[#46464e] underline underline-offset-4 hover:text-[#01072b] transition-colors py-2"
      >
        Keluar dari mode panitia
      </button>
    </div>
  );
}
