/**
 * The payment window we hand to Midtrans, computed once so both sides agree on
 * the same instant.
 *
 * Previously the route sent `expiry` with no `start_time` and then re-derived
 * the deadline from `Date.now()` *after* the Snap call returned. Midtrans had
 * already started its own clock at transaction time, so the deadline we stored
 * and displayed always sat a round-trip later than the real one — the page
 * promised time the buyer did not have.
 */

/** WIB has no DST, so the offset is a constant and needs no timezone database. */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Midtrans rejects a `start_time` in its own future, and our clock is not its
 * clock. Backdating by a minute makes that impossible; the buyer loses 60s of a
 * 24h window, which is cheaper than a checkout that 400s on clock drift.
 */
const CLOCK_SKEW_MARGIN_MS = 60 * 1000;

const pad = (n: number) => String(n).padStart(2, '0');

/** `yyyy-MM-dd HH:mm:ss +0700` — the only shape Midtrans accepts here. */
export function formatMidtransTime(date: Date): string {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return (
    `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(wib.getUTCDate())} ` +
    `${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}:${pad(wib.getUTCSeconds())} +0700`
  );
}

export interface PaymentWindow {
  /** Sent as `expiry.start_time`. */
  startTime: string;
  /** The same instant the deadline is measured from, for storage and display. */
  expiresAt: Date;
}

export function buildPaymentWindow(hours: number, now: Date = new Date()): PaymentWindow {
  const start = new Date(now.getTime() - CLOCK_SKEW_MARGIN_MS);
  return {
    startTime: formatMidtransTime(start),
    expiresAt: new Date(start.getTime() + hours * 60 * 60 * 1000),
  };
}
