import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MASA_BERLAKU_MS,
  atribusiDariUrl,
  atribusiMasihBerlaku,
  atribusiUntukSheet,
  bacaCookie,
  bersihkanAtribusi,
  gaClientIdDariCookie,
  nilaiFbc,
} from '../app/lib/atribusi.ts';

const NOW = new Date('2026-09-15T03:00:00Z');

describe('atribusiDariUrl', () => {
  it('menangkap parameter kampanye dan halaman pendaratan tanpa query', () => {
    const hasil = atribusiDariUrl('?utm_source=google&utm_campaign=ecourse&gclid=abc&x=1', '/e-course/seo', NOW);
    assert.deepEqual(hasil, {
      utm_source: 'google',
      utm_campaign: 'ecourse',
      gclid: 'abc',
      landing: '/e-course/seo',
      ditangkap: NOW.toISOString(),
    });
  });

  // Kunjungan tanpa parameter tidak boleh menimpa klik iklan yang sudah tersimpan.
  it('mengembalikan null untuk kunjungan tanpa parameter kampanye', () => {
    assert.equal(atribusiDariUrl('', '/blog', NOW), null);
    assert.equal(atribusiDariUrl('?isi=ulang&status=berhasil', '/e-course/seo', NOW), null);
    assert.equal(atribusiDariUrl('?utm_source=', '/', NOW), null);
  });
});

describe('atribusiMasihBerlaku', () => {
  it('berlaku sampai jendela klik 30 hari', () => {
    const tepat = new Date(NOW.getTime() - MASA_BERLAKU_MS).toISOString();
    const lewat = new Date(NOW.getTime() - MASA_BERLAKU_MS - 1).toISOString();
    assert.equal(atribusiMasihBerlaku({ ditangkap: tepat }, NOW), true);
    assert.equal(atribusiMasihBerlaku({ ditangkap: lewat }, NOW), false);
    assert.equal(atribusiMasihBerlaku({ ditangkap: 'bukan tanggal' }, NOW), false);
    assert.equal(atribusiMasihBerlaku({}, NOW), false);
  });
});

describe('bersihkanAtribusi', () => {
  it('hanya menyimpan kunci yang dikenal dan berupa teks', () => {
    const hasil = bersihkanAtribusi({ utm_source: ' meta ', fbclid: 42, jahat: '<script>', landing: '/' });
    assert.deepEqual(hasil, { utm_source: 'meta', landing: '/' });
  });

  // IP dan user agent dipakai Meta untuk mencocokkan pembeli, jadi klien tidak
  // boleh bisa mengisinya sendiri.
  it('membuang ip dan userAgent dari kiriman klien', () => {
    assert.equal(bersihkanAtribusi({ ip: '1.2.3.4', userAgent: 'palsu' }), null);
    assert.deepEqual(bersihkanAtribusi({ ip: '1.2.3.4', userAgent: 'UA' }, { dariServer: true }), {
      ip: '1.2.3.4',
      userAgent: 'UA',
    });
  });

  it('membatasi panjang nilai', () => {
    const hasil = bersihkanAtribusi({ utm_campaign: 'a'.repeat(5000) });
    assert.equal(hasil?.utm_campaign?.length, 200);
  });

  it('mengembalikan null untuk apa pun yang bukan objek berisi', () => {
    for (const nilai of [null, undefined, 'teks', 42, [], {}]) {
      assert.equal(bersihkanAtribusi(nilai), null);
    }
  });
});

describe('cookie GA4 dan Meta', () => {
  it('membaca satu cookie dari string cookie', () => {
    const cookie = '_ga=GA1.1.1234567890.1700000000; _fbp=fb.1.1700000000000.987; lain=x';
    assert.equal(bacaCookie(cookie, '_fbp'), 'fb.1.1700000000000.987');
    assert.equal(bacaCookie(cookie, '_fbc'), undefined);
  });

  it('mengambil client id GA4 dari cookie _ga', () => {
    assert.equal(gaClientIdDariCookie('GA1.1.1234567890.1700000000'), '1234567890.1700000000');
    assert.equal(gaClientIdDariCookie('GA1.2.1234567890.1700000000'), '1234567890.1700000000');
    assert.equal(gaClientIdDariCookie('rusak'), undefined);
    assert.equal(gaClientIdDariCookie(undefined), undefined);
  });

  it('memakai cookie _fbc kalau ada, atau menyusunnya dari fbclid', () => {
    assert.equal(nilaiFbc({ fbc: 'fb.1.1.x', fbclid: 'y' }), 'fb.1.1.x');
    assert.equal(
      nilaiFbc({ fbclid: 'IwAR123', ditangkap: NOW.toISOString() }),
      `fb.1.${NOW.getTime()}.IwAR123`
    );
    assert.equal(nilaiFbc({ fbclid: 'IwAR123' }), undefined);
    assert.equal(nilaiFbc({}), undefined);
  });
});

describe('atribusiUntukSheet', () => {
  it('menyusun ruas untuk skrip Apps Script, dengan click id berlabel', () => {
    assert.deepEqual(
      atribusiUntukSheet({ utm_source: 'google', gclid: 'abc', landing: '/layanan' }),
      {
        utmSource: 'google',
        utmMedium: '',
        utmCampaign: '',
        utmContent: '',
        utmTerm: '',
        clickId: 'gclid:abc',
        halamanPendaratan: '/layanan',
      }
    );
  });

  it('mengisi string kosong untuk lead tanpa atribusi', () => {
    assert.equal(atribusiUntukSheet(null).clickId, '');
  });
});
