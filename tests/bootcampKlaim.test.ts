import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cocokEmpatDigit, normalizeEmpatDigit } from '../app/lib/bootcampKlaim.ts';

/**
 * Ini satu-satunya hal yang memisahkan pemilik sertifikat dari siapa pun yang
 * pernah melihat fotonya, dan yang ditukarkan di baliknya adalah kelas berbayar.
 */
describe('normalizeEmpatDigit', () => {
  it('menerima empat digit polos', () => {
    assert.equal(normalizeEmpatDigit('7890'), '7890');
    assert.equal(normalizeEmpatDigit('0007'), '0007');
  });

  /** Disalin dari kontak HP, jadi ikut membawa spasi dan tanda hubung. */
  it('membuang pemisah yang ikut tersalin', () => {
    assert.equal(normalizeEmpatDigit(' 78-90 '), '7890');
  });

  it('menolak yang bukan persis empat digit', () => {
    // Menerima yang lebih pendek berarti menerima tebakan yang lebih murah.
    assert.equal(normalizeEmpatDigit('789'), null);
    assert.equal(normalizeEmpatDigit('78901'), null);
    assert.equal(normalizeEmpatDigit(''), null);
    assert.equal(normalizeEmpatDigit('abcd'), null);
  });

  it('menolak yang datang bukan sebagai teks', () => {
    assert.equal(normalizeEmpatDigit(7890), null);
    assert.equal(normalizeEmpatDigit(null), null);
    assert.equal(normalizeEmpatDigit(undefined), null);
  });
});

describe('cocokEmpatDigit', () => {
  /**
   * Awalan 0 dan 62 tidak pernah menyentuh empat digit terakhir, jadi peserta
   * tidak perlu tahu dalam bentuk apa nomornya tercatat di sheet panitia.
   */
  it('cocok apa pun bentuk nomor yang tertulis di sheet', () => {
    for (const nomor of [
      '081234567890',
      '+62 812 3456 7890',
      '0812-3456-7890',
      '6281234567890',
      "'081234567890",
    ]) {
      assert.equal(cocokEmpatDigit(nomor, '7890'), true, `gagal untuk ${nomor}`);
    }
  });

  it('menolak digit yang salah', () => {
    assert.equal(cocokEmpatDigit('081234567890', '7891'), false);
    assert.equal(cocokEmpatDigit('081234567890', '4567'), false);
  });

  /** Sel kosong atau berisi catatan panitia tidak boleh cocok dengan apa pun. */
  it('menolak sel yang tidak punya cukup digit', () => {
    assert.equal(cocokEmpatDigit('', '7890'), false);
    assert.equal(cocokEmpatDigit('nomor tidak dapat dihubungi', '7890'), false);
    assert.equal(cocokEmpatDigit('890', '890'), false);
  });

  it('menolak pembanding yang panjangnya bukan empat', () => {
    assert.equal(cocokEmpatDigit('081234567890', '890'), false);
    assert.equal(cocokEmpatDigit('081234567890', '67890'), false);
  });
});
