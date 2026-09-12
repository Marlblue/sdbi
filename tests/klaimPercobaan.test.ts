import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BATAS_GAGAL,
  JENDELA_MS,
  catatGagal,
  lupakan,
  terkunci,
} from '../app/lib/klaimPercobaan.ts';

/**
 * Petanya hidup di lingkup modul dan dibagi seluruh berkas ini, jadi tiap uji
 * memakai kode sendiri supaya tidak saling mewarisi hitungan. Pola yang sama
 * dipakai rateLimit.test.ts.
 */
let nomor = 0;
const kodeBaru = () => `SERT-UJI${nomor++}`;

/** Waktu disuntikkan, bukan ditunggu: jendelanya satu jam. */
const T0 = 1_700_000_000_000;

describe('terkunci', () => {
  it('melepas kode yang belum pernah salah', () => {
    assert.equal(terkunci(kodeBaru(), T0), false);
  });

  /**
   * Inti berkasnya. Empat digit cuma 10.000 kemungkinan, dan batas per-IP di
   * route habis dilewati cukup dengan berganti alamat.
   */
  it('mengunci setelah tebakan salah mencapai batas', () => {
    const kode = kodeBaru();
    for (let i = 0; i < BATAS_GAGAL - 1; i++) {
      catatGagal(kode, T0);
      assert.equal(terkunci(kode, T0), false, `belum boleh terkunci di tebakan ke-${i + 1}`);
    }
    catatGagal(kode, T0);
    assert.equal(terkunci(kode, T0), true);
  });

  it('tidak ikut menambah hitungan saat ditanya', () => {
    const kode = kodeBaru();
    catatGagal(kode, T0);
    for (let i = 0; i < 50; i++) terkunci(kode, T0);
    assert.equal(terkunci(kode, T0), false);
  });

  /**
   * Yang dikunci adalah kodenya, bukan pemanggilnya, jadi kode lain harus tetap
   * bisa ditukarkan saat satu kode sedang dihujani tebakan.
   */
  it('tidak ikut mengunci nomor sertifikat lain', () => {
    const korban = kodeBaru();
    const lain = kodeBaru();
    for (let i = 0; i < BATAS_GAGAL; i++) catatGagal(korban, T0);
    assert.equal(terkunci(korban, T0), true);
    assert.equal(terkunci(lain, T0), false);
  });

  it('melepas kembali setelah jendelanya lewat', () => {
    const kode = kodeBaru();
    for (let i = 0; i < BATAS_GAGAL; i++) catatGagal(kode, T0);
    assert.equal(terkunci(kode, T0 + JENDELA_MS - 1), true);
    assert.equal(terkunci(kode, T0 + JENDELA_MS), false);
  });
});

describe('catatGagal', () => {
  /**
   * Jendelanya dihitung dari kegagalan pertama. Kalau tiap tebakan menggesernya,
   * penebak yang tekun tidak pernah sampai ke titik hitungannya dilepas.
   */
  it('tidak memperpanjang jendela pada tiap kegagalan berikutnya', () => {
    const kode = kodeBaru();
    catatGagal(kode, T0);
    catatGagal(kode, T0 + JENDELA_MS - 1);
    // Masih hitungan yang sama, jadi tenggatnya tetap milik yang pertama.
    assert.equal(terkunci(kode, T0 + JENDELA_MS), false);
  });

  it('mulai menghitung dari nol setelah jendela lamanya habis', () => {
    const kode = kodeBaru();
    for (let i = 0; i < BATAS_GAGAL; i++) catatGagal(kode, T0);
    catatGagal(kode, T0 + JENDELA_MS);
    assert.equal(terkunci(kode, T0 + JENDELA_MS), false);
  });
});

describe('lupakan', () => {
  /**
   * Ada tiga kelas hadiah. Peserta yang salah ketik sekali lalu berhasil tidak
   * boleh membawa sisa hitungan itu ke penukaran kelas berikutnya.
   */
  it('membersihkan hitungan setelah penukaran berhasil', () => {
    const kode = kodeBaru();
    for (let i = 0; i < BATAS_GAGAL; i++) catatGagal(kode, T0);
    assert.equal(terkunci(kode, T0), true);
    lupakan(kode);
    assert.equal(terkunci(kode, T0), false);
  });
});
