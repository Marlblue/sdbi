import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BATAS_DIAM_MS, periksaDetak } from '../app/lib/detakCron.ts';

const SEKARANG = new Date('2026-09-18T08:00:00Z');
const lalu = (ms: number) => new Date(SEKARANG.getTime() - ms).toISOString();

describe('periksaDetak', () => {
  it('sehat kalau kedua cron tercatat masih dalam batasnya', () => {
    assert.deepEqual(
      periksaDetak({ 'expire-pending': lalu(60 * 60 * 1000), 'revoke-expired': lalu(20 * 60 * 60 * 1000) }, SEKARANG),
      []
    );
  });

  it('tepat di batas masih dianggap sehat, lewat satu milidetik tidak', () => {
    const batas = BATAS_DIAM_MS['expire-pending'];
    const revokeSehat = lalu(60 * 1000);
    assert.equal(periksaDetak({ 'expire-pending': lalu(batas), 'revoke-expired': revokeSehat }, SEKARANG).length, 0);
    const masalah = periksaDetak({ 'expire-pending': lalu(batas + 1), 'revoke-expired': revokeSehat }, SEKARANG);
    assert.equal(masalah.length, 1);
    assert.match(masalah[0], /expire-pending tidak jalan selama 3 jam/);
  });

  it('melaporkan cron yang belum pernah tercatat, karena cron yang tidak pernah berhasil paling perlu ketahuan', () => {
    const masalah = periksaDetak({ 'expire-pending': lalu(0) }, SEKARANG);
    assert.equal(masalah.length, 1);
    assert.match(masalah[0], /revoke-expired belum pernah tercatat/);
  });

  it('batas revoke longgar untuk jadwal harian, jadi 25 jam belum dianggap diam', () => {
    assert.equal(
      periksaDetak({ 'expire-pending': lalu(0), 'revoke-expired': lalu(25 * 60 * 60 * 1000) }, SEKARANG).length,
      0
    );
  });

  it('menganggap tanggal yang tidak terbaca sebagai cron yang diam, bukan sehat', () => {
    const masalah = periksaDetak({ 'expire-pending': 'bukan tanggal', 'revoke-expired': lalu(0) }, SEKARANG);
    assert.equal(masalah.length, 1);
    assert.match(masalah[0], /expire-pending tidak jalan/);
  });
});
