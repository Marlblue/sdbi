import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPaymentWindow, formatMidtransTime } from '../app/lib/paymentWindow.ts';

describe('formatMidtransTime', () => {
  it('renders the instant in WIB with the offset Midtrans requires', () => {
    // 2026-08-26T03:07:05Z is 10:07:05 in Jakarta.
    assert.equal(
      formatMidtransTime(new Date('2026-08-26T03:07:05.000Z')),
      '2026-08-26 10:07:05 +0700'
    );
  });

  it('zero-pads every field', () => {
    assert.equal(
      formatMidtransTime(new Date('2026-01-02T00:04:05.000Z')),
      '2026-01-02 07:04:05 +0700'
    );
  });

  // A UTC instant late in the day lands on the next date in WIB; reading the
  // local parts of a shifted Date is what makes that come out right.
  it('rolls over the date when +07:00 crosses midnight', () => {
    assert.equal(
      formatMidtransTime(new Date('2026-08-26T18:30:00.000Z')),
      '2026-08-27 01:30:00 +0700'
    );
  });
});

describe('buildPaymentWindow', () => {
  const now = new Date('2026-08-26T03:07:05.000Z');

  it('backdates start_time by the skew margin so it is never in Midtrans\' future', () => {
    assert.equal(buildPaymentWindow(24, now).startTime, '2026-08-26 10:06:05 +0700');
  });

  it('measures the deadline from that same backdated start, not from now', () => {
    const { expiresAt } = buildPaymentWindow(24, now);
    assert.equal(expiresAt.toISOString(), '2026-08-27T03:06:05.000Z');
  });

  // The whole point of the module: one instant feeds both sides. If these ever
  // drift apart, the page promises time the buyer does not have.
  it('keeps start_time and expiresAt exactly `hours` apart', () => {
    const { startTime, expiresAt } = buildPaymentWindow(24, now);
    assert.equal(formatMidtransTime(new Date(expiresAt.getTime() - 24 * 3600_000)), startTime);
  });

  it('defaults to the current time when none is given', () => {
    // Satu jam dikurangi 60 detik margin, dihitung dari saat pemanggilan. Saat itu ada di
    // antara `before` dan `after`; versi lama hanya membatasi dari `before`, jadi gagal
    // setiap kali jam berganti satu milidetik di tengah pemanggilan (CI sdbi #83).
    const before = Date.now();
    const { expiresAt } = buildPaymentWindow(1);
    const after = Date.now();
    const t = expiresAt.getTime();
    assert.ok(
      t >= before + 3540_000 && t <= after + 3540_000,
      `unexpected window: ${t - before}ms after before, ${t - after}ms after after`
    );
  });
});
