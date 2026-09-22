import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { nomorAdmin } from '../app/lib/fonnte.ts';
import { SUPPORT_WHATSAPP_NUMBER } from '../app/lib/support.ts';

/**
 * Dites karena pemeriksaannya pernah berada di level modul, dan di sana ia
 * menyala di tiap `pnpm test` dan tiap `next build` walaupun produksi sehat.
 * Yang dijaga di sini dua hal: nomornya benar, dan peringatannya cuma berbunyi
 * saat memang jatuh ke bawaan.
 */
function denganTarget<T>(nilai: string | undefined, jalankan: () => T): T {
  const sebelumnya = process.env.FONNTE_TARGET;
  if (nilai === undefined) delete process.env.FONNTE_TARGET;
  else process.env.FONNTE_TARGET = nilai;
  try {
    return jalankan();
  } finally {
    if (sebelumnya === undefined) delete process.env.FONNTE_TARGET;
    else process.env.FONNTE_TARGET = sebelumnya;
  }
}

/**
 * Menghitung panggilan console.error, sekaligus menahannya supaya keluaran test
 * tidak ikut memuat baris yang justru sedang diuji keberadaannya.
 */
function hitungPeringatan(jalankan: () => void): number {
  const asli = console.error;
  let jumlah = 0;
  console.error = () => {
    jumlah += 1;
  };
  try {
    jalankan();
  } finally {
    console.error = asli;
  }
  return jumlah;
}

describe('nomorAdmin', () => {
  it('memakai FONNTE_TARGET kalau panel env-nya terisi, tanpa mengeluh', () => {
    const peringatan = hitungPeringatan(() => {
      denganTarget('628111111111', () => {
        assert.equal(nomorAdmin(), '628111111111');
      });
    });
    assert.equal(peringatan, 0);
  });

  // Harus jadi yang PERTAMA menyentuh jalur fallback di berkas ini: penandanya
  // hidup selama proses, jadi pengujian "sekali saja" cuma bisa dilakukan
  // selagi ia masih bersih. node:test menjalankan it() berurutan dalam satu
  // describe, dan tiap berkas test dapat prosesnya sendiri.
  it('jatuh ke nomor bawaan dan meneriakkannya sekali saja, bukan per lead', () => {
    const peringatan = hitungPeringatan(() => {
      denganTarget(undefined, () => {
        assert.equal(nomorAdmin(), SUPPORT_WHATSAPP_NUMBER);
        assert.equal(nomorAdmin(), SUPPORT_WHATSAPP_NUMBER);
      });
    });
    assert.equal(peringatan, 1);
  });

  it('nilai kosong dihitung belum diset, bukan dipakai sebagai nomor', () => {
    hitungPeringatan(() => {
      denganTarget('', () => {
        assert.equal(nomorAdmin(), SUPPORT_WHATSAPP_NUMBER);
      });
    });
  });
});
