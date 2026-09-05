import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isPublicBase } from '../app/lib/siteUrl.ts';

/**
 * Fonnte mengunduh sendiri URL gambar dari servernya, jadi alamat yang cuma
 * hidup di jaringan kita ditolak, dan penolakan itu membatalkan SELURUH pesan,
 * bukan cuma lampirannya. Salah di sini berarti tiket peserta tidak terkirim
 * sama sekali, dan tidak ada yang tahu sampai ada yang mengeluh.
 */
describe('isPublicBase', () => {
  it('accepts an address Fonnte can actually reach', () => {
    for (const base of [
      'https://sekolahdigitalbisnis.com',
      'https://www.sekolahdigitalbisnis.com',
      'http://203.0.113.10',
      // 172.32 ada DI LUAR blok privat 172.16-172.31, jadi ini alamat publik.
      'https://172.32.0.1',
    ]) {
      assert.equal(isPublicBase(base), true, `seharusnya publik: ${base}`);
    }
  });

  it('refuses every address that only resolves inside our own network', () => {
    for (const base of [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://[::1]:3000',
      'http://macbook.local',
      'http://10.0.0.5',
      'http://192.168.1.20:3000',
      'http://172.16.0.1',
      'http://172.31.255.254',
    ]) {
      assert.equal(isPublicBase(base), false, `seharusnya lokal: ${base}`);
    }
  });

  /** NEXT_PUBLIC_SITE_URL kosong atau salah tulis: jangan sampai lolos jadi "publik". */
  it('refuses anything that is not a URL at all', () => {
    for (const base of ['', 'sekolahdigitalbisnis.com', 'bukan url']) {
      assert.equal(isPublicBase(base), false, `seharusnya ditolak: "${base}"`);
    }
  });
});
