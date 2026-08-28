const BULAN_PANJANG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const BULAN_PENDEK = [
  "JAN", "FEB", "MAR", "APR", "MEI", "JUN",
  "JUL", "AGU", "SEP", "OKT", "NOV", "DES",
];

const MENIT = 60_000;
const JAM = 60 * MENIT;
const HARI = 24 * JAM;

// Field `date` di Sanity hanya menyimpan tanggal tanpa jam, jadi kita
// menetapkannya ke tengah malam WIB. Offset dipaku supaya server (yang bisa
// jalan di UTC) dan browser pembaca menghitung angka yang sama.
const OFFSET_WIB = 7 * JAM;

function pecahTanggal(dateStr: string): [number, number, number] | null {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr ?? "");
  if (!cocok) return null;
  return [Number(cocok[1]), Number(cocok[2]), Number(cocok[3])];
}

/** "2026-08-28" -> "28 AGU 2026" */
export function formatTanggal(dateStr: string): string {
  const bagian = pecahTanggal(dateStr);
  if (!bagian) return dateStr ?? "";
  const [tahun, bulan, hari] = bagian;
  return `${hari} ${BULAN_PENDEK[bulan - 1]} ${tahun}`;
}

/** "2026-08-28" -> "28 Agustus 2026" */
export function formatTanggalPanjang(dateStr: string): string {
  const bagian = pecahTanggal(dateStr);
  if (!bagian) return dateStr ?? "";
  const [tahun, bulan, hari] = bagian;
  return `${hari} ${BULAN_PANJANG[bulan - 1]} ${tahun}`;
}

/** Instant tengah malam WIB dari sebuah tanggal, dalam epoch ms. */
export function waktuTerbit(dateStr: string): number | null {
  const bagian = pecahTanggal(dateStr);
  if (!bagian) return null;
  const [tahun, bulan, hari] = bagian;
  return Date.UTC(tahun, bulan - 1, hari) - OFFSET_WIB;
}

/** "2026-08-28" pada 28 Agustus 2026 pukul 12.00 WIB -> "12 jam lalu" */
export function formatWaktuRelatif(dateStr: string, sekarang: Date = new Date()): string {
  const terbit = waktuTerbit(dateStr);
  if (terbit === null) return "";

  const selisih = sekarang.getTime() - terbit;
  if (selisih < MENIT) return "baru saja";
  if (selisih < JAM) return `${Math.floor(selisih / MENIT)} menit lalu`;
  if (selisih < HARI) return `${Math.floor(selisih / JAM)} jam lalu`;

  const hari = Math.floor(selisih / HARI);
  if (hari < 7) return `${hari} hari lalu`;
  if (hari < 30) return `${Math.floor(hari / 7)} minggu lalu`;
  if (hari < 365) return `${Math.floor(hari / 30)} bulan lalu`;
  return `${Math.floor(hari / 365)} tahun lalu`;
}
