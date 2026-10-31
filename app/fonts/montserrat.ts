import localFont from "next/font/local";

// Montserrat untuk halaman bootcamp, tiket, sertifikat, dan panel panitia. Disimpan di repo
// (subset latin dari Google Fonts, lisensi OFL) dengan alasan yang sama seperti Poppins di
// app/layout.tsx: next/font/google mengunduh font saat `next build`, dan build gagal kalau
// runner tidak bisa menjangkau Google Fonts. Satu modul supaya filenya cuma dimuat sekali.
export const montserrat = localFont({
  src: [
    { path: "./montserrat-400-latin.woff2", weight: "400", style: "normal" },
    { path: "./montserrat-600-latin.woff2", weight: "600", style: "normal" },
    { path: "./montserrat-700-latin.woff2", weight: "700", style: "normal" },
    { path: "./montserrat-900-latin.woff2", weight: "900", style: "normal" },
  ],
});
