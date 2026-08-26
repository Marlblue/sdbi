'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Script from 'next/script';

interface SnapCallbacks {
  onSuccess?: (result: unknown) => void;
  onPending?: (result: unknown) => void;
  onError?: (result: unknown) => void;
  onClose?: () => void;
}

declare global {
  interface Window {
    snap?: {
      pay: (token: string, options?: SnapCallbacks) => void;
      /** Renders the same widget into an element instead of over the page. */
      embed?: (token: string, options: SnapCallbacks & { embedId: string }) => void;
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

// Midtrans locks an order to one payment channel the moment its VA is issued,
// so "change payment method" can only ever mean starting a fresh order — and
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
    // hand-edited entry throws on parse. Prefill is a convenience — losing it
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
  /** Only true when the buyer came back from their own order page to reorder. */
  prefill?: boolean;
}

/** What the checkout is currently showing. */
type Stage =
  | { name: 'form' }
  | { name: 'creating' }
  /** Token in hand; the Snap widget mounts into our own container. */
  | { name: 'paying'; token: string; orderId: string };

export default function BuyCourseButton({ slug, className, prefill = false }: BuyCourseButtonProps) {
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
  useEffect(() => {
    if (!prefill) return;
    const saved = readBuyerDetails();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring persisted input, not deriving state from props
    if (saved) setDetails(saved);
  }, [prefill]);

  const [stage, setStage] = useState<Stage>({ name: 'form' });
  const [error, setError] = useState<string | null>(null);

  // Two checkout cards never share a page today, but the id is what Snap mounts
  // into — deriving it from the slug keeps that true if one ever does.
  const embedId = `snap-embed-${slug}`;
  const embedRef = useRef<HTMLDivElement | null>(null);

  const nameValid = name.trim().length >= 2;
  const emailValid = EMAIL_REGEX.test(email.trim());
  const phoneValid = PHONE_REGEX.test(phone.trim().replace(/[\s-]/g, ''));
  const formValid = nameValid && emailValid && phoneValid;

  const emailDomain = email.trim().split('@')[1]?.toLowerCase() ?? '';
  const showGoogleAccountWarning = emailValid && !KNOWN_GOOGLE_DOMAINS.includes(emailDomain);

  const loading = stage.name === 'creating';

  /** Tear the widget out and hand the buyer back their form. */
  const resetToForm = useCallback(() => {
    if (embedRef.current) embedRef.current.innerHTML = '';
    setStage({ name: 'form' });
  }, []);

  // Snap mounts by element id, so the container has to be on the page before
  // we call it — which means this cannot live inside the click handler.
  useEffect(() => {
    if (stage.name !== 'paying') return;

    const callbacks: SnapCallbacks = {
      onSuccess: () => {
        window.location.href = `/e-course/${slug}?status=berhasil`;
      },
      // Land on the order page, not back on the product page: Snap has no back
      // button once a channel is locked in, and leaving used to lose the
      // payment details entirely even though they stay valid for a while.
      onPending: () => {
        window.location.href = `/pesanan/${stage.orderId}`;
      },
      onError: () => {
        setError('Pembayaran gagal diproses. Silakan coba lagi.');
        resetToForm();
      },
      onClose: () => {
        resetToForm();
      },
    };

    // Armed before the call, so it also covers snap.js having gone missing
    // between the click and here: the widget can fail to paint without ever
    // firing a callback (a broken Midtrans asset deploy has done it), which
    // would otherwise leave the buyer staring at an empty box with no way out.
    const stuckTimeout = setTimeout(() => {
      if (embedRef.current && embedRef.current.childElementCount === 0) {
        setError('Halaman pembayaran tidak merespons. Silakan coba lagi.');
        resetToForm();
      }
    }, SNAP_STUCK_TIMEOUT_MS);

    // Older snap.js builds only ship `pay`. Falling back to the popup keeps
    // checkout working rather than trading a paying customer for a nicer frame.
    if (typeof window.snap?.embed === 'function') {
      window.snap.embed(stage.token, { embedId, ...callbacks });
    } else {
      window.snap?.pay(stage.token, callbacks);
    }

    embedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });

    return () => clearTimeout(stuckTimeout);
  }, [stage, slug, embedId, resetToForm]);

  const handleBuy = async () => {
    if (stage.name !== 'form') return;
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
    setStage({ name: 'creating' });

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
        }),
        signal: controller.signal,
      });
      clearTimeout(fetchTimeout);
      const data = await res.json();

      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Gagal membuat transaksi.');
      }

      // Checked here rather than in the mount effect so a still-loading snap.js
      // costs the buyer an error they can retry, not 20s in front of a blank box.
      if (!window.snap) {
        throw new Error('Layanan pembayaran belum siap, silakan coba lagi sesaat lagi.');
      }

      setStage({ name: 'paying', token: data.token, orderId: data.orderId });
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
      setStage({ name: 'form' });
    }
  };

  return (
    <div>
      <Script src={SNAP_SRC} data-client-key={MIDTRANS_CLIENT_KEY} strategy="afterInteractive" />

      {stage.name === 'paying' ? (
        <div data-snap-embed>
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="text-xs font-bold text-[#6B7280]">Pilih Metode Pembayaran</p>
            <button
              type="button"
              onClick={resetToForm}
              className="text-xs font-bold text-[#6B7280] hover:text-[#0A1E3F] underline underline-offset-2"
            >
              Ubah data
            </button>
          </div>
          {/* min-height reserves the widget's space so the card does not lurch
              when the iframe finally paints. */}
          <div
            id={embedId}
            ref={embedRef}
            className="min-h-[420px] w-full overflow-hidden rounded-xl border border-gray-100"
          />
          <p className="text-[11px] text-[#6B7280] mt-3 text-center">
            Pembayaran diproses aman oleh Midtrans. Link akses materi dikirim ke{' '}
            <span className="font-semibold break-all">{email.trim()}</span> setelah pembayaran
            dikonfirmasi.
          </p>
        </div>
      ) : (
        <>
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
              ⚠️ Materi diakses lewat Google Drive dan hanya bisa dibuka dari akun Google yang aktif
              dengan email ini. Jika email ini bukan akun Google (Gmail atau Google Workspace), Anda
              tidak akan bisa membuka materinya.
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
        </>
      )}

      {error && <p className="text-red-500 text-xs mt-2 text-center">{error}</p>}
    </div>
  );
}
