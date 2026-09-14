import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tanpaPelacak } from '../app/lib/pelacak.ts';

/**
 * Satu awalan yang terlewat berarti kode tiket, token akses, atau kunci panitia
 * kembali mengalir ke laporan GA4 dan Meta tanpa tanda apa pun.
 */
describe('tanpaPelacak', () => {
  it('mengecualikan setiap halaman yang alamatnya kredensial', () => {
    for (const path of [
      '/tiket/SDBI-ABCDEFGH',
      '/akses/0123456789abcdef',
      '/pesanan/ECOURSE-x-1',
      '/sertifikat/SERT-ABCDEFGH',
    ]) {
      assert.equal(tanpaPelacak(path, ''), true, path);
    }
  });

  it('mengecualikan layar panitia yang menyimpan kunci di browser', () => {
    for (const path of ['/checkin', '/admin/tiket-bootcamp', '/admin/sertifikat-bootcamp', '/studio']) {
      assert.equal(tanpaPelacak(path, ''), true, path);
    }
  });

  it('mengecualikan tautan klaim hadiah yang membawa nomor sertifikat', () => {
    assert.equal(tanpaPelacak('/e-course/kelas-a', '?klaim=SERT-ABCDEFGH'), true);
  });

  it('tetap memuat pelacak di halaman publik', () => {
    for (const path of ['/', '/blog', '/e-course/kelas-a', '/bootcamp', '/hubungi']) {
      assert.equal(tanpaPelacak(path, ''), false, path);
    }
    assert.equal(tanpaPelacak('/e-course/kelas-a', '?isi=ulang'), false);
  });

  // Awalan dicocokkan per ruas path, bukan per huruf: slug artikel yang
  // kebetulan diawali "tiket" tetap halaman publik.
  it('tidak ikut mengecualikan path yang cuma berawalan huruf yang sama', () => {
    assert.equal(tanpaPelacak('/tiketing-event-tips', ''), false);
    assert.equal(tanpaPelacak('/administrasi-bisnis', ''), false);
  });
});
