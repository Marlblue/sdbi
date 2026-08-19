import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isAccessExpired, isPaymentExpired } from '../app/lib/orderExpiry.ts';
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
