import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bukaGerbangKunci } from '../app/lib/gerbangKunci.ts';

/**
 * Urutan gerbang yang dibagi layar check-in dan panel blast. Satu urutan yang
 * tertukar (misalnya `periksaKunci` dijawab sebelum kunci dibandingkan) membuat
 * setiap tebakan dibalas "kunci-ok".
 */

const KUNCI = 'kunci-panitia-rahasia-2026';
const permintaan = (body: unknown) => ({ json: async () => body });
const rusak = { json: async () => Promise.reject(new SyntaxError('Unexpected token')) };

describe('bukaGerbangKunci', () => {
  it('menolak semua orang kalau kuncinya belum di-set di server', async () => {
    assert.deepEqual(await bukaGerbangKunci(permintaan({ kunci: '' }), undefined), { jenis: 'env-kosong' });
    assert.deepEqual(await bukaGerbangKunci(permintaan({ kunci: '' }), ''), { jenis: 'env-kosong' });
  });

  it('menjawab payload tidak valid, bukan 500, untuk body yang bukan objek', async () => {
    for (const body of [null, 'teks', 42, ['kunci']]) {
      assert.deepEqual(await bukaGerbangKunci(permintaan(body), KUNCI), { jenis: 'payload-tidak-valid' });
    }
    assert.deepEqual(await bukaGerbangKunci(rusak, KUNCI), { jenis: 'payload-tidak-valid' });
  });

  it('memeriksa kunci sebelum menjawab periksaKunci', async () => {
    const hasil = await bukaGerbangKunci(permintaan({ kunci: 'tebakan', periksaKunci: true }), KUNCI);
    assert.deepEqual(hasil, { jenis: 'kunci-salah' });
  });

  it('menolak kunci yang bukan teks', async () => {
    assert.deepEqual(await bukaGerbangKunci(permintaan({ kunci: 12345 }), KUNCI), { jenis: 'kunci-salah' });
  });

  it('menjawab kunci-ok tanpa melanjutkan kalau yang ditanyakan cuma kunci', async () => {
    const hasil = await bukaGerbangKunci(permintaan({ kunci: KUNCI, periksaKunci: true }), KUNCI);
    assert.deepEqual(hasil, { jenis: 'kunci-ok' });
  });

  it('meneruskan body utuh kalau kuncinya benar', async () => {
    const hasil = await bukaGerbangKunci(permintaan({ kunci: KUNCI, kode: 'SDBI-ABCDEFGH' }), KUNCI);
    assert.equal(hasil.jenis, 'lanjut');
    assert.equal(hasil.jenis === 'lanjut' && hasil.body.kode, 'SDBI-ABCDEFGH');
  });
});
