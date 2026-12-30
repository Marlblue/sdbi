import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { MASA_LEBARAN, kabarLibur, masaLebaran, ucapanMasa } from '../app/lib/lebaran.ts';

// Env dilewati dengan '' di semua tes, supaya TEMA_LEBARAN di laptop tidak
// ikut menentukan hasilnya.
describe('masaLebaran', () => {
  it('menyala tepat tengah malam WIB, bukan tengah malam UTC', () => {
    assert.equal(masaLebaran(new Date('2027-03-08T16:59:59Z'), ''), null);
    assert.equal(masaLebaran(new Date('2027-03-08T17:00:00Z'), '')?.hijriah, 1448);
  });

  it('masih menyala sampai akhir hari terakhir, lalu padam sendiri', () => {
    assert.equal(masaLebaran(new Date('2027-03-21T16:59:59Z'), '')?.hijriah, 1448);
    assert.equal(masaLebaran(new Date('2027-03-21T17:00:00Z'), ''), null);
  });

  it('bisa dinyalakan dan dipadamkan paksa', () => {
    assert.equal(masaLebaran(new Date('2026-12-23T05:00:00Z'), 'nyala')?.hijriah, 1448);
    assert.equal(masaLebaran(new Date('2027-03-10T05:00:00Z'), 'mati'), null);
  });

  it('mengabaikan nilai env yang tidak dikenal', () => {
    assert.equal(masaLebaran(new Date('2026-12-23T05:00:00Z'), 'true'), null);
  });

  it('daftar masanya berurutan dan tidak tumpang tindih', () => {
    MASA_LEBARAN.forEach((masa, i) => {
      assert.ok(masa.mulai <= masa.selesai, `mulai sesudah selesai: ${masa.hijriah}`);
      if (i > 0) assert.ok(MASA_LEBARAN[i - 1].selesai < masa.mulai, `tumpang tindih: ${masa.hijriah}`);
    });
  });
});

describe('kabarLibur', () => {
  const masa = (libur?: { mulai: string; selesai: string; bukaLagi: string }) => ({
    hijriah: 1448, mulai: '2027-03-09', selesai: '2027-03-21', libur,
  });
  const awal = new Date('2027-03-09T05:00:00Z');

  it('diam selama tanggal liburnya belum diisi', () => {
    assert.equal(kabarLibur(masa(), awal), null);
  });

  it('meringkas rentang dalam satu bulan dan menulis lengkap yang lintas bulan', () => {
    assert.equal(
      kabarLibur(masa({ mulai: '2027-03-09', selesai: '2027-03-15', bukaLagi: '2027-03-16' }), awal),
      'Tim kami libur 9–15 Maret. Pesan Anda kami balas mulai 16 Maret.',
    );
    assert.equal(
      kabarLibur(masa({ mulai: '2027-03-29', selesai: '2027-04-02', bukaLagi: '2027-04-05' }), awal),
      'Tim kami libur 29 Maret–2 April. Pesan Anda kami balas mulai 5 April.',
    );
  });

  it('hilang tepat di hari pertama buka lagi (WIB)', () => {
    const m = masa({ mulai: '2027-03-09', selesai: '2027-03-15', bukaLagi: '2027-03-16' });
    assert.notEqual(kabarLibur(m, new Date('2027-03-15T16:59:59Z')), null);
    assert.equal(kabarLibur(m, new Date('2027-03-15T17:00:00Z')), null);
  });

  it('tanggal libur yang terpasang masuk akal', () => {
    for (const { libur } of MASA_LEBARAN) {
      if (libur) assert.ok(libur.mulai <= libur.selesai && libur.selesai < libur.bukaLagi);
    }
  });
});

describe('ucapanMasa', () => {
  const masa = {
    hijriah: 1448,
    mulai: '2027-03-09',
    selesai: '2027-03-21',
    libur: { mulai: '2027-03-09', selesai: '2027-03-15', bukaLagi: '2027-03-16' },
  };

  it('null di luar masa, supaya halaman tidak merender ucapannya', () => {
    const sebelum = new Date('2027-03-08T05:00:00Z');
    assert.equal(ucapanMasa(masaLebaran(sebelum, ''), sebelum), null);
  });

  it('membawa tahun Hijriah dan kalimat libur di dalam masa', () => {
    assert.deepEqual(ucapanMasa(masa, new Date('2027-03-10T05:00:00Z')), {
      hijriah: 1448,
      libur: 'Tim kami libur 9–15 Maret. Pesan Anda kami balas mulai 16 Maret.',
    });
  });

  it('ucapannya tetap ada setelah kantor buka lagi, cuma kalimat liburnya yang hilang', () => {
    assert.deepEqual(ucapanMasa(masa, new Date('2027-03-16T05:00:00Z')), { hijriah: 1448, libur: null });
  });
});

// Sumbernya dibaca sebagai teks karena node --test tidak bisa mengimpor .tsx. Angka di
// AngkaLebaran dipecah per kolom gulungan, jadi tidak bisa sekadar memakai konstanta Hero.
describe('angka di AngkaLebaran', () => {
  const baca = (berkas: string) => readFileSync(new URL(`../app/components/${berkas}`, import.meta.url), 'utf8');

  it('sama dengan statistik di Hero', () => {
    // Hero menulis dua bentuk: `end: 500, suffix: '+'` dan `<Counter end={300} ... suffix="%" />`.
    const hero = [...baca('Hero.tsx').matchAll(/\bend(?:: |=\{)(\d+)[^<>]*?suffix(?:: |=)['"]([^'"]*)['"]/g)]
      .map(([, angka, akhiran]) => angka + akhiran);
    // Plus di depan (+300%) dibuang: di Hero letaknya di prop prefix.
    const ucapan = [...baca('AngkaLebaran.tsx').matchAll(/\bkolom: \[([^\]]*)\]/g)]
      .map(([, isi]) => [...isi.matchAll(/'([^']*)'/g)].map(([, huruf]) => huruf).join(''))
      .map((teks) => teks.replace(/^\+/, '').replace('rb', '000'));

    // Tanpa ini, tesnya lolos diam-diam kalau penulisan sumbernya berubah dan regex-nya meleset.
    assert.ok(ucapan.length > 0, 'baris `kolom: [...]` tidak ditemukan di AngkaLebaran.tsx');
    for (const angka of ucapan) {
      assert.ok(hero.includes(angka), `${angka} tidak ada di statistik Hero (${hero.join(', ')})`);
    }
  });
});
