import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PAKET_REKOMENDASI,
  PAKET_UMKM,
  TABEL_PERBANDINGAN,
  hargaJuta,
  totalMediaSosial,
  totalProduksi,
} from '../app/lib/paketUmkm.ts';

describe('paket UMKM Naik Kelas', () => {
  it('total produksi dan harga sama dengan deck yang dibagikan ke calon klien', () => {
    assert.deepEqual(PAKET_UMKM.map((p) => totalMediaSosial(p.kuota)), [5, 8, 16, 16]);
    assert.deepEqual(PAKET_UMKM.map((p) => totalProduksi(p.kuota)), [12, 23, 41, 41]);
    assert.deepEqual(
      PAKET_UMKM.map((p) => p.hargaPerBulan && hargaJuta(p.hargaPerBulan)),
      ['3,9 juta', '4,4 juta', '7,9 juta', null]
    );
  });

  it('setiap baris tabel punya satu nilai per paket', () => {
    // Baris yang kurang satu nilai menggeser centang ke paket yang salah tanpa error.
    for (const tabel of TABEL_PERBANDINGAN) {
      for (const baris of tabel.baris) {
        assert.equal(baris.nilai.length, PAKET_UMKM.length, baris.label);
      }
    }
  });

  it('paket yang lebih tinggi tidak pernah kehilangan isi paket di bawahnya', () => {
    // Kartu menulis "Semua di <paket sebelumnya>", jadi tabelnya harus membuktikan itu.
    for (const { baris } of TABEL_PERBANDINGAN) {
      for (const { label, nilai } of baris) {
        for (let i = 1; i < nilai.length; i++) {
          assert.ok(Number(nilai[i]) >= Number(nilai[i - 1]), label);
        }
      }
    }
    PAKET_UMKM.forEach((paket, i) => {
      assert.equal(paket.termasukPaket, i === 0 ? null : PAKET_UMKM[i - 1].nama);
    });
  });

  it('paket rekomendasi memang ada', () => {
    assert.ok(PAKET_UMKM.some((p) => p.id === PAKET_REKOMENDASI));
  });
});
