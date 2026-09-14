/**
 * Alamat dan autentikasi API Midtrans, dipakai route pembuatan transaksi dan
 * sapuan rekonsiliasi di cron.
 *
 * Satu tempat untuk memilih sandbox atau produksi, karena salah pilih di satu
 * pemanggil saja berarti transaksi dibuat di satu lingkungan lalu statusnya
 * ditanyakan di lingkungan lain, dan jawabannya selalu "tidak ada", yang oleh
 * rekonsiliasi dibaca sebagai order gagal.
 */

const IS_PRODUCTION = process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === 'true';

export const SNAP_API_URL = IS_PRODUCTION
  ? 'https://app.midtrans.com/snap/v1/transactions'
  : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

const CORE_API_BASE = IS_PRODUCTION ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';

export function midtransAuthHeader(serverKey: string): string {
  return `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`;
}

/** Batas tunggu per permintaan status: sapuan cron tidak boleh macet karena satu order. */
const STATUS_TIMEOUT_MS = 10 * 1000;

/**
 * Jawaban mentah API status untuk satu order. Melempar hanya kalau Midtrans
 * tidak terjangkau sama sekali; menafsirkan isinya adalah tugas
 * putuskanRekonsiliasi().
 */
export async function ambilStatusTransaksi(
  orderId: string,
  serverKey: string
): Promise<{ httpStatus: number; body: unknown }> {
  const response = await fetch(`${CORE_API_BASE}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: 'application/json', Authorization: midtransAuthHeader(serverKey) },
    signal: AbortSignal.timeout(STATUS_TIMEOUT_MS),
  });
  const body: unknown = await response.json().catch(() => null);
  return { httpStatus: response.status, body };
}
