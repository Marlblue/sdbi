import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buatAntrean } from '../app/lib/antrean.ts';

const tunggu = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('buatAntrean', () => {
  /**
   * Inti berkasnya. Tanpa ini, dua pemindaian tiket yang sama sama-sama membaca
   * kolom check-in yang masih kosong, dan dua klaim hadiah sama-sama membaca
   * kolom email yang masih kosong.
   */
  it('menjalankan kunci yang sama satu per satu, bukan bersamaan', async () => {
    const antrean = buatAntrean<number>();
    const jejak: string[] = [];

    const tugas = (nama: string) => async () => {
      jejak.push(`mulai ${nama}`);
      await tunggu(10);
      jejak.push(`selesai ${nama}`);
      return jejak.length;
    };

    await Promise.all([antrean('SDBI-1', tugas('a')), antrean('SDBI-1', tugas('b'))]);

    assert.deepEqual(jejak, ['mulai a', 'selesai a', 'mulai b', 'selesai b']);
  });

  /**
   * Meja registrasi kedua tidak boleh menunggu meja pertama selesai: yang
   * diserialkan cuma tiket yang sama, bukan seluruh antrean di ruangan.
   */
  it('membiarkan kunci berbeda jalan bersamaan', async () => {
    const antrean = buatAntrean<string>();
    const jejak: string[] = [];

    const tugas = (nama: string) => async () => {
      jejak.push(`mulai ${nama}`);
      await tunggu(10);
      jejak.push(`selesai ${nama}`);
      return nama;
    };

    await Promise.all([antrean('SDBI-1', tugas('a')), antrean('SDBI-2', tugas('b'))]);

    assert.deepEqual(jejak.slice(0, 2).sort(), ['mulai a', 'mulai b']);
  });

  /** Satu pemindaian yang gagal tidak boleh menjatuhkan yang mengantre di belakang. */
  it('meneruskan galat ke pemanggilnya sendiri saja', async () => {
    const antrean = buatAntrean<string>();

    const gagal = antrean('SDBI-1', async () => {
      throw new Error('sheet tidak terbaca');
    });
    const berikutnya = antrean('SDBI-1', async () => 'berhasil');

    await assert.rejects(gagal, /sheet tidak terbaca/);
    assert.equal(await berikutnya, 'berhasil');
  });

  /** Kalau tidak, petanya menyimpan satu entri per tiket sepanjang acara. */
  it('melepas kuncinya setelah antreannya habis', async () => {
    const antrean = buatAntrean<number>();
    let jalan = 0;

    await antrean('SDBI-1', async () => ++jalan);
    await antrean('SDBI-1', async () => ++jalan);

    // Tidak ada cara membaca isi peta dari luar, jadi yang diperiksa akibatnya:
    // pekerjaan berikutnya tetap jalan dan tidak menggantung menunggu entri mati.
    assert.equal(await antrean('SDBI-1', async () => ++jalan), 3);
  });
});
