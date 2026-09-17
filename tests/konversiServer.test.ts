import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  kirimKonversiPembelian,
  payloadGa4Pembelian,
  payloadMetaPembelian,
  teleponUntukMeta,
  type OrderKonversi,
} from '../app/lib/konversiServer.ts';

const sha = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
const NOW_MS = Date.parse('2026-09-15T03:00:00Z');
const SITUS = 'https://sekolahdigitalbisnis.com';

function order(overrides: Partial<OrderKonversi> = {}): OrderKonversi {
  return {
    orderId: 'ECOURSE-seo-abc123',
    slug: 'seo',
    courseTitle: 'Kelas SEO',
    amount: 449000,
    customerEmail: ' Budi@Contoh.com ',
    customerPhone: '081234567890',
    atribusi: {
      gaClientId: '1234567890.1700000000',
      fbp: 'fb.1.1700000000000.987',
      fbclid: 'IwAR123',
      ditangkap: new Date(NOW_MS - 60_000).toISOString(),
      ip: '203.0.113.9',
      userAgent: 'Mozilla/5.0',
    },
    ...overrides,
  };
}

describe('payloadGa4Pembelian', () => {
  it('mengirim purchase dengan nilai rupiah, order id, dan client id dari cookie', () => {
    const body = payloadGa4Pembelian(order());
    assert.equal(body.client_id, '1234567890.1700000000');
    assert.deepEqual(body.events[0].params, {
      transaction_id: 'ECOURSE-seo-abc123',
      value: 449000,
      currency: 'IDR',
      items: [{ item_id: 'seo', item_name: 'Kelas SEO', price: 449000, quantity: 1 }],
    });
  });

  // GA4 melarang data pribadi di Measurement Protocol.
  it('tidak memuat email atau nomor pembeli', () => {
    const teks = JSON.stringify(payloadGa4Pembelian(order()));
    assert.equal(teks.includes('Contoh.com'), false);
    assert.equal(teks.includes('81234567890'), false);
  });

  it('memakai client id cadangan yang tetap untuk order tanpa cookie _ga', () => {
    const tanpa = order({ atribusi: null });
    const a = payloadGa4Pembelian(tanpa).client_id;
    assert.match(a, /^\d+\.\d+$/);
    assert.equal(payloadGa4Pembelian(tanpa).client_id, a);
  });
});

describe('payloadMetaPembelian', () => {
  it('meng-hash email dan nomor setelah dinormalkan', () => {
    const { data } = payloadMetaPembelian(order(), { sekarangMs: NOW_MS, urlSitus: SITUS });
    assert.deepEqual(data[0].user_data.em, [sha('budi@contoh.com')]);
    assert.deepEqual(data[0].user_data.ph, [sha('6281234567890')]);
  });

  it('memakai order id sebagai event_id untuk deduplikasi dengan Pixel', () => {
    const { data } = payloadMetaPembelian(order(), { sekarangMs: NOW_MS, urlSitus: SITUS });
    assert.equal(data[0].event_id, 'ECOURSE-seo-abc123');
    assert.equal(data[0].event_time, Math.floor(NOW_MS / 1000));
    assert.deepEqual(data[0].custom_data.value, 449000);
    assert.equal(data[0].custom_data.currency, 'IDR');
    assert.equal(data[0].event_source_url, `${SITUS}/e-course/seo`);
  });

  it('meneruskan data pencocokan dan menyusun fbc dari fbclid', () => {
    const { data } = payloadMetaPembelian(order(), { sekarangMs: NOW_MS, urlSitus: SITUS });
    const u = data[0].user_data;
    assert.equal(u.fbp, 'fb.1.1700000000000.987');
    assert.equal(u.fbc, `fb.1.${NOW_MS - 60_000}.IwAR123`);
    assert.equal(u.client_ip_address, '203.0.113.9');
    assert.equal(u.client_user_agent, 'Mozilla/5.0');
    assert.equal(data[0].action_source, 'website');
  });

  // Meta menolak event website tanpa user agent.
  it('tidak mengaku event website kalau user agent tidak ada', () => {
    const { data } = payloadMetaPembelian(order({ atribusi: null }), { sekarangMs: NOW_MS, urlSitus: SITUS });
    assert.equal(data[0].action_source, 'other');
    assert.equal('client_user_agent' in data[0].user_data, false);
  });

  it('menyertakan kode tes hanya kalau diisi', () => {
    assert.equal(
      'test_event_code' in payloadMetaPembelian(order(), { sekarangMs: NOW_MS, urlSitus: SITUS }),
      false
    );
    assert.equal(
      payloadMetaPembelian(order(), { sekarangMs: NOW_MS, urlSitus: SITUS, kodeTes: 'TEST123' }).test_event_code,
      'TEST123'
    );
  });
});

