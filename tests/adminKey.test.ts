import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  keysCollide,
  MIN_CHECKIN_KEY_LENGTH,
  MIN_SECRET_LENGTH,
  secretWeakness,
} from '../app/lib/adminKey.ts';

/**
 * Yang diuji di sini adalah pelaporan, bukan penegakan: rahasia lemah tetap
 * diterima supaya deploy tidak mati di tengah acara. Justru karena begitu,
 * keterangannya harus benar, karena cuma itu yang akan dilihat orang.
 */
describe('secretWeakness', () => {
  it('menerima rahasia acak yang panjang', () => {
    assert.equal(secretWeakness('K7pQ2xLm9vRt4Zw8NbHc3Y6F'), null);
    assert.equal(secretWeakness('a'.repeat(20) + 'B'.repeat(20)), null);
  });

  it('menangkap yang belum diisi sama sekali', () => {
    assert.equal(secretWeakness(undefined), 'tidak di-set');
    assert.equal(secretWeakness(''), 'tidak di-set');
  });

  /** Salin-tempel dari .env.example ke panel cPanel yang berhenti di tengah jalan. */
  it('menangkap nilai contoh yang tidak pernah diganti', () => {
    assert.match(String(secretWeakness('generate_random_string_here')), /nilai contoh/);
  });

  /**
   * Spasi di ujung tidak membuat rahasianya lemah, tapi membuatnya TIDAK COCOK
   * dengan yang diketik panitia, dan itu terbaca sebagai "kunci salah".
   */
  it('menangkap spasi di ujung sebelum menghitung panjang', () => {
    assert.match(String(secretWeakness('  K7pQ2xLm9vRt4Zw8NbHc3Y6F  ')), /spasi/);
  });

  it('menangkap yang terlalu pendek', () => {
    const pesan = String(secretWeakness('sdbi2026'));
    assert.match(pesan, /8 karakter/);
    assert.match(pesan, new RegExp(String(MIN_SECRET_LENGTH)));
  });

  /** Panjang saja tidak cukup: satu kalimat huruf kecil juga panjang. */
  it('menangkap yang panjang tapi cuma satu ragam karakter', () => {
    assert.match(String(secretWeakness('kuncipanitiabootcampsdbiterbaru')), /satu ragam/);
  });

  /**
   * Kunci check-in sengaja boleh lebih pendek: diketik ulang di HP oleh beberapa
   * panitia di meja registrasi. Yang tetap dijaga cuma lantainya.
   */
  it('memakai batas yang lebih rendah kalau diminta', () => {
    assert.equal(secretWeakness('sdbi2026', MIN_CHECKIN_KEY_LENGTH), null);
    assert.match(String(secretWeakness('sdbi20', MIN_CHECKIN_KEY_LENGTH)), /minimal 8/);
    // PIN empat angka tetap jatuh, walaupun batasnya diturunkan.
    assert.ok(secretWeakness('1234', MIN_CHECKIN_KEY_LENGTH));
  });
});

describe('keysCollide', () => {
  it('menangkap kunci admin dan kunci check-in yang disamakan', () => {
    assert.equal(keysCollide('K7pQ2xLm9vRt4Zw8NbHc3Y6F', 'K7pQ2xLm9vRt4Zw8NbHc3Y6F'), true);
  });

  it('melepas yang memang berbeda', () => {
    assert.equal(keysCollide('K7pQ2xLm9vRt4Zw8NbHc3Y6F', 'Zz4Wq8Tn1yBv6Kd3MpJr7X2G'), false);
  });

  /** Dua-duanya kosong bukan "bentrok", itu masalah lain yang sudah dilaporkan sendiri. */
  it('tidak melaporkan bentrok saat keduanya belum di-set', () => {
    assert.equal(keysCollide(undefined, undefined), false);
    assert.equal(keysCollide('', ''), false);
  });
});
