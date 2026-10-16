/**
 * Logika kolom pencarian artikel yang tahan balapan, terpisah dari komponennya supaya bisa
 * dites tanpa React.
 *
 * Kata kunci hidup di URL (?q=), tapi kolomnya dikendalikan lokal supaya mengetik tidak
 * menunggu server. Masalahnya, URL juga berubah karena pencarian kolom ini sendiri, dan
 * hasilnya tiba saat pengunjung sudah mengetik lebih jauh. Kalau setiap perubahan URL disalin
 * ke kolom, huruf yang baru diketik tertimpa: "bisni" mundur jadi "bis".
 *
 * Jadi kolom mencatat kiriman yang belum terbalas. URL yang cocok dengan salah satunya adalah
 * hasil kiriman sendiri dan tidak menyentuh kolom; begitu URL menyusul kiriman terakhir,
 * catatannya dikosongkan. URL lain berarti navigasi dari luar (Back, tautan yang mengganti
 * ?q=) dan kolom mengikutinya.
 */

/** Batas catatan, untuk jaga-jaga kalau balasan navigasi tidak pernah tiba. */
const BATAS_CATATAN = 10;

/** Catat satu kata kunci yang baru saja dikirim kolom ini. */
export function catatKiriman(tertunda: readonly string[], kataKunci: string): string[] {
  const k = kataKunci.trim();
  return [...tertunda.filter((x) => x !== k), k].slice(-BATAS_CATATAN);
}

/**
 * Putuskan apa yang dilakukan kolom saat kata kunci di URL berubah: `ikuti` kalau perubahannya
 * dari luar, dan catatan kiriman tertunda yang baru.
 */
export function terimaUrl(
  tertunda: readonly string[],
  kataKunciUrl: string
): { ikuti: boolean; tertunda: string[] } {
  const k = kataKunciUrl.trim();
  if (tertunda.length > 0 && k === tertunda[tertunda.length - 1]) return { ikuti: false, tertunda: [] };
  if (tertunda.includes(k)) return { ikuti: false, tertunda: [...tertunda] };
  return { ikuti: true, tertunda: [] };
}

/** Jeda setelah ketikan terakhir sebelum pencarian dikirim. */
export const JEDA_KETIK_MS = 300;
