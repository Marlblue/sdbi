import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getAllCourses } from '../app/lib/courses.ts';
import { deskripsiMeta } from '../app/lib/deskripsiMeta.ts';

describe('deskripsiMeta', () => {
  it('membiarkan teks yang sudah pendek', () => {
    assert.equal(deskripsiMeta('Belajar  iklan\ndigital.'), 'Belajar iklan digital.');
  });

  it('berhenti di akhir kalimat kalau kalimatnya cukup panjang', () => {
    const kalimat = `${'kata '.repeat(20)}selesai.`;
    assert.equal(deskripsiMeta(`${kalimat} ${'lagi '.repeat(40)}`), kalimat);
  });

  it('tidak memotong di tengah angka atau kata', () => {
    const hasil = deskripsiMeta(`${'kata '.repeat(18)}harga Rp1.500.000 ${'lanjutan '.repeat(20)}`);
    assert.match(hasil, / lanjutan\.\.\.$/);
  });

  it('semua kelas mendapat deskripsi yang muat dan tidak kosong', () => {
    for (const { slug, description } of getAllCourses()) {
      const hasil = deskripsiMeta(description);
      assert.ok(hasil.length >= 50 && hasil.length <= 158, `${slug}: ${hasil.length}`);
    }
  });
});
