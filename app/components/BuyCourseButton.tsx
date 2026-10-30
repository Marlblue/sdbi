'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { isEmail } from '../lib/formInput';
import { KUNCI_PEMBELIAN_TERTUNDA } from '../lib/pembelianTertunda';

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        options?: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

const SNAP_SRC =
  process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === 'true'
    ? 'https://app.midtrans.com/snap/snap.js'
    : 'https://app.sandbox.midtrans.com/snap/snap.js';

const MIDTRANS_CLIENT_KEY = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ?? '';

const PHONE_REGEX = /^(\+62|62|0)8[0-9]{7,11}$/;
const FETCH_TIMEOUT_MS = 15_000;
const SNAP_STUCK_TIMEOUT_MS = 20_000;
// gmail.com/googlemail.com pasti akun Google; domain lain (mis. Google Workspace) bisa juga,
// jadi ini cuma peringatan, bukan penolakan.
const KNOWN_GOOGLE_DOMAINS = ['gmail.com', 'googlemail.com'];

// Midtrans mengunci order ke satu metode bayar begitu VA terbit, jadi "ganti metode
// pembayaran" berarti order baru. Data pembeli diingat supaya tidak perlu mengetik ulang,
// dan hanya dibaca di jalur ganti metode itu, bukan kunjungan biasa.
//
// Disimpan di perangkat, bukan di URL: order id tidak terlalu acak, jadi nama dan email di
// URL bisa dibaca siapa pun yang menebaknya.
const BUYER_DETAILS_KEY = 'sdbi:buyer-details';

interface BuyerDetails {
  name: string;
  email: string;
  phone: string;
}

function readBuyerDetails(): BuyerDetails | null {
  try {
    const raw = window.localStorage.getItem(BUYER_DETAILS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof (parsed as BuyerDetails).name !== 'string' ||
      typeof (parsed as BuyerDetails).email !== 'string' ||
      typeof (parsed as BuyerDetails).phone !== 'string'
    ) {
      return null;
    }
    return parsed as BuyerDetails;
  } catch {
    // Jendela privat dan ekstensi pemblokir melempar saat diakses, isian yang diedit
    // tangan melempar saat di-parse. Isian otomatis cuma kemudahan.
    return null;
  }
}

function saveBuyerDetails(details: BuyerDetails): void {
  try {
    window.localStorage.setItem(BUYER_DETAILS_KEY, JSON.stringify(details));
  } catch {
    // Penyimpanan penuh atau diblokir tidak boleh menggagalkan checkout.
  }
}

interface BuyCourseButtonProps {
  slug: string;
  className?: string;
}

