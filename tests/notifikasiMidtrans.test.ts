import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  JEDA_SUSULAN_MS,
  tanganiNotifikasi,
  type DepsNotifikasi,
  type OrderNotifikasi,
} from '../app/lib/notifikasiMidtrans.ts';

/**
 * Urutan penanganan notifikasi Midtrans. Yang dijaga di sini bukan keputusan
 * kecilnya (itu midtransWebhook.test.ts), melainkan hal yang dulu cuma hidup di
 * route: kapan dibalas 503 supaya Midtrans mengulang, apa yang tidak boleh
 * terjadi pada order yang sudah lunas, dan kapan admin dikabari.
 */

const SERVER_KEY = 'Mid-server-TESTKEYTESTKEYTESTKEY';
const SEKARANG = Date.parse('2026-09-14T10:00:00Z');
const ORDER_ID = 'ECOURSE-kelas-a-abc123';

function tandaTangan(overrides: Record<string, unknown> = {}) {
  const base = {
    order_id: ORDER_ID,
    status_code: '200',
    gross_amount: '199000.00',
    transaction_status: 'settlement',
    ...overrides,
  };
  const signature_key = crypto
    .createHash('sha512')
    .update(String(base.order_id) + String(base.status_code) + String(base.gross_amount) + SERVER_KEY)
    .digest('hex');
  return { ...base, signature_key };
}

function order(overrides: Partial<OrderNotifikasi> = {}): OrderNotifikasi {
  return {
    orderId: ORDER_ID,
    status: 'pending',
    amount: 199000,
    paidAt: null,
    accessExpiresAt: null,
    ...overrides,
  };
}

function deps(awal: OrderNotifikasi | null, overrides: Partial<DepsNotifikasi<OrderNotifikasi>> = {}) {
  const panggilan: string[] = [];
  const pesanAdmin: string[] = [];
  const d: DepsNotifikasi<OrderNotifikasi> = {
    ambilOrder: async () => awal,
    tandaiLunasLaluKirim: async () => {
      panggilan.push('lunas');
    },
    tandaiGagal: async () => {
      panggilan.push('gagal');
    },
    klaimNotifikasiPending: async () => {
      panggilan.push('klaim-pending');
      return true;
    },
    kirimEmailPending: async () => {
      panggilan.push('email-pending');
    },
    susulPengiriman: async () => {
      panggilan.push('susul');
    },
    akhiriAksesKarenaRefund: async () => {
      panggilan.push('akhiri-akses');
      return true;
    },
    catatRefundSebagian: async () => {
      panggilan.push('refund-sebagian');
      return true;
    },
    kabariAdmin: async (pesan) => {
      pesanAdmin.push(pesan);
    },
    log: () => {},
    sekarang: () => SEKARANG,
    ...overrides,
  };
  return { d, panggilan, pesanAdmin };
}

const iso = (ms: number) => new Date(ms).toISOString();

describe('tanganiNotifikasi: gerbang', () => {
  it('membalas 503 tanpa menyentuh apa pun kalau server key kosong', async () => {
    const { d, panggilan } = deps(order());
    const hasil = await tanganiNotifikasi(tandaTangan(), undefined, d);
    assert.equal(hasil.status, 503);
    assert.deepEqual(panggilan, []);
  });

  it('menolak tanda tangan yang salah dengan 401, sebelum membaca order', async () => {
    let dibaca = false;
    const { d } = deps(order(), {
      ambilOrder: async () => {
        dibaca = true;
        return order();
      },
    });
    const palsu = { ...tandaTangan(), gross_amount: '1.00' };
    assert.equal((await tanganiNotifikasi(palsu, SERVER_KEY, d)).status, 401);
    assert.equal(dibaca, false);
  });

  it('membalas 503 kalau order tidak terbaca, supaya notifikasi lunas tidak hilang', async () => {
    const { d } = deps(null, {
      ambilOrder: async () => {
        throw new Error('Supabase tertidur');
      },
    });
    assert.equal((await tanganiNotifikasi(tandaTangan(), SERVER_KEY, d)).status, 503);
  });

  it('membalas 200 untuk order yang memang tidak ada: mengulang tidak akan memunculkannya', async () => {
    const { d } = deps(null);
    assert.equal((await tanganiNotifikasi(tandaTangan(), SERVER_KEY, d)).status, 200);
  });
});

