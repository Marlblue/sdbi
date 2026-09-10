import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bacaBaris, pilihAntreanBlast } from '../app/lib/bootcampBlast.ts';

interface Baris {
  rowNumber: number;
  kode: string;
  terkirim: string;
  layak: boolean;
}

const baris = (rowNumber: number, patch: Partial<Baris> = {}): Baris => ({
  rowNumber,
  kode: 'ADA',
  terkirim: '',
  layak: true,
  ...patch,
});

const aturan = (patch: Partial<Parameters<typeof pilihAntreanBlast<Baris>>[1]> = {}) => ({
  rows: null,
  hanyaBelumTerkirim: false,
  punyaKode: (e: Baris) => Boolean(e.kode),
  sudahTerkirim: (e: Baris) => Boolean(e.terkirim),
  layakMassal: (e: Baris) => e.layak,
  ...patch,
});

const nomor = (hasil: Baris[]) => hasil.map((e) => e.rowNumber);

/**
 * Yang diputuskan di sini adalah siapa yang menerima pesan WhatsApp, dan sekali
 * terkirim tidak bisa ditarik kembali.
 */
describe('pilihAntreanBlast', () => {
  it('melewati siapa pun yang kodenya belum terbit', () => {
    const daftar = [baris(2), baris(3, { kode: '' }), baris(4)];
    assert.deepEqual(nomor(pilihAntreanBlast(daftar, aturan())), [2, 4]);
  });

  /** Menekan tombol blast dua kali tidak boleh membanjiri peserta. */
  it('pada blast massal melewati yang sudah pernah menerima', () => {
    const daftar = [baris(2), baris(3, { terkirim: '25/08/2026 09.14' })];
    assert.deepEqual(nomor(pilihAntreanBlast(daftar, aturan())), [2]);
  });

  it('pada blast massal melewati yang tidak layak', () => {
    const daftar = [baris(2, { layak: false }), baris(3)];
    assert.deepEqual(nomor(pilihAntreanBlast(daftar, aturan())), [3]);
  });

  /**
   * "Kirim ulang" pada satu baris memang dimaksudkan menembus penjagaan kiriman
   * ganda, dan kelayakan massal tidak diuji ulang di sana.
   */
  it('mengirim ulang baris yang ditunjuk walau sudah terkirim dan tidak layak', () => {
    const daftar = [baris(2, { terkirim: '25/08/2026 09.14', layak: false }), baris(3)];
    const hasil = pilihAntreanBlast(daftar, aturan({ rows: [2] }));
    assert.deepEqual(nomor(hasil), [2]);
  });

  /**
   * Blast massal datang terpecah jadi beberapa permintaan berisi daftar baris.
   * Bendera inilah yang menjaga potongan-potongan itu tetap melewati peserta
   * yang keburu dilayani tab panitia lain.
   */
  it('menghormati hanyaBelumTerkirim pada daftar baris eksplisit', () => {
    const daftar = [baris(2, { terkirim: '25/08/2026 09.14' }), baris(3)];
    const hasil = pilihAntreanBlast(daftar, aturan({ rows: [2, 3], hanyaBelumTerkirim: true }));
    assert.deepEqual(nomor(hasil), [3]);
  });

  it('tetap menuntut kode terbit walau barisnya ditunjuk langsung', () => {
    const daftar = [baris(2, { kode: '' })];
    assert.deepEqual(nomor(pilihAntreanBlast(daftar, aturan({ rows: [2] }))), []);
  });

  /** Daftar kosong bukan "kirim ke semua": itu dua hal yang sangat berbeda. */
  it('membedakan daftar baris kosong dari tidak ada daftar sama sekali', () => {
    const daftar = [baris(2), baris(3)];
    assert.deepEqual(nomor(pilihAntreanBlast(daftar, aturan({ rows: [] }))), []);
    assert.deepEqual(nomor(pilihAntreanBlast(daftar, aturan({ rows: null }))), [2, 3]);
  });
});

describe('bacaBaris', () => {
  it('menjawab null kalau panel tidak mengirim daftar', () => {
    assert.equal(bacaBaris(undefined), null);
    assert.equal(bacaBaris('2,3'), null);
  });

  it('membuang isi yang bukan angka, bukan menolak seluruh daftarnya', () => {
    assert.deepEqual(bacaBaris([2, '3', null, 4]), [2, 4]);
  });

  it('mempertahankan daftar kosong sebagai daftar kosong', () => {
    assert.deepEqual(bacaBaris([]), []);
  });
});
