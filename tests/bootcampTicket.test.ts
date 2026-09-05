import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TICKET_CODE_PATTERN,
  generateTicketCode,
  normalizeTicketCode,
} from '../app/lib/bootcampTicket.ts';
import { normalizeWhatsappNumber } from '../app/lib/fonnte.ts';

describe('generateTicketCode', () => {
  it('produces codes in the shape the ticket page and scanner both expect', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateTicketCode();
      assert.match(code, TICKET_CODE_PATTERN, `bentuk kode tidak valid: ${code}`);
    }
  });

  // Kode ini dibacakan lewat telepon dan diketik ulang panitia di meja
  // registrasi, jadi pasangan karakter yang paling sering tertukar dibuang.
  it('never emits characters a human would misread', () => {
    const codes = Array.from({ length: 500 }, () => generateTicketCode());
    for (const code of codes) {
      const body = code.slice('SDBI-'.length);
      assert.ok(!/[01OIL]/.test(body), `kode mengandung karakter ambigu: ${code}`);
    }
  });

  it('does not repeat itself over a run far larger than the 50-seat quota', () => {
    const codes = new Set(Array.from({ length: 5000 }, () => generateTicketCode()));
    assert.equal(codes.size, 5000);
  });
});

describe('normalizeTicketCode', () => {
  const code = 'SDBI-A2B3C4D5';

  // Ketiga bentuk ini datang dari tiga jalur berbeda: hasil scan QR, tautan
  // yang disalin peserta, dan ketikan panitia, dan harus mendarat di satu kode
  // yang sama, bukan tiga hasil "tidak ditemukan".
  it('accepts a scanned URL, a bare code, and a hand-typed one alike', () => {
    const inputs = [
      'https://sekolahdigitalbisnis.com/tiket/SDBI-A2B3C4D5',
      'https://sekolahdigitalbisnis.com/tiket/SDBI-A2B3C4D5?utm_source=wa',
      'SDBI-A2B3C4D5',
      'sdbi-a2b3c4d5',
      'a2b3c4d5',
      '  SDBI A2B3 C4D5  ',
    ];
    for (const input of inputs) {
      assert.equal(normalizeTicketCode(input), code, `gagal menormalkan: ${input}`);
    }
  });

  it('rejects anything that is not one of our tickets', () => {
    const inputs = [
      '',
      'https://example.com/',
      'SDBI-A2B3C4D',      // kurang satu karakter
      'SDBI-A2B3C4D55',    // kelebihan
      'SDBI-A0B3C4D5',     // '0' tidak ada di alfabet kode
      'not a code at all',
    ];
    for (const input of inputs) {
      assert.equal(normalizeTicketCode(input), null, `seharusnya ditolak: ${input}`);
    }
  });

  /**
   * Bentuk ini pernah lolos jadi URIError, bukan null, karena decodeURIComponent
   * di dalam sini tidak berpenjaga. Yang menerimanya adalah /tiket/[kode] dan
   * /api/tiket-qr/[kode], keduanya publik tanpa kunci, jadi satu permintaan
   * cacat cukup untuk memaksa 500 dari luar.
   */
  it('rejects a malformed percent-escape instead of throwing', () => {
    for (const input of ['%', 'abc%', 'SDBI-2345678%', '%E0%A4%A', 'SDBI-%%%%%%%%']) {
      assert.equal(normalizeTicketCode(input), null, `seharusnya ditolak: ${input}`);
    }
  });
});

describe('normalizeWhatsappNumber', () => {
  // Kolom nomor di sheet diisi tangan lewat tiga gaya penulisan yang semuanya
  // lazim di Indonesia; Fonnte hanya menerima 62xxx tanpa pemisah.
  it('brings every way a number gets typed to the one format Fonnte accepts', () => {
    assert.equal(normalizeWhatsappNumber('081234567890'), '6281234567890');
    assert.equal(normalizeWhatsappNumber('81234567890'), '6281234567890');
    assert.equal(normalizeWhatsappNumber('6281234567890'), '6281234567890');
    assert.equal(normalizeWhatsappNumber('+62 812-3456-7890'), '6281234567890');
    assert.equal(normalizeWhatsappNumber("'6281234567890"), '6281234567890');
  });

  it('refuses cells that would burn Fonnte credit on a wrong number', () => {
    assert.equal(normalizeWhatsappNumber(''), null);
    assert.equal(normalizeWhatsappNumber('-'), null);
    assert.equal(normalizeWhatsappNumber('628123'), null, 'terlalu pendek');
    assert.equal(normalizeWhatsappNumber('6281234567890123'), null, 'terlalu panjang');
    assert.equal(normalizeWhatsappNumber('12025550123'), null, 'bukan nomor Indonesia');
  });
});
