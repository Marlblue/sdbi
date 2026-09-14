/**
 * Kunci service account Google, dibaca dari GOOGLE_SERVICE_ACCOUNT_KEY.
 *
 * Sebelumnya ditulis ulang di tiga tempat (Drive, Sheets, dan /api/diag/config)
 * dengan pemeriksaan yang berbeda-beda: satu memeriksa env kosong, yang lain
 * langsung JSON.parse dan meneruskan `undefined` ke GoogleAuth kalau ruasnya
 * tidak ada. Kunci yang terpotong jadi muncul sebagai tiga galat berbeda di
 * tiga layar, padahal sebabnya satu.
 */

export interface KunciServiceAccount {
  client_email: string;
  private_key: string;
}

/** Melempar dengan pesan yang menyebut sebabnya, tidak pernah nilainya. */
export function bacaKunciServiceAccount(): KunciServiceAccount {
  const encoded = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!encoded) throw new Error('GOOGLE_SERVICE_ACCOUNT_KEY belum dikonfigurasi.');

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64').toString('utf-8'));
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_KEY tidak bisa di-decode base64 menjadi JSON.');
  }

  const data = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  if (typeof data.client_email !== 'string' || typeof data.private_key !== 'string') {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_KEY tidak memuat client_email dan private_key.');
  }
  return { client_email: data.client_email, private_key: data.private_key };
}

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive'];
