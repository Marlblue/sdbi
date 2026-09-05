import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CERTIFICATE_CODE_PATTERN,
  formatCertificateNumber,
  generateCertificateCode,
  normalizeCertificateCode,
  parseCertificateSequence,
} from '../app/lib/bootcampCertificate.ts';

describe('generateCertificateCode', () => {
  it('always produces a code of the documented shape', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateCertificateCode();
      assert.match(code, CERTIFICATE_CODE_PATTERN, `bentuk kode tidak sah: ${code}`);
      // Huruf yang mudah tertukar saat dibacakan lewat telepon tidak boleh
      // pernah muncul, walau sekali dalam ratusan penerbitan.
      assert.doesNotMatch(code.slice(5), /[01OIL]/, `kode mengandung huruf rancu: ${code}`);
    }
  });
});

describe('normalizeCertificateCode', () => {
  const CODE = 'SERT-A2B3C4D5';

  it('accepts every shape the same code arrives in', () => {
    for (const input of [
      CODE,
      ' sert-a2b3c4d5 ',
      'SERTA2B3C4D5',
      'sert a2b3 c4d5',
      'https://sekolahdigitalbisnis.com/sertifikat/SERT-A2B3C4D5',
      'https://sekolahdigitalbisnis.com/sertifikat/sert-a2b3c4d5/',
    ]) {
      assert.equal(normalizeCertificateCode(input), CODE, `gagal menormalkan: "${input}"`);
    }
  });

  /**
   * Kode tiket dan kode sertifikat sama panjang dan sama alfabetnya. Yang
   * memisahkan keduanya cuma awalannya, jadi kalau pemisah itu bocor, tautan tiket
   * seseorang berubah jadi pintu masuk ke halaman sertifikat, dan sebaliknya.
   */
  it('refuses anything that is not a certificate code', () => {
    for (const input of [
      '',
      'SERT-',
      'SERT-A2B3C4D',
      'SERT-A2B3C4D55',
      'SERT-A0B1C0D1',
      'SDBI-A2B3C4D5',
      'https://sekolahdigitalbisnis.com/tiket/SDBI-A2B3C4D5',
      'bukan tautan sama sekali',
    ]) {
      assert.equal(normalizeCertificateCode(input), null, `seharusnya ditolak: "${input}"`);
    }
  });

  /**
   * Alasan sama seperti kembarannya di bootcampTicket.test.ts, dengan jalur
   * masuk yang lebih tajam: kode sertifikat dibaca dari body /api/bootcamp-klaim,
   * endpoint publik tanpa autentikasi sama sekali.
   */
  it('rejects a malformed percent-escape instead of throwing', () => {
    for (const input of ['%', 'abc%', 'SERT-2345678%', '%E0%A4%A', 'SERT-%%%%%%%%']) {
      assert.equal(normalizeCertificateCode(input), null, `seharusnya ditolak: "${input}"`);
    }
  });
});

describe('nomor sertifikat', () => {
  it('pads the sequence so the numbers sort and read alike', () => {
    assert.equal(formatCertificateNumber(1), '001/CERT-AISEO/SDBI/VIII/2026');
    assert.equal(formatCertificateNumber(42), '042/CERT-AISEO/SDBI/VIII/2026');
    assert.equal(formatCertificateNumber(137), '137/CERT-AISEO/SDBI/VIII/2026');
  });

  /**
   * Penerbitan berikutnya melanjutkan dari nomor tertinggi yang terbaca di
   * sheet. Kalau pembacaan ini meleset, penerbitan kedua mengulang dari 001 dan
   * dua orang memegang sertifikat bernomor sama.
   */
  it('reads back every sequence it wrote', () => {
    for (const sequence of [1, 9, 10, 99, 100, 1000]) {
      assert.equal(parseCertificateSequence(formatCertificateNumber(sequence)), sequence);
    }
  });

  it('ignores cells that are not certificate numbers', () => {
    for (const value of ['', '   ', 'SERT-A2B3C4D5', 'belum bayar', '/SDBI-BC/VIII/2026', '0/X']) {
      assert.equal(parseCertificateSequence(value), null, `seharusnya diabaikan: "${value}"`);
    }
  });

  it('still reads a number written by hand in a different series', () => {
    assert.equal(parseCertificateSequence('012 / SDBI-BC/VII/2025'), 12);
  });
});