describe('teleponUntukMeta', () => {
  it('mengubah awalan 0 menjadi kode negara Indonesia', () => {
    assert.equal(teleponUntukMeta('0812-3456-7890'), '6281234567890');
    assert.equal(teleponUntukMeta('+6281234567890'), '6281234567890');
    assert.equal(teleponUntukMeta(''), null);
  });
});

describe('kirimKonversiPembelian', () => {
  function fetchTiruan(status = 200) {
    const url: string[] = [];
    const fn = (async (input: string | URL | Request) => {
      url.push(String(input));
      return new Response('{}', { status });
    }) as typeof fetch;
    return { fn, url };
  }

  it('melewati tujuan yang env-nya kosong tanpa memanggil apa pun', async () => {
    const { fn, url } = fetchTiruan();
    const hasil = await kirimKonversiPembelian(order(), { env: {}, urlSitus: SITUS, fetchFn: fn });
    assert.deepEqual(hasil, { ga4: 'tidak-dikonfigurasi', meta: 'tidak-dikonfigurasi' });
    assert.equal(url.length, 0);
  });

  it('mengirim ke GA4 dan Meta kalau keduanya dikonfigurasi', async () => {
    const { fn, url } = fetchTiruan();
    const hasil = await kirimKonversiPembelian(order(), {
      env: { GA4_MEASUREMENT_ID: 'G-ABC', GA4_API_SECRET: 's', META_PIXEL_ID: '123', META_CAPI_TOKEN: 't' },
      urlSitus: SITUS,
      fetchFn: fn,
    });
    assert.deepEqual(hasil, { ga4: 'terkirim', meta: 'terkirim' });
    assert.ok(url.some((u) => u.startsWith('https://www.google-analytics.com/mp/collect?measurement_id=G-ABC')));
    assert.ok(url.some((u) => u.startsWith('https://graph.facebook.com/') && u.includes('/123/events')));
  });

  // Konversi yang gagal adalah angka iklan yang hilang, bukan pembeli yang
  // tidak menerima kelasnya: jalur lunas tidak boleh ikut gagal.
  it('tidak melempar saat ditolak atau jaringan putus', async () => {
    const log: string[] = [];
    const ditolak = fetchTiruan(400);
    const hasil = await kirimKonversiPembelian(order(), {
      env: { META_PIXEL_ID: '123', META_CAPI_TOKEN: 't' },
      urlSitus: SITUS,
      fetchFn: ditolak.fn,
      log: (p) => log.push(p),
    });
    assert.equal(hasil.meta, 'gagal');
    assert.equal(log.length, 1);

    const putus = (async () => {
      throw new Error('ECONNRESET');
    }) as typeof fetch;
    const hasil2 = await kirimKonversiPembelian(order(), {
      env: { GA4_MEASUREMENT_ID: 'G-ABC', GA4_API_SECRET: 's' },
      urlSitus: SITUS,
      fetchFn: putus,
      log: () => {},
    });
    assert.equal(hasil2.ga4, 'gagal');
  });

  it('tidak menulis token akses Meta ke log', async () => {
    const log: string[] = [];
    await kirimKonversiPembelian(order(), {
      env: { META_PIXEL_ID: '123', META_CAPI_TOKEN: 'RAHASIA-TOKEN' },
      urlSitus: SITUS,
      fetchFn: fetchTiruan(500).fn,
      log: (p, err) => log.push(`${p} ${String(err ?? '')}`),
    });
    assert.equal(log.join('\n').includes('RAHASIA-TOKEN'), false);
  });
});
