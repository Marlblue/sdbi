import crypto from 'node:crypto';

/**
 * Pure decision logic for the Midtrans notification webhook, kept free of
 * Next/Supabase/Drive imports so it can be exercised directly by tests. The
 * route handler owns the side effects; everything that decides *whether* money
 * was really received lives here.
 */

export interface MidtransNotification {
  order_id?: unknown;
  status_code?: unknown;
  gross_amount?: unknown;
  signature_key?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
}

/**
 * Midtrans signs every notification with
 * sha512(order_id + status_code + gross_amount + serverKey).
 *
 * This is the only thing standing between a stranger's POST and us handing out
 * paid material for free, so it fails closed on anything unexpected: a missing
 * or non-string field, a non-hex signature, or a length mismatch.
 */
export function isValidSignature(payload: MidtransNotification, serverKey: string): boolean {
  const { order_id, status_code, gross_amount, signature_key } = payload;
  if (
    typeof order_id !== 'string' ||
    typeof status_code !== 'string' ||
    typeof gross_amount !== 'string' ||
    typeof signature_key !== 'string' ||
    !/^[0-9a-f]+$/i.test(signature_key)
  ) {
    return false;
  }

  const expected = crypto
    .createHash('sha512')
    .update(order_id + status_code + gross_amount + serverKey)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'hex');
  const actualBuf = Buffer.from(signature_key, 'hex');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Whether the notification's `gross_amount` is the amount we actually charged.
 *
 * Midtrans sends it as a decimal string ("5000.00"), so this compares
 * numerically against the integer rupiah stored on our own row rather than by
 * text — "5000" and "5000.00" are the same payment.
 *
 * The signature check above already binds gross_amount to our server key, so an
 * outsider cannot forge a cheaper one. This is the second line: it catches a
 * genuinely-signed notification that belongs to a *different* charge than the
 * order we are about to release paid material for.
 */
export function isExpectedAmount(grossAmount: unknown, expectedAmount: number): boolean {
  if (typeof grossAmount !== 'string') return false;
  // Number('') and Number('   ') are both 0, not NaN, so an empty field would
  // otherwise sail through the parse below and match a zero-rupiah order.
  const raw = grossAmount.trim();
  if (raw === '') return false;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return false;
  return parsed === expectedAmount;
}

export type TransactionOutcome = 'paid' | 'failed' | 'pending';

/**
 * Maps Midtrans transaction/fraud status onto what we should do with the order.
 *
 * The subtle case is `capture`: it means the card was charged, but the money is
 * only ours once fraud screening says `accept`. `challenge` is a human review
 * that can still go either way, so it must stay pending rather than being
 * treated as either outcome — releasing the material on a challenge would give
 * away product on a payment that may yet be reversed.
 */
export function classifyTransaction(
  transactionStatus: string,
  fraudStatus: string
): TransactionOutcome {
  if (transactionStatus === 'settlement') return 'paid';
  if (transactionStatus === 'capture') {
    if (fraudStatus === 'accept') return 'paid';
    if (fraudStatus === 'deny') return 'failed';
    return 'pending';
  }
  if (
    transactionStatus === 'deny' ||
    transactionStatus === 'cancel' ||
    transactionStatus === 'expire'
  ) {
    return 'failed';
  }
  return 'pending';
}
