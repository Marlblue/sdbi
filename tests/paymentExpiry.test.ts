import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  aksesDiakhiriRefund,
  filterPendingKedaluwarsa,
  isAccessExpired,
  isPaymentExpired,
  JENDELA_TOMBOL_AKSES_MS,
  lewatBatasTungguPending,
  stalePendingCutoff,
  tombolAksesBolehTampil,
} from '../app/lib/orderExpiry.ts';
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
    accessEmailSentAt: null,
    driveGrantedAt: null,
    drivePermissionId: null,
    refundedAt: null,
    atribusi: null,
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

describe('filterPendingKedaluwarsa', () => {
  const now = new Date('2026-09-03T10:00:00.000Z');

  // Tanpa kutip, PostgREST memecah stempel ISO di "." dan ":" lalu menolak
  // seluruh kueri, dan sapuan jam-jaman gagal tanpa menyentuh satu baris pun.
  it('mengutip kedua stempel waktu', () => {
    const filter = filterPendingKedaluwarsa(now);
    assert.ok(filter.includes(`payment_expires_at.lt."${now.toISOString()}"`), filter);
    assert.ok(filter.includes(`created_at.lt."${stalePendingCutoff(now).toISOString()}"`), filter);
  });

  it('memakai created_at hanya untuk baris tanpa tenggat', () => {
    assert.match(filterPendingKedaluwarsa(now), /and\(payment_expires_at\.is\.null,created_at\.lt\./);
  });
});

describe('lewatBatasTungguPending', () => {
  const now = new Date('2026-09-10T10:00:00.000Z');
  const jam = (n: number) => new Date(now.getTime() - n * 3_600_000).toISOString();

  it('masih menunggu sehari setelah tenggat', () => {
    assert.equal(lewatBatasTungguPending(order({ paymentExpiresAt: jam(24) }), now), false);
  });

  it('berhenti menunggu setelah tiga hari lewat tenggat', () => {
    assert.equal(lewatBatasTungguPending(order({ paymentExpiresAt: jam(24 * 3 + 1) }), now), true);
  });

  it('menghitung dari created_at kalau tenggat tidak pernah tercatat', () => {
    assert.equal(lewatBatasTungguPending(order({ createdAt: jam(24) }), now), false);
    assert.equal(lewatBatasTungguPending(order({ createdAt: jam(24 * 5) }), now), true);
  });
});

describe('tombolAksesBolehTampil', () => {
  const paidAt = Date.parse('2026-09-14T10:00:00Z');
  const lunas = (overrides: Partial<Order> = {}) =>
    order({ status: 'paid', accessToken: 'token', paidAt: new Date(paidAt).toISOString(), ...overrides });

  it('menampilkan tombol bagi pembeli yang baru kembali dari halaman pembayaran', () => {
    assert.equal(tombolAksesBolehTampil(lunas(), paidAt + 5 * 60 * 1000), true);
  });

  // Nomor pesanan beredar di URL finish, email pengingat, dan riwayat browser,
  // jadi setelah jendelanya lewat tautan akses cuma ada di email akses.
  it('menyembunyikan tombol setelah jendelanya lewat', () => {
    assert.equal(tombolAksesBolehTampil(lunas(), paidAt + JENDELA_TOMBOL_AKSES_MS + 1), false);
  });

  it('tidak pernah menampilkan tombol untuk order yang belum lunas atau tanpa token', () => {
    assert.equal(tombolAksesBolehTampil(lunas({ status: 'pending' }), paidAt), false);
    assert.equal(tombolAksesBolehTampil(lunas({ accessToken: null }), paidAt), false);
    assert.equal(tombolAksesBolehTampil(lunas({ paidAt: null }), paidAt), false);
  });
});

describe('aksesDiakhiriRefund', () => {
  const now = Date.parse('2026-09-14T10:00:00Z');

  it('benar untuk refund penuh, yang memotong masa akses', () => {
    const o = order({ refundedAt: new Date(now - 1000).toISOString(), accessExpiresAt: new Date(now - 1000).toISOString() });
    assert.equal(aksesDiakhiriRefund(o, now), true);
  });

  it('salah untuk refund sebagian, yang aksesnya tetap berjalan', () => {
    const o = order({ refundedAt: new Date(now - 1000).toISOString(), accessExpiresAt: new Date(now + 1e9).toISOString() });
    assert.equal(aksesDiakhiriRefund(o, now), false);
  });

  it('salah untuk akses yang kedaluwarsa biasa tanpa refund', () => {
    assert.equal(aksesDiakhiriRefund(order({ accessExpiresAt: new Date(now - 1000).toISOString() }), now), false);
  });
});
