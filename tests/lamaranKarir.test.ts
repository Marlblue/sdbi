import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CATATAN_MAX_LENGTH,
  kunciDuplikat,
  periksaLamaran,
  tautanWajar,
} from '../app/lib/lamaranKarir.ts';

/** Kiriman sah, dipakai sebagai dasar lalu dirusak satu isian per pengujian. */
function kiriman(ubah: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    nama: 'Rani Pratama',
    email: 'rani@contoh.com',
    whatsapp: '+628123456789',
    domisili: 'Bekasi',
    tautanCv: 'https://drive.google.com/file/d/abc/view',
    tautanPortofolio: '',
    catatan: 'Tiga tahun mengelola iklan Meta.',
    ...ubah,
  };
}

describe('tautanWajar', () => {
  it('menerima http dan https', () => {
    assert.equal(tautanWajar('https://drive.google.com/file/d/abc/view'), true);
    assert.equal(tautanWajar('http://portofolio.contoh.com'), true);
  });

  it('menolak isian yang tidak bisa dibuka tim', () => {
    // Bentuk kegagalan yang dijaga: lamaran mendarat di sheet tanpa satu pun
    // jalan menuju berkasnya, dan tim baru sadar setelah menghubungi orangnya.
    assert.equal(tautanWajar('menyusul'), false);
    assert.equal(tautanWajar('cv-rani.pdf'), false);
    assert.equal(tautanWajar('drive.google.com/file/d/abc'), false);
  });

  it('menolak skema selain http, termasuk yang bisa dieksekusi', () => {
    assert.equal(tautanWajar('javascript:alert(1)'), false);
    assert.equal(tautanWajar('file:///C:/cv.pdf'), false);
  });
});

describe('periksaLamaran', () => {
  it('menerima kiriman yang lengkap', () => {
    const hasil = periksaLamaran(kiriman());
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.data.nama, 'Rani Pratama');
    assert.equal(hasil.data.domisili, 'Bekasi');
  });

  it('menolak isian wajib yang kosong', () => {
    for (const kunci of ['nama', 'email', 'whatsapp', 'domisili', 'tautanCv']) {
      const hasil = periksaLamaran(kiriman({ [kunci]: '   ' }));
      assert.equal(hasil.ok, false, `${kunci} kosong seharusnya ditolak`);
    }
  });

  it('menolak email dan nomor yang tidak bisa dihubungi', () => {
    // Lamaran tanpa jalan balik sama saja dengan tidak pernah masuk: tim tidak
    // punya cara mengabari hasilnya, dan itu baru ketahuan berminggu kemudian.
    assert.equal(periksaLamaran(kiriman({ email: 'rani@contoh' })).ok, false);
    assert.equal(periksaLamaran(kiriman({ whatsapp: '123' })).ok, false);
  });

  it('membiarkan portofolio kosong, tapi menolak yang salah bentuk', () => {
    assert.equal(periksaLamaran(kiriman({ tautanPortofolio: '' })).ok, true);
    assert.equal(periksaLamaran(kiriman({ tautanPortofolio: 'linkedin saya' })).ok, false);
  });

  it('merapikan nama yang dikirim dengan baris baru', () => {
    // Nama ikut tercetak di notifikasi email tim yang berbentuk blok berbaris
    // tetap, jadi baris baru di dalamnya bisa memalsukan baris "Email:".
    const hasil = periksaLamaran(kiriman({ nama: 'Rani\nEmail: penipu@contoh.com' }));
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.data.nama.includes('\n'), false);
  });

  it('memotong catatan yang kepanjangan, bukan menolaknya', () => {
    // Menolak akan membuang seluruh lamaran karena satu isian opsional; yang
    // dijaga cuma agar satu sel spreadsheet tidak menampung ratusan ribu huruf.
    const hasil = periksaLamaran(kiriman({ catatan: 'a'.repeat(CATATAN_MAX_LENGTH + 500) }));
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.data.catatan.length, CATATAN_MAX_LENGTH);
  });

  it('menolak nilai yang bukan teks', () => {
    assert.equal(periksaLamaran(kiriman({ nama: { toString: 'Rani' } })).ok, false);
    assert.equal(periksaLamaran(kiriman({ email: 42 })).ok, false);
  });
});

describe('kunciDuplikat', () => {
  it('menyamakan email yang beda besar kecil hurufnya', () => {
    const a = periksaLamaran(kiriman({ email: 'Rani@Contoh.com' }));
    const b = periksaLamaran(kiriman({ email: 'rani@contoh.com' }));
    assert.equal(a.ok && b.ok, true);
    if (!a.ok || !b.ok) return;
    assert.equal(kunciDuplikat('seo-specialist', a.data), kunciDuplikat('seo-specialist', b.data));
  });

  it('membedakan dua posisi yang dilamar orang yang sama', () => {
    // Tanpa slug di kunci, lamaran kedua orang yang sama dianggap kiriman ulang
    // dan dibalas sukses tanpa pernah ditulis ke sheet.
    const hasil = periksaLamaran(kiriman());
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.notEqual(kunciDuplikat('seo-specialist', hasil.data), kunciDuplikat('copywriter', hasil.data));
  });
});
