import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isAccessExpired, isPaymentExpired, stalePendingCutoff } from '../app/lib/orderExpiry.ts';
// Type-only: erased before Node resolves it, so this never pulls in Supabase.
import type { Order } from '../app/lib/orders.ts';

function order(overrides: Partial<Order> = {}): Order {
  return {
    orderId: 'ECOURSE-x-abc123',
    slug: '3-ebook-praktis-bisnis-yoso-lukito',
    courseTitle: '3 Ebook Praktis',
    amount: 5000,
    customerName: 'Test',
    customerEmail: 'test@example.com',
    customerPhone: '08123456789',
    status: 'pending',
    accessToken: null,
    accessExpiresAt: null,
    driveAccessRevoked: false,
    createdAt: new Date().toISOString(),
    paidAt: null,
    snapRedirectUrl: 'https://app.midtrans.com/snap/v4/redirection/abc',
    paymentExpiresAt: null,
    pendingNotifiedAt: null,
    ...overrides,
  };
}

describe('isPaymentExpired', () => {
  it('is false while the payment window is still open', () => {
    assert.equal(isPaymentExpired(order({ paymentExpiresAt: new Date(Date.now() + 60_000).toISOString() })), false);
  });

  it('is true once the window has closed', () => {
    assert.equal(isPaymentExpired(order({ paymentExpiresAt: new Date(Date.now() - 60_000).toISOString() })), true);
  });

  // Orders created before migration 0004 have no deadline recorded. Treating
  // that as expired would hide the resume link on payments that are still good.
  it('is false when no deadline was ever recorded', () => {
    assert.equal(isPaymentExpired(order()), false);
  });
});

describe('isAccessExpired', () => {
  it('is false while access is still valid', () => {
    assert.equal(
      isAccessExpired(order({ accessExpiresAt: new Date(Date.now() + 60_000).toISOString() })),
      false
    );
  });

  it('is true once the access window has closed', () => {
    assert.equal(
      isAccessExpired(order({ accessExpiresAt: new Date(Date.now() - 60_000).toISOString() })),
      true
    );
  });

  it('is false when no access deadline was recorded', () => {
    assert.equal(isAccessExpired(order()), false);
  });
});

describe('stalePendingCutoff', () => {
  const now = new Date('2026-09-03T10:00:00.000Z');

  it('sits further back than the 24h window sent to Midtrans', () => {
    const hoursBack = (now.getTime() - stalePendingCutoff(now).getTime()) / 3_600_000;
    assert.ok(hoursBack > 24, `cutoff hanya ${hoursBack} jam ke belakang`);
  });

  // The sweep uses this only for rows with no stored deadline, so an order
  // created inside the window it can still be paid in must stay untouched.
  it('leaves an order created an hour ago outside the sweep', () => {
    const created = new Date(now.getTime() - 3_600_000);
    assert.ok(created > stalePendingCutoff(now));
  });

  it('catches an order created two days ago', () => {
    const created = new Date(now.getTime() - 48 * 3_600_000);
    assert.ok(created < stalePendingCutoff(now));
  });
});
