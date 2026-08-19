'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Shown when a buyer lands back on the course page after paying.
 *
 * The confirmation used to be a line of text in a tinted box, which is easy to
 * scroll past at the exact moment someone wants to be told the money arrived.
 * A dialog with a drawn checkmark stops and answers that. It is dismissible and
 * the same wording stays on the page behind it, so nothing depends on catching
 * it — closing this loses no information.
 */
export default function PaymentSuccessDialog({
  courseTitle,
  isEbook,
}: {
  courseTitle: string;
  isEbook?: boolean;
}) {
  const [open, setOpen] = useState(true);
  const closeRef = useRef<HTMLButtonElement>(null);
  const noun = isEbook ? 'ebook' : 'kelas';

  useEffect(() => {
    if (!open) return;

    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);

    // The page behind is long; letting it scroll under the dialog makes the
    // dismissal feel broken on a phone.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Hides the floating WhatsApp button, which is fixed at z-index 999 and
    // lands right on top of the primary action at phone widths.
    document.body.classList.add('modal-open');

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove('modal-open');
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-[#0A1E3F]/60 backdrop-blur-sm p-4 animate-[fadeIn_200ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-success-title"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-sm bg-white rounded-3xl p-8 text-center shadow-2xl animate-[popIn_260ms_cubic-bezier(0.2,0.8,0.2,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[#1F7A4D]/10 flex items-center justify-center">
          <svg
            className="w-11 h-11 text-[#1F7A4D]"
            viewBox="0 0 52 52"
            fill="none"
            stroke="currentColor"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path
              d="M14 27l8 8 16-16"
              pathLength={1}
              className="[stroke-dasharray:1] [stroke-dashoffset:1] animate-[drawCheck_420ms_160ms_ease-out_forwards] motion-reduce:animate-none motion-reduce:[stroke-dashoffset:0]"
            />
          </svg>
        </div>

        <h2 id="payment-success-title" className="text-2xl font-bold text-[#0A1E3F] mb-3">
          Pembayaran Berhasil
        </h2>
        <p className="text-sm text-[#6B7280] mb-2">
          Terima kasih telah membeli <span className="font-bold text-[#0A1E3F]">{courseTitle}</span>.
        </p>
        <p className="text-sm text-[#6B7280] mb-7">
          Kami sedang memverifikasi pembayaran Anda. Link akses {noun} dikirim ke email Anda dalam
          beberapa menit.
        </p>

        <button
          ref={closeRef}
          type="button"
          onClick={() => setOpen(false)}
          className="w-full bg-[#F5821F] text-white font-bold rounded-xl px-6 py-3.5 hover:bg-[#F5821F]/90 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5821F]"
        >
          Mengerti
        </button>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes popIn {
          from { opacity: 0; transform: translateY(12px) scale(.96) }
          to { opacity: 1; transform: none }
        }
        @keyframes drawCheck { to { stroke-dashoffset: 0 } }
        @media (prefers-reduced-motion: reduce) {
          .animate-\\[fadeIn_200ms_ease-out\\],
          .animate-\\[popIn_260ms_cubic-bezier\\(0\\.2\\,0\\.8\\,0\\.2\\,1\\)\\] { animation: none }
        }
      `}</style>
    </div>
  );
}
