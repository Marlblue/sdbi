/**
 * Latar dekoratif untuk hero halaman karir.
 *
 * Hero navy polos membuat halaman lowongan terlihat seperti halaman kebijakan,
 * padahal ini halaman yang harus menahan orang cukup lama untuk membaca
 * kualifikasi. Motifnya sengaja cuma dua lapis (titik dan pita miring) dan
 * beropasitas rendah: teks di atasnya tetap yang paling kontras, dan tidak ada
 * gambar tambahan yang perlu diunduh.
 *
 * Murni hiasan, jadi aria-hidden dan tanpa pointer events: pembaca layar tidak
 * mengumumkan apa pun dari sini, dan ia tidak pernah menghalangi klik.
 */
export default function LatarHero() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Titik dibuat dengan gradient CSS, bukan SVG yang diregangkan: pola
          yang diregangkan mengikuti lebar layar berubah jadi elips di layar
          lebar. */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.14) 1.5px, transparent 1.5px)',
          backgroundSize: '26px 26px',
          maskImage: 'linear-gradient(to bottom right, black, transparent 70%)',
          WebkitMaskImage: 'linear-gradient(to bottom right, black, transparent 70%)',
        }}
      />

      {/* Pita miring di kanan. viewBox persegi dengan tinggi penuh, jadi
          lebarnya ikut proporsional dan sudut kemiringannya tidak pernah
          berubah mengikuti lebar layar. */}
      <svg
        className="absolute right-0 top-0 h-full"
        viewBox="0 0 420 420"
        fill="none"
        preserveAspectRatio="xMaxYMid slice"
      >
        <path d="M250 -40 L330 -40 L150 460 L70 460 Z" fill="#F5821F" fillOpacity="0.16" />
        <path d="M350 -40 L400 -40 L220 460 L170 460 Z" fill="#FFFFFF" fillOpacity="0.06" />
        <path d="M420 -40 L500 -40 L320 460 L240 460 Z" fill="#F5821F" fillOpacity="0.1" />
      </svg>

      <div className="absolute -top-28 right-[22%] h-72 w-72 rounded-full bg-[#F5821F]/10 blur-3xl" />
    </div>
  );
}
