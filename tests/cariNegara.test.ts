import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cariNegara, countries } from '../app/components/countryCodes.ts';

const iso = (query: string) => cariNegara(countries, query).map((c) => c.iso2);

describe('cariNegara', () => {
  it('kueri kosong mengembalikan seluruh daftar', () => {
    assert.equal(cariNegara(countries, '   ').length, countries.length);
  });

  it('mencari nama tanpa peduli huruf besar-kecil, dan bagian tengah nama pun kena', () => {
    assert.ok(iso('MALAY').includes('MY'));
    assert.ok(iso('saudi').includes('SA'));
  });

  it('nama yang diawali kueri tampil lebih dulu', () => {
    const hasil = cariNegara(countries, 'in');
    const pertamaTidakDiawali = hasil.findIndex((c) => !c.name.toLowerCase().startsWith('in'));
    const terakhirDiawali = hasil.findLastIndex((c) => c.name.toLowerCase().startsWith('in'));
    assert.ok(iso('in').includes('ID'));
    assert.ok(terakhirDiawali < pertamaTidakDiawali);
  });

  it('kode telepon cocok dengan atau tanpa tanda plus', () => {
    assert.deepEqual(iso('+62'), iso('62'));
    assert.ok(iso('+62').includes('ID'));
    assert.ok(!iso('62').includes('MY'));
  });

  it('kode telepon yang persis sama didahulukan', () => {
    assert.equal(iso('1')[0], 'US');
    assert.ok(iso('1').includes('BS'));
  });

  it('kode ISO hanya cocok utuh, bukan sebagai awalan', () => {
    // "Amerika Serikat" tidak memuat huruf "u", jadi satu-satunya jalan
    // AS muncul untuk "u" adalah kalau ISO dicocokkan sebagai awalan.
    assert.ok(iso('us').includes('US'));
    assert.ok(!iso('u').includes('US'));
  });

  it('kueri tanpa hasil mengembalikan daftar kosong', () => {
    assert.deepEqual(iso('zzzz'), []);
  });
});
