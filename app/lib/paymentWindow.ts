/**
 * Jendela bayar yang dikirim ke Midtrans, dihitung sekali supaya kedua pihak memakai saat
 * yang sama. Tanpa `start_time`, tenggat yang kita simpan dan tampilkan selalu lebih lambat
 * dari tenggat Midtrans yang sebenarnya.
 */

/** WIB tanpa DST, jadi selisihnya tetap. */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Midtrans menolak `start_time` yang ada di masa depan menurut jamnya, dan jam kita bukan
 * jamnya. Dimundurkan semenit: pembeli kehilangan 60 detik dari 24 jam, lebih murah daripada
 * checkout yang gagal karena jam bergeser.
 */
const CLOCK_SKEW_MARGIN_MS = 60 * 1000;

const pad = (n: number) => String(n).padStart(2, '0');

/** `yyyy-MM-dd HH:mm:ss +0700`: satu-satunya bentuk yang diterima Midtrans di sini. */
export function formatMidtransTime(date: Date): string {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return (
    `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(wib.getUTCDate())} ` +
    `${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}:${pad(wib.getUTCSeconds())} +0700`
  );
}

export interface PaymentWindow {
  /** Dikirim sebagai `expiry.start_time`. */
  startTime: string;
  /** Tenggat dari saat yang sama, untuk disimpan dan ditampilkan. */
  expiresAt: Date;
}

export function buildPaymentWindow(hours: number, now: Date = new Date()): PaymentWindow {
  const start = new Date(now.getTime() - CLOCK_SKEW_MARGIN_MS);
  return {
    startTime: formatMidtransTime(start),
    expiresAt: new Date(start.getTime() + hours * 60 * 60 * 1000),
  };
}
