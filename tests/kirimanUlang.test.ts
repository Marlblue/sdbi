import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buatPencatatKiriman } from '../app/lib/kirimanUlang.ts';

describe('buatPencatatKiriman', () => {
  it('menandai kunci yang sama di dalam jendela', () => {
    const pencatat = buatPencatatKiriman({ windowMs: 60_000 });
    assert.equal(pencatat.duplikat('a'), false);
    assert.equal(pencatat.duplikat('a'), true);
    assert.equal(pencatat.duplikat('a'), true);
  });

  it('membiarkan kunci berbeda lewat', () => {
    const pencatat = buatPencatatKiriman({ windowMs: 60_000 });
    assert.equal(pencatat.duplikat('a'), false);
    assert.equal(pencatat.duplikat('b'), false);
  });

  it('melupakan kunci yang jendelanya sudah lewat', async () => {
    const pencatat = buatPencatatKiriman({ windowMs: 5 });
    assert.equal(pencatat.duplikat('a'), false);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(pencatat.duplikat('a'), false);
  });

  it('lupakan() mengembalikan kunci supaya kiriman ulang diterima lagi', () => {
    const pencatat = buatPencatatKiriman({ windowMs: 60_000 });
    pencatat.duplikat('a');
    assert.equal(pencatat.duplikat('a'), true);
    pencatat.lupakan('a');
    assert.equal(pencatat.duplikat('a'), false);
  });

  it('tidak menumbuhkan catatan melewati batas', () => {
    const pencatat = buatPencatatKiriman({ windowMs: 60_000, maxTracked: 10 });
    for (let i = 0; i < 500; i++) {
      pencatat.duplikat(`kunci-${i}`);
    }
    // Kunci paling lama sudah terbuang, jadi ia diterima sebagai kiriman baru.
    assert.equal(pencatat.duplikat('kunci-0'), false);
    // Yang barusan masuk masih tercatat.
    assert.equal(pencatat.duplikat('kunci-499'), true);
  });

  it('dua pencatat tidak berbagi catatan', () => {
    // Kuncinya berbentuk "nomor|nama" di tiap formulir, jadi satu orang yang
    // mengisi dua formulir berbeda tidak boleh saling menghapus.
    const bootcamp = buatPencatatKiriman({ windowMs: 60_000 });
    const konsultasi = buatPencatatKiriman({ windowMs: 60_000 });
    assert.equal(bootcamp.duplikat('628123|budi'), false);
    assert.equal(konsultasi.duplikat('628123|budi'), false);
  });
});
