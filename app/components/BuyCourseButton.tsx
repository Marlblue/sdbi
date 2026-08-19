'use client';

import { useState } from 'react';
import Script from 'next/script';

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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(\+62|62|0)8[0-9]{7,11}$/;
const FETCH_TIMEOUT_MS = 15_000;
const SNAP_STUCK_TIMEOUT_MS = 20_000;
// gmail.com/googlemail.com are guaranteed Google accounts; other domains
// (e.g. Google Workspace on a custom domain) may also be valid Google
// accounts, so this only triggers a non-blocking warning, not a hard error.
const KNOWN_GOOGLE_DOMAINS = ['gmail.com', 'googlemail.com'];

interface BuyCourseButtonProps {
  slug: string;
  className?: string;
}

export default function BuyCourseButton({ slug, className }: BuyCourseButtonProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameValid = name.trim().length >= 2;
  const emailValid = EMAIL_REGEX.test(email.trim());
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

      // Snap's popup can render blank without ever firing a callback (e.g. a broken
      // Midtrans asset deploy), which would otherwise leave the button stuck forever.
      const stuckTimeout = setTimeout(() => {
        setError('Halaman pembayaran tidak merespons. Silakan coba lagi.');
        setLoading(false);
      }, SNAP_STUCK_TIMEOUT_MS);

      window.snap.pay(data.token, {
        onSuccess: () => {
          clearTimeout(stuckTimeout);
          window.location.href = `/e-course/${slug}?status=berhasil`;
        },
        // Land on the order page, not back on the product page: Snap has no
        // back button once a VA is issued, and closing the popup used to lose
        // the VA entirely even though it stays payable for 24 hours.
        onPending: () => {
          clearTimeout(stuckTimeout);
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
        value={name}
        onChange={(e) => setName(e.target.value)}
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
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="nama@email.com"
        disabled={loading}
        className="w-full mb-3 px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5821F] disabled:opacity-60"
      />
      {showGoogleAccountWarning && (
        <p className="text-amber-600 text-xs mb-3 -mt-1">
          ⚠️ Materi diakses lewat Google Drive dan hanya bisa dibuka dari akun Google yang aktif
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
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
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
