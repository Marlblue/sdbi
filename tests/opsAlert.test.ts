import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  ALERT_INTERVAL_MS,
  alertOps,
  kabarLeadBaru,
  kabarOps,
  LEAD_NOTIFY_CAP,
  resetOpsAlertsForTest,
} from '../app/lib/opsAlert.ts';

const WEBHOOK = 'https://api.telegram.org/botTOKEN/sendMessage?chat_id=-100';

describe('opsAlert', () => {
  const realFetch = globalThis.fetch;
  const env = process.env as Record<string, string | undefined>;
  const nodeEnvAwal = env.NODE_ENV;
  let terkirim: { url: string; body: Record<string, unknown> }[] = [];

  beforeEach(() => {
    terkirim = [];
    resetOpsAlertsForTest();
    env.OPS_ALERT_WEBHOOK_URL = WEBHOOK;
    env.NODE_ENV = 'production';
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      terkirim.push({ url, body: JSON.parse(String(init.body)) as Record<string, unknown> });
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    delete env.OPS_ALERT_WEBHOOK_URL;
    env.NODE_ENV = nodeEnvAwal;
  });

  it('mengirim text dan content, supaya Telegram, Slack, dan Discord sama-sama membacanya', () => {
    assert.equal(kabarOps('Order e-course lunas'), true);
    assert.equal(terkirim.length, 1);
    assert.equal(terkirim[0].url, WEBHOOK);
    assert.match(String(terkirim[0].body.text), /^\[sekolahdigitalbisnis\.com\] Order e-course lunas$/);
    assert.equal(terkirim[0].body.content, terkirim[0].body.text);
  });

  it('tidak melakukan apa pun kalau webhook-nya belum diisi', () => {
    delete env.OPS_ALERT_WEBHOOK_URL;
    assert.equal(alertOps('midtrans-503', 'a'), false);
    assert.equal(kabarOps('b'), false);
    assert.equal(terkirim.length, 0);
  });

  it('tidak mengirim apa pun dari next dev, karena .env.local di laptop bisa memakai webhook produksi', () => {
    env.NODE_ENV = 'development';
    assert.equal(alertOps('midtrans-503', 'a'), false);
    assert.equal(kabarOps('b'), false);
    assert.equal(terkirim.length, 0);
  });

  it('menahan peringatan dengan kunci yang sama sampai jedanya lewat', () => {
    const mulai = 1_000_000;
    assert.equal(alertOps('pengiriman-gagal:grant', 'a', mulai), true);
    assert.equal(alertOps('pengiriman-gagal:grant', 'a', mulai + ALERT_INTERVAL_MS - 1), false);
    assert.equal(alertOps('pengiriman-gagal:grant', 'a', mulai + ALERT_INTERVAL_MS), true);
    assert.equal(terkirim.length, 2);
  });

  it('tidak menahan kunci lain, karena masalah yang berbeda harus tetap terlihat', () => {
    const mulai = 1_000_000;
    alertOps('pengiriman-gagal:grant', 'a', mulai);
    assert.equal(alertOps('pengiriman-gagal:email', 'b', mulai), true);
    assert.equal(terkirim.length, 2);
  });

  it('kabarOps tidak dijeda, karena tiap order lunas adalah kejadian sendiri', () => {
    assert.equal(kabarOps('lunas 1'), true);
    assert.equal(kabarOps('lunas 2'), true);
    assert.equal(terkirim.length, 2);
  });

  it('menyamarkan alamat email yang terbawa pesan galat SDK', () => {
    kabarOps('Drive menolak: Invalid sharing request for budi.santoso+kelas@gmail.com (403)');
    const teks = String(terkirim[0].body.text);
    assert.doesNotMatch(teks, /budi|gmail/);
    assert.match(teks, /\[email\] \(403\)/);
  });

  it('memotong pesan panjang supaya tidak ditolak batas 4096 karakter Telegram', () => {
    kabarOps('x'.repeat(10_000));
    assert.ok(String(terkirim[0].body.text).length <= 4096);
  });

  it('tidak melempar walau webhook-nya gagal dihubungi', async () => {
    globalThis.fetch = (async () => {
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch;
    const errorAwal = console.error;
    const log: string[] = [];
    console.error = (pesan: string) => log.push(pesan);
    try {
      assert.equal(alertOps('cron-revoke', 'a'), true);
      await new Promise((selesai) => setTimeout(selesai, 0));
      assert.match(log.join('\n'), /ECONNREFUSED/);
    } finally {
      console.error = errorAwal;
    }
  });

  it('kabar lead baru hanya menyebut jenis formulir dan tempat datanya', () => {
    assert.equal(kabarLeadBaru('Pendaftar Bootcamp'), true);
    assert.equal(kabarLeadBaru('Konsultasi', 'Apps Script menolak (unauthorized)'), true);
    assert.equal(
      terkirim[0].body.text,
      '[sekolahdigitalbisnis.com] Lead baru: Pendaftar Bootcamp. Detailnya di spreadsheet.'
    );
    assert.match(String(terkirim[1].body.text), /Konsultasi\. BELUM masuk spreadsheet/);
  });

  it('kabar lead dijeda setelah pagu per jam, dan jedanya dikabarkan sekali', () => {
    const awal = 1_000_000;
    for (let i = 0; i < LEAD_NOTIFY_CAP.max; i++) {
      assert.equal(kabarLeadBaru('Lead chat & CTA', null, awal + i), true);
    }
    assert.equal(kabarLeadBaru('Lead chat & CTA', null, awal + 100), false);
    assert.equal(kabarLeadBaru('Lead chat & CTA', null, awal + 200), false);
    assert.equal(terkirim.length, LEAD_NOTIFY_CAP.max + 1, 'satu pesan jeda, bukan satu per lead');
    assert.match(String(terkirim.at(-1)?.body.text), /dijeda sementara/);

    // Lewat satu jam, kabar jalan lagi.
    assert.equal(kabarLeadBaru('Lead chat & CTA', null, awal + LEAD_NOTIFY_CAP.windowMs + 1), true);
  });
});