describe('tanganiNotifikasi: pelunasan', () => {
  it('melunasi settlement dengan nominal yang cocok', async () => {
    const { d, panggilan } = deps(order());
    assert.equal((await tanganiNotifikasi(tandaTangan(), SERVER_KEY, d)).status, 200);
    assert.deepEqual(panggilan, ['lunas']);
  });

  it('tidak melunasi kalau nominalnya bukan milik order ini, dan tidak menandainya gagal', async () => {
    const { d, panggilan } = deps(order());
    const hasil = await tanganiNotifikasi(tandaTangan({ gross_amount: '1000.00' }), SERVER_KEY, d);
    assert.equal(hasil.status, 200);
    assert.deepEqual(panggilan, []);
  });

  it('mengabari admin kalau nominalnya tidak cocok, supaya ada yang memeriksa', async () => {
    const { d, pesanAdmin } = deps(order());
    const hasil = await tanganiNotifikasi(tandaTangan({ gross_amount: '1000.00' }), SERVER_KEY, d);
    assert.equal(hasil.alasan, 'nominal tidak cocok');
    assert.equal(pesanAdmin.length, 1);
    assert.match(pesanAdmin[0], /Tidak Cocok/);
    assert.match(pesanAdmin[0], /1000\.00/);
  });

  it('tetap 200 walau kabar nominal tidak cocok ke admin gagal', async () => {
    const { d } = deps(order(), {
      kabariAdmin: async () => {
        throw new Error('Fonnte mati');
      },
    });
    const hasil = await tanganiNotifikasi(tandaTangan({ gross_amount: '1000.00' }), SERVER_KEY, d);
    assert.equal(hasil.status, 200);
  });

  it('membalas 503 kalau penandaan lunas gagal, supaya Midtrans mengulang', async () => {
    const { d } = deps(order(), {
      tandaiLunasLaluKirim: async () => {
        throw new Error('update gagal');
      },
    });
    assert.equal((await tanganiNotifikasi(tandaTangan(), SERVER_KEY, d)).status, 503);
  });

  it('melunasi order yang sempat ditandai gagal kalau settlement-nya datang belakangan', async () => {
    const { d, panggilan } = deps(order({ status: 'failed' }));
    await tanganiNotifikasi(tandaTangan(), SERVER_KEY, d);
    assert.deepEqual(panggilan, ['lunas']);
  });

  it('tidak melunasi capture yang masih challenge', async () => {
    const { d, panggilan } = deps(order());
    await tanganiNotifikasi(
      tandaTangan({ transaction_status: 'capture', fraud_status: 'challenge' }),
      SERVER_KEY,
      d
    );
    assert.equal(panggilan.includes('lunas'), false);
  });
});

describe('tanganiNotifikasi: order yang sudah lunas', () => {
  it('menyusul pengiriman pada notifikasi ulang yang datang setelah jeda', async () => {
    const { d, panggilan } = deps(
      order({ status: 'paid', paidAt: iso(SEKARANG - JEDA_SUSULAN_MS - 1000), accessExpiresAt: iso(SEKARANG + 1e10) })
    );
    await tanganiNotifikasi(tandaTangan(), SERVER_KEY, d);
    assert.deepEqual(panggilan, ['susul']);
  });

  it('tidak menyusul yang baru saja lunas: handler pertama kemungkinan masih mengirim', async () => {
    const { d, panggilan } = deps(
      order({ status: 'paid', paidAt: iso(SEKARANG - 1000), accessExpiresAt: iso(SEKARANG + 1e10) })
    );
    await tanganiNotifikasi(tandaTangan(), SERVER_KEY, d);
    assert.deepEqual(panggilan, []);
  });

  it('tidak mengirim ulang untuk akses yang sudah berakhir', async () => {
    const { d, panggilan } = deps(
      order({ status: 'paid', paidAt: iso(SEKARANG - 1e9), accessExpiresAt: iso(SEKARANG - 1000) })
    );
    await tanganiNotifikasi(tandaTangan(), SERVER_KEY, d);
    assert.deepEqual(panggilan, []);
  });

  it('tidak pernah menandai gagal order yang sudah lunas', async () => {
    const { d, panggilan } = deps(order({ status: 'paid', paidAt: iso(SEKARANG - 1000) }));
    await tanganiNotifikasi(tandaTangan({ transaction_status: 'expire' }), SERVER_KEY, d);
    assert.equal(panggilan.includes('gagal'), false);
  });
});

