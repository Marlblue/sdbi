import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BOOTCAMP_EVENT } from '../app/lib/bootcampEvent.ts';
import { buildCertificateMessage } from '../app/lib/bootcampCertificateMessage.ts';

const NAMA = 'Reza Ardiansyah Afandi';
const NOMOR = '007/CERT-AISEO/SDBI/VIII/2026';
const KODE = 'SERT-A2B3C4D5';

describe('buildCertificateMessage', () => {
  it('fills in every placeholder', () => {
    const message = buildCertificateMessage(NAMA, NOMOR, KODE);

    assert.ok(message.includes(NAMA), 'nama peserta tidak muncul');
    assert.ok(message.includes(NOMOR), 'nomor sertifikat tidak muncul');
    assert.ok(message.includes(`/sertifikat/${KODE}`), 'tautan e-sertifikat tidak muncul');

    // Satu penanda yang lolos, dan puluhan peserta menerima pesan bertuliskan
    // "[Nama Peserta]".
    assert.doesNotMatch(message, /\[[^\]]+\]/, 'masih ada penanda [ ... ] yang belum terisi');
  });

  /**
   * Alasan yang sama seperti pesan e-tiket: detail acara pernah berbeda antara
   * pesan WA dan halaman yang dibukanya, dan peserta tidak punya cara tahu mana
   * yang benar. Test ini menahan pesan tetap terikat ke BOOTCAMP_EVENT, bukan
   * ke angka yang diketik ulang di dalam template.
   */
  it('quotes the event details from BOOTCAMP_EVENT, never its own copy', () => {
    const message = buildCertificateMessage(NAMA, NOMOR, KODE);

    for (const [label, value] of [
      ['judul', BOOTCAMP_EVENT.title],
      ['hari', BOOTCAMP_EVENT.dayName],
      ['tanggal', BOOTCAMP_EVENT.date],
      ['lokasi', BOOTCAMP_EVENT.location],
    ] as const) {
      assert.ok(message.includes(value), `${label} tidak sesuai BOOTCAMP_EVENT: "${value}"`);
    }
  });

  /**
   * Sertifikat dikirim SETELAH acara. Pesan yang masih berbunyi seperti
   * undangan — mengajak datang, menyebut QR untuk check-in — adalah pesan yang
   * salah waktu, dan itu tidak akan ketahuan dari test yang cuma memeriksa
   * bahwa nama peserta muncul.
   */
  it('reads as an after-the-event message, not an invitation', () => {
    const message = buildCertificateMessage(NAMA, NOMOR, KODE).toLowerCase();

    for (const kalimatUndangan of ['sampai bertemu', 'check-in', 'qr code', 'e-tiket']) {
      assert.ok(
        !message.includes(kalimatUndangan),
        `pesan sertifikat masih membawa kalimat undangan: "${kalimatUndangan}"`
      );
    }
    assert.ok(message.includes('telah selesai'), 'pesan tidak menyatakan acaranya sudah selesai');
  });
});
