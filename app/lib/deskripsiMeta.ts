/** Google memotong cuplikan hasil pencarian di sekitar 155 sampai 160 karakter. */
const BATAS = 155;

/**
 * Memendekkan deskripsi panjang untuk meta description: berhenti di akhir kalimat kalau
 * kalimatnya cukup panjang, kalau tidak di batas kata. Deskripsi kelas ditulis untuk halamannya
 * (sampai 670 karakter), dan tanpa ini Google yang memilih sendiri di mana memotongnya.
 */
export function deskripsiMeta(teks: string): string {
  const rapi = teks.replace(/\s+/g, " ").trim();
  if (rapi.length <= BATAS) return rapi;
  // Tanda titik harus diikuti spasi, supaya "Rp1.500" tidak dianggap akhir kalimat.
  const akhirKalimat = [...rapi.slice(0, BATAS + 1).matchAll(/[.!?](?= )/g)].at(-1)?.index ?? -1;
  if (akhirKalimat >= 80) return rapi.slice(0, akhirKalimat + 1);
  const potongan = rapi.slice(0, BATAS);
  return potongan.slice(0, potongan.lastIndexOf(" ")).replace(/[,;:.]+$/, "") + "...";
}
