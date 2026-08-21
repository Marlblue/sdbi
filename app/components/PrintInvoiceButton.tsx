'use client';

/** `label` dipakai halaman tiket, yang mencetak tiket dan bukan invoice. */
export default function PrintInvoiceButton({ label = 'Unduh Invoice (PDF)' }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="w-full border border-[#01072b] text-[#01072b] text-base leading-6 font-semibold py-4 rounded-lg flex items-center justify-center gap-2 hover:bg-[#F8FAFC] transition-colors duration-200"
    >
      <span className="material-symbols-outlined">download</span>
      {label}
    </button>
  );
}
