import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  kunciHadiah,
  penerimaHadiahDariSheet,
  putuskanPencabutan,
} from '../app/lib/pencabutanAkses.ts';

/**
 * Izin Drive melekat pada email dan folder, bukan pada order. Setiap kasus di
 * bawah adalah seseorang yang masih berhak dan dulu kehilangan aksesnya karena
 * order lain miliknya kedaluwarsa.
 */
describe('putuskanPencabutan', () => {
  const dasar = {
    email: 'Pembeli@Example.com',
    slug: 'kelas-a',
    emailAktif: new Set<string>(),
    kelasHadiah: false,
    penerimaHadiah: null,
  };

  it('mencabut kalau tidak ada hak lain', () => {
    assert.equal(putuskanPencabutan(dasar), 'cabut');
  });

  it('menahan pencabutan kalau email yang sama punya order lain yang masih berlaku', () => {
    assert.equal(
      putuskanPencabutan({ ...dasar, emailAktif: new Set(['pembeli@example.com']) }),
      'masih-dipakai'
    );
  });

  it('menahan pencabutan untuk penerima hadiah bootcamp atas kelas yang sama', () => {
    assert.equal(
      putuskanPencabutan({
        ...dasar,
        kelasHadiah: true,
        penerimaHadiah: new Set([kunciHadiah('pembeli@example.com', 'kelas-a')]),
      }),
      'masih-dipakai'
    );
  });

  it('tetap mencabut kalau hadiah yang ditukarkan orang itu kelas lain', () => {
    assert.equal(
      putuskanPencabutan({
        ...dasar,
        kelasHadiah: true,
        penerimaHadiah: new Set([kunciHadiah('pembeli@example.com', 'kelas-b')]),
      }),
      'cabut'
    );
  });

  it('menunda kelas hadiah kalau sheet tidak terbaca', () => {
    assert.equal(putuskanPencabutan({ ...dasar, kelasHadiah: true, penerimaHadiah: null }), 'tunda');
  });

  it('tidak butuh sheet untuk kelas yang bukan hadiah', () => {
    assert.equal(putuskanPencabutan({ ...dasar, kelasHadiah: false, penerimaHadiah: null }), 'cabut');
  });
});

describe('penerimaHadiahDariSheet', () => {
  it('memecah sel hadiah per slug dan mengabaikan baris tanpa email', () => {
    const hasil = penerimaHadiahDariSheet([
      { emailKlaim: ' Peserta@Mail.com ', hadiahDiklaim: 'kelas-a, kelas-b,' },
      { emailKlaim: '', hadiahDiklaim: 'kelas-a' },
    ]);
    assert.deepEqual(
      [...hasil].sort(),
      [kunciHadiah('peserta@mail.com', 'kelas-a'), kunciHadiah('peserta@mail.com', 'kelas-b')].sort()
    );
  });
});
