import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { buatHasilSapuan, sapuPendingKedaluwarsa, type DepsSapuan, type OrderSapuan } from '../app/lib/sapuanPending.ts';

/**
 * Cara sapuan per jam menerapkan keputusan rekonsiliasi. Keputusannya sendiri
 * diuji di midtransWebhook.test.ts; yang diuji di sini adalah hal yang membuat
 * sapuan pemulih diam-diam berhenti memulihkan: satu order yang bermasalah
 * menahan sisa antrean.
 */

const SERVER_KEY = 'Mid-server-TESTKEYTESTKEYTESTKEY';
const NOW = new Date('2026-09-14T10:00:00Z');

function order(orderId: string, overrides: Partial<OrderSapuan> = {}): OrderSapuan {
  return {
    orderId,
    amount: 199000,
    // Jendela bayar lewat satu jam: kandidat, tapi belum melewati batas tunggu.
    paymentExpiresAt: new Date(NOW.getTime() - 60 * 60 * 1000).toISOString(),
    createdAt: new Date(NOW.getTime() - 25 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

function statusMidtrans(orderId: string, transaction_status: string, gross_amount = '199000.00') {
  const status_code = '200';
  const signature_key = crypto
    .createHash('sha512')
    .update(orderId + status_code + gross_amount + SERVER_KEY)
    .digest('hex');
  return {
    httpStatus: 200,
    body: { order_id: orderId, status_code, gross_amount, transaction_status, signature_key },
  };
}

function deps(overrides: Partial<DepsSapuan<OrderSapuan>> = {}) {
  const panggilan: string[] = [];
  const d: DepsSapuan<OrderSapuan> = {
    ambilPendingKedaluwarsa: async () => [],
    tanyaStatus: async (orderId) => statusMidtrans(orderId, 'expire'),
    tandaiGagal: async (orderId) => {
      panggilan.push(`gagal:${orderId}`);
      return true;
    },
    tandaiLunasLaluKirim: async (o) => {
      panggilan.push(`lunas:${o.orderId}`);
    },
    ambilGagalBaru: async () => [],
    ambilLunasTertunda: async () => [],
    susulPengiriman: async (o) => {
      panggilan.push(`susul:${o.orderId}`);
      return { drive: 'terkirim', email: 'sudah' };
    },
    log: () => {},
    ...overrides,
  };
  return { d, panggilan };
}

describe('sapuPendingKedaluwarsa', () => {
  it('melunasi order yang ternyata lunas di Midtrans dan menandai gagal yang expire', async () => {
    const { d, panggilan } = deps({
      ambilPendingKedaluwarsa: async () => [order('A'), order('B')],
      tanyaStatus: async (id) => statusMidtrans(id, id === 'A' ? 'settlement' : 'expire'),
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(panggilan, ['lunas:A', 'gagal:B']);
    assert.deepEqual(hasil.lunas, ['A']);
    assert.deepEqual(hasil.gagal, ['B']);
  });

  it('melanjutkan antrean kalau Midtrans tidak terjangkau untuk satu order', async () => {
    const { d, panggilan } = deps({
      ambilPendingKedaluwarsa: async () => [order('A'), order('B')],
      tanyaStatus: async (id) => {
        if (id === 'A') throw new Error('timeout');
        return statusMidtrans(id, 'expire');
      },
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(hasil.dibiarkan, ['A']);
    assert.deepEqual(panggilan, ['gagal:B']);
  });

  it('melanjutkan antrean kalau satu tulisan gagal', async () => {
    const { d } = deps({
      ambilPendingKedaluwarsa: async () => [order('A'), order('B')],
      tandaiGagal: async (id) => {
        if (id === 'A') throw new Error('db');
        return true;
      },
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(hasil.dibiarkan, ['A']);
    assert.deepEqual(hasil.gagal, ['B']);
  });

  it('tidak menghitung order yang sudah lebih dulu dipindahkan webhook', async () => {
    const { d } = deps({
      ambilPendingKedaluwarsa: async () => [order('A')],
      tandaiGagal: async () => false,
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(hasil.gagal, []);
  });

  it('membiarkan pending yang belum melewati batas tunggu', async () => {
    const { d, panggilan } = deps({
      ambilPendingKedaluwarsa: async () => [order('A')],
      tanyaStatus: async (id) => statusMidtrans(id, 'pending'),
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(panggilan, []);
    assert.deepEqual(hasil.dibiarkan, ['A']);
  });

  it('menyusul pengiriman tertunda dan tidak menghitung yang klaimnya dipegang pemanggil lain', async () => {
    const { d } = deps({
      ambilLunasTertunda: async () => [order('P'), order('Q')],
      susulPengiriman: async (o) => (o.orderId === 'P' ? { drive: 'terkirim', email: 'terkirim' } : null),
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(hasil.dikirimUlang, ['P']);
  });

  it('meninggalkan catatan yang sudah dikerjakan kalau daftar kedua gagal dibaca', async () => {
    const { d } = deps({
      ambilPendingKedaluwarsa: async () => [order('A')],
      ambilLunasTertunda: async () => {
        throw new Error('db');
      },
    });
    const hasil = buatHasilSapuan();
    await assert.rejects(sapuPendingKedaluwarsa(NOW, SERVER_KEY, d, hasil));
    assert.deepEqual(hasil.gagal, ['A']);
  });
  // Kartu pertama ditolak, kartu kedua di halaman Snap yang sama berhasil, dan
  // notifikasi settlement-nya hilang. Dulu order ini tetap failed selamanya.
  it('memulihkan order failed yang ternyata lunas di Midtrans', async () => {
    const { d, panggilan } = deps({
      ambilGagalBaru: async () => [order('F')],
      tanyaStatus: async (orderId) => statusMidtrans(orderId, 'settlement'),
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(hasil.dipulihkan, ['F']);
    assert.deepEqual(panggilan, ['lunas:F']);
  });

  it('tidak menyentuh order failed yang memang gagal atau tidak ditemukan', async () => {
    const { d, panggilan } = deps({
      ambilGagalBaru: async () => [order('F1'), order('F2')],
      tanyaStatus: async (orderId) =>
        orderId === 'F1' ? statusMidtrans(orderId, 'deny') : { httpStatus: 404, body: {} },
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(hasil.dipulihkan, []);
    assert.deepEqual(panggilan, [], 'order yang sudah failed tidak boleh ditandai gagal lagi');
  });

  it('tidak memulihkan order failed yang nominal lunasnya tidak cocok', async () => {
    const { d, panggilan } = deps({
      ambilGagalBaru: async () => [order('F')],
      tanyaStatus: async (orderId) => statusMidtrans(orderId, 'settlement', '1000.00'),
    });
    await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(panggilan, []);
  });

  it('melanjutkan pemulihan kalau Midtrans tidak terjangkau untuk satu order', async () => {
    const { d } = deps({
      ambilGagalBaru: async () => [order('F1'), order('F2')],
      tanyaStatus: async (orderId) => {
        if (orderId === 'F1') throw new Error('ECONNRESET');
        return statusMidtrans(orderId, 'settlement');
      },
    });
    const hasil = await sapuPendingKedaluwarsa(NOW, SERVER_KEY, d);
    assert.deepEqual(hasil.dipulihkan, ['F2']);
  });
});
