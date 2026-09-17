'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { isEmail } from '../lib/formInput';
import { atribusiUntukDikirim } from '../lib/atribusiKlien';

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
// gmail.com/googlemail.com are guaranteed Google accounts; other domains
// (e.g. Google Workspace on a custom domain) may also be valid Google
// accounts, so this only triggers a non-blocking warning, not a hard error.
const KNOWN_GOOGLE_DOMAINS = ['gmail.com', 'googlemail.com'];

// Midtrans locks an order to one payment channel the moment its VA is issued,
// so "change payment method" can only ever mean starting a fresh order, and
// that used to drop the buyer back onto an empty form. Remembering the details
// makes that a single click instead of retyping three fields. Read back only on
// that return trip (see `prefill`), never on an ordinary visit.
//
// Kept on the device on purpose: order ids are only lightly random, so passing
// the buyer's name and email through the URL would hand them to anyone who
// guesses one.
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
    // Private windows and storage-blocking extensions throw on access, and a
    // hand-edited entry throws on parse. Prefill is a convenience: losing it
    // is not worth breaking the page over.
    return null;
  }
}

function saveBuyerDetails(details: BuyerDetails): void {
  try {
    window.localStorage.setItem(BUYER_DETAILS_KEY, JSON.stringify(details));
  } catch {
    // Same reasoning: never let a full or blocked store fail the checkout.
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

  // Only restore on the reorder path. On a plain visit the form must start
  // empty: a shared or office device would otherwise show the previous buyer's
  // name and email, and the next person could check out under them and have the
  // access link sent to someone else's inbox.
  //
  // The server has no localStorage, so the fields must render empty and be
  // filled in once the client takes over. A lazy initializer would run during
  // SSR too and mismatch on hydration, so this is the one correct place.
  //
  // `?isi=ulang` is read from the URL here rather than handed down as a prop:
  // reading it in the page's server component turned `/e-course/[slug]` into a
  // dynamic route, which threw away the prerender its `generateStaticParams`
  // was written for. `window.location` is used rather than `useSearchParams`
  // so this stays out of a Suspense boundary, which would have kept the buy
  // button itself out of the static HTML.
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

    // Store the validated values, not the raw fields, so a returning buyer gets
    // back exactly what was accepted.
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
          atribusi: atribusiUntukDikirim(),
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
      //
      // Snap tidak punya callback "popup sudah tampil", jadi timer ini juga
      // berbunyi untuk pembeli yang wajar saja butuh lebih dari 20 detik
      // memilih bank. Pesannya ditarik lagi di onClose: popup yang bisa ditutup
      // berarti Snap memang merespons.
      let dianggapMacet = false;
      const stuckTimeout = setTimeout(() => {
        dianggapMacet = true;
        setError('Halaman pembayaran tidak merespons. Silakan coba lagi.');
        setLoading(false);
      }, SNAP_STUCK_TIMEOUT_MS);

      window.snap.pay(data.token, {
        onSuccess: () => {
          clearTimeout(stuckTimeout);
          // Pemuatan ulang penuh memang yang diinginkan, jadi aturan lint yang
          // menyarankan router.push() tidak berlaku di sini: status pesanan
          // baru saja berubah di server, sedangkan transisi klien bisa
          // menyajikan lagi RSC payload lama dan menampilkan status basi.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = `/e-course/${slug}?status=berhasil`;
        },
        // Land on the order page, not back on the product page: Snap has no
        // back button once a VA is issued, and closing the popup used to lose
        // the VA entirely even though it stays payable for 24 hours.
        onPending: () => {
          clearTimeout(stuckTimeout);
          // Alasan yang sama seperti onSuccess: halaman pesanan harus dirender
          // ulang dari server supaya VA dan tenggatnya yang baru terbit ikut terbaca.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = `/pesanan/${data.orderId}`;
        },
        onError: () => {
          clearTimeout(stuckTimeout);
          dianggapMacet = false;
          setError('Pembayaran gagal diproses. Silakan coba lagi.');
          setLoading(false);
        },
        onClose: () => {
          clearTimeout(stuckTimeout);
          // Hanya pesan dari timer di atas yang ditarik. Pesan dari onError
          // tetap tampil setelah popup ditutup, karena itu memang kabar gagal.
          if (dianggapMacet) setError(null);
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