export default function BuyCourseButton({ slug, className }: BuyCourseButtonProps) {
  const [details, setDetails] = useState<BuyerDetails>({ name: '', email: '', phone: '' });
  const { name, email, phone } = details;
  const update = (patch: Partial<BuyerDetails>) => setDetails((d) => ({ ...d, ...patch }));

  // Hanya dipulihkan di jalur pesan ulang. Kunjungan biasa mulai kosong: di perangkat
  // bersama, pembeli berikutnya bisa checkout memakai nama dan email orang sebelumnya,
  // dan tautan aksesnya terkirim ke inbox orang lain.
  //
  // Diisi setelah hidrasi, bukan lewat initializer: server tidak punya localStorage, dan
  // initializer ikut jalan saat SSR sehingga hasilnya tidak cocok.
  //
  // `?isi=ulang` dibaca dari window.location, bukan prop atau useSearchParams: membacanya
  // di server membuat halaman jadi dinamis (prerender hilang), dan useSearchParams butuh
  // Suspense yang mengeluarkan tombol beli dari HTML statis.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('isi') !== 'ulang') return;
    const saved = readBuyerDetails();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring persisted input, not deriving state from props
    if (saved) setDetails(saved);
  }, []);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameValid = name.trim().length >= 2;
  const emailValid = isEmail(email.trim());
  const phoneValid = PHONE_REGEX.test(phone.trim().replace(/[\s-]/g, ''));
  const formValid = nameValid && emailValid && phoneValid;

  const emailDomain = email.trim().split('@')[1]?.toLowerCase() ?? '';
  const showGoogleAccountWarning = emailValid && !KNOWN_GOOGLE_DOMAINS.includes(emailDomain);

  const handleBuy = async () => {
    if (loading) return;
    if (!nameValid) {
      setError('Masukkan nama lengkap Anda.');
      return;
    }
    if (!emailValid) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (!phoneValid) {
      setError('Masukkan nomor WhatsApp yang valid (contoh: 081234567890).');
      return;
    }
    setError(null);
    setLoading(true);

    // Yang disimpan nilai yang sudah lolos validasi, bukan isian mentahnya.
    saveBuyerDetails({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim().replace(/[\s-]/g, ''),
    });

    const controller = new AbortController();
    const fetchTimeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch('/api/midtrans/transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim().replace(/[\s-]/g, ''),
        }),
        signal: controller.signal,
      });
      clearTimeout(fetchTimeout);
      const data = await res.json();

      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Gagal membuat transaksi.');
      }

      if (!window.snap) {
        throw new Error('Layanan pembayaran belum siap, silakan coba lagi sesaat lagi.');
      }

      // Popup Snap bisa tampil kosong tanpa pernah memanggil callback (mis. aset Midtrans
      // rusak); tanpa batas waktu ini tombolnya macet selamanya.
      const stuckTimeout = setTimeout(() => {
        setError('Halaman pembayaran tidak merespons. Silakan coba lagi.');
        setLoading(false);
      }, SNAP_STUCK_TIMEOUT_MS);

      window.snap.pay(data.token, {
        onSuccess: () => {
          clearTimeout(stuckTimeout);
          // Event `purchase` didorong di halaman tujuan, bukan di sini: pemuatan
          // penuh di bawah membuang dataLayer halaman ini sebelum GTM sempat
          // mengirimnya. Lihat pembelianTertunda.ts.
          try {
            window.sessionStorage.setItem(
              KUNCI_PEMBELIAN_TERTUNDA,
              JSON.stringify({ slug, id: crypto.randomUUID() })
            );
          } catch {
            // Penyimpanan yang diblokir cuma menghilangkan satu event pelacakan.
          }
          // Pemuatan ulang penuh memang yang diinginkan, jadi aturan lint yang
          // menyarankan router.push() tidak berlaku di sini: status pesanan
          // baru saja berubah di server, sedangkan transisi klien bisa
          // menyajikan lagi RSC payload lama dan menampilkan status basi.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = `/e-course/${slug}?status=berhasil`;
        },
        // Ke halaman pesanan, bukan halaman produk: setelah VA terbit, Snap tidak punya
        // tombol kembali, dan menutup popup menghilangkan VA yang masih bisa dibayar 24 jam.
        onPending: () => {
          clearTimeout(stuckTimeout);
          // Alasan yang sama seperti onSuccess: halaman pesanan harus dirender
          // ulang dari server supaya VA dan tenggatnya yang baru terbit ikut terbaca.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = `/pesanan/${data.orderId}`;
        },
        onError: () => {
          clearTimeout(stuckTimeout);
          setError('Pembayaran gagal diproses. Silakan coba lagi.');
          setLoading(false);
        },
        onClose: () => {
          clearTimeout(stuckTimeout);
          setLoading(false);
        },
      });
    } catch (err) {
      clearTimeout(fetchTimeout);
      const timedOut = err instanceof Error && err.name === 'AbortError';
      setError(
        timedOut
          ? 'Layanan pembayaran tidak merespons. Silakan coba lagi.'
          : err instanceof Error
            ? err.message
            : 'Terjadi kesalahan, silakan coba lagi.'
      );
      setLoading(false);
    }
  };

  return (
    <div>
      <Script src={SNAP_SRC} data-client-key={MIDTRANS_CLIENT_KEY} strategy="afterInteractive" />
      <label htmlFor={`name-${slug}`} className="block text-xs font-bold text-[#6B7280] mb-1.5">
        Nama Lengkap
      </label>
      <input
        id={`name-${slug}`}
        type="text"
        autoComplete="name"
        value={name}
        onChange={(e) => update({ name: e.target.value })}
        placeholder="Nama Anda"
        disabled={loading}
        className="w-full mb-3 px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5821F] disabled:opacity-60"
      />
      <label htmlFor={`email-${slug}`} className="block text-xs font-bold text-[#6B7280] mb-1.5">
        Email untuk pengiriman akses materi
      </label>
      <input
        id={`email-${slug}`}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => update({ email: e.target.value })}
        placeholder="nama@email.com"
        disabled={loading}
        className="w-full mb-3 px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5821F] disabled:opacity-60"
      />
      {showGoogleAccountWarning && (
        <p className="text-amber-600 text-xs mb-3 -mt-1">
          Penting: materi diakses lewat Google Drive dan hanya bisa dibuka dari akun Google yang aktif
          dengan email ini. Jika email ini bukan akun Google (Gmail atau Google Workspace), Anda tidak
          akan bisa membuka materinya.
        </p>
      )}
      <label htmlFor={`phone-${slug}`} className="block text-xs font-bold text-[#6B7280] mb-1.5">
        Nomor WhatsApp
      </label>
      <input
        id={`phone-${slug}`}
        type="tel"
        autoComplete="tel"
        value={phone}
        onChange={(e) => update({ phone: e.target.value })}
        placeholder="081234567890"
        disabled={loading}
        className="w-full mb-3 px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5821F] disabled:opacity-60"
      />
      <button
        type="button"
        onClick={handleBuy}
        disabled={loading || !formValid}
        className={`${className ?? ''} disabled:opacity-60 disabled:cursor-not-allowed`}
      >
        {loading ? 'Memproses...' : 'Beli Sekarang'}
      </button>
      <p className="text-[11px] text-[#6B7280] mt-2 text-center">
        Link akses materi akan dikirim ke email ini setelah pembayaran dikonfirmasi.
      </p>
      {error && <p className="text-red-500 text-xs mt-2 text-center">{error}</p>}
    </div>
  );
}