describe('tanganiNotifikasi: refund dan chargeback', () => {
  const lunas = () =>
    order({ status: 'paid', paidAt: iso(SEKARANG - 1e9), accessExpiresAt: iso(SEKARANG + 1e10) });

  for (const status of ['refund', 'chargeback']) {
    it(`mengakhiri akses dan mengabari admin pada ${status} penuh`, async () => {
      const { d, panggilan, pesanAdmin } = deps(lunas());
      const hasil = await tanganiNotifikasi(tandaTangan({ transaction_status: status }), SERVER_KEY, d);
      assert.equal(hasil.status, 200);
      assert.deepEqual(panggilan, ['akhiri-akses']);
      assert.equal(pesanAdmin.length, 1);
      assert.match(pesanAdmin[0], new RegExp(ORDER_ID));
    });
  }

  for (const status of ['partial_refund', 'partial_chargeback']) {
    it(`hanya mencatat dan mengabari admin pada ${status}, tanpa memutus akses`, async () => {
      const { d, panggilan, pesanAdmin } = deps(lunas());
      await tanganiNotifikasi(tandaTangan({ transaction_status: status }), SERVER_KEY, d);
      assert.deepEqual(panggilan, ['refund-sebagian']);
      assert.equal(pesanAdmin.length, 1);
      assert.match(pesanAdmin[0], /TIDAK dicabut/);
    });
  }

  it('tidak menyusul pengiriman untuk notifikasi refund, walau order-nya lunas', async () => {
    // Cabang refund harus didahulukan daripada cabang "sudah lunas", yang
    // berhenti tanpa pernah melihat status transaksinya.
    const { d, panggilan } = deps(lunas());
    await tanganiNotifikasi(tandaTangan({ transaction_status: 'refund' }), SERVER_KEY, d);
    assert.equal(panggilan.includes('susul'), false);
  });

  it('tidak mengabari admin lagi pada notifikasi refund yang diulang Midtrans', async () => {
    const { d, pesanAdmin } = deps(lunas(), { akhiriAksesKarenaRefund: async () => false });
    await tanganiNotifikasi(tandaTangan({ transaction_status: 'refund' }), SERVER_KEY, d);
    assert.equal(pesanAdmin.length, 0);
  });

  it('membalas 503 kalau pencatatan refund gagal, supaya aksesnya tidak lolos', async () => {
    const { d } = deps(lunas(), {
      akhiriAksesKarenaRefund: async () => {
        throw new Error('update gagal');
      },
    });
    const hasil = await tanganiNotifikasi(tandaTangan({ transaction_status: 'refund' }), SERVER_KEY, d);
    assert.equal(hasil.status, 503);
  });

  it('tetap 200 walau kabar ke admin gagal: akses sudah diakhiri', async () => {
    const { d } = deps(lunas(), {
      kabariAdmin: async () => {
        throw new Error('Fonnte mati');
      },
    });
    const hasil = await tanganiNotifikasi(tandaTangan({ transaction_status: 'refund' }), SERVER_KEY, d);
    assert.equal(hasil.status, 200);
  });

  it('tidak mengirim email "selesaikan pembayaran" untuk refund atas order yang tidak lunas', async () => {
    const { d, panggilan } = deps(order());
    await tanganiNotifikasi(tandaTangan({ transaction_status: 'refund' }), SERVER_KEY, d);
    assert.deepEqual(panggilan, []);
  });
});

describe('tanganiNotifikasi: pending dan gagal', () => {
  it('mengirim pengingat pembayaran tepat sekali', async () => {
    const { d, panggilan } = deps(order());
    await tanganiNotifikasi(tandaTangan({ transaction_status: 'pending' }), SERVER_KEY, d);
    assert.deepEqual(panggilan, ['klaim-pending', 'email-pending']);
  });

  it('tidak mengirim pengingat kalau klaimnya sudah diambil', async () => {
    const { d, panggilan } = deps(order(), {
      klaimNotifikasiPending: async () => false,
    });
    await tanganiNotifikasi(tandaTangan({ transaction_status: 'pending' }), SERVER_KEY, d);
    assert.equal(panggilan.includes('email-pending'), false);
  });

  it('tetap 200 walau pengingat gagal: yang hilang cuma pengingat, bukan uang', async () => {
    const { d } = deps(order(), {
      klaimNotifikasiPending: async () => {
        throw new Error('db');
      },
    });
    const hasil = await tanganiNotifikasi(tandaTangan({ transaction_status: 'pending' }), SERVER_KEY, d);
    assert.equal(hasil.status, 200);
  });

  it('menandai gagal pada expire, dan membalas 503 kalau penandaannya gagal', async () => {
    const berhasil = deps(order());
    await tanganiNotifikasi(tandaTangan({ transaction_status: 'expire' }), SERVER_KEY, berhasil.d);
    assert.deepEqual(berhasil.panggilan, ['gagal']);

    const rusak = deps(order(), {
      tandaiGagal: async () => {
        throw new Error('db');
      },
    });
    const hasil = await tanganiNotifikasi(tandaTangan({ transaction_status: 'expire' }), SERVER_KEY, rusak.d);
    assert.equal(hasil.status, 503);
  });
});
