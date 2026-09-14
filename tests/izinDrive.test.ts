import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cariIdIzin, izinTidakAda, type HalamanIzin } from '../app/lib/izinDrive.ts';

/**
 * Versi tanpa paginasi pernah berhenti di halaman pertama begitu folder punya
 * lebih dari 100 izin, lalu cron menandai pencabutan selesai padahal tidak ada
 * yang dicabut.
 */
describe('cariIdIzin', () => {
  function halaman(daftar: HalamanIzin[]) {
    const diminta: Array<string | undefined> = [];
    const ambil = async (token: string | undefined) => {
      diminta.push(token);
      const i = token ? Number(token) : 0;
      return daftar[i];
    };
    return { ambil, diminta };
  }

  it('menemukan izin di halaman terakhir', async () => {
    const { ambil, diminta } = halaman([
      { permissions: [{ id: 'a', type: 'user', emailAddress: 'lain@mail.com' }], nextPageToken: '1' },
      { permissions: [{ id: 'b', type: 'user', emailAddress: 'lain2@mail.com' }], nextPageToken: '2' },
      { permissions: [{ id: 'c', type: 'user', emailAddress: 'Target@Mail.com' }] },
    ]);
    assert.equal(await cariIdIzin('target@mail.com', ambil), 'c');
    assert.deepEqual(diminta, [undefined, '1', '2']);
  });

  it('berhenti di halaman pertama yang memuat izinnya', async () => {
    const { ambil, diminta } = halaman([
      { permissions: [{ id: 'a', type: 'user', emailAddress: 'target@mail.com' }], nextPageToken: '1' },
      { permissions: [] },
    ]);
    assert.equal(await cariIdIzin('target@mail.com', ambil), 'a');
    assert.equal(diminta.length, 1);
  });

  it('mengembalikan null setelah seluruh halaman habis', async () => {
    const { ambil } = halaman([{ permissions: [], nextPageToken: '1' }, { permissions: null }]);
    assert.equal(await cariIdIzin('target@mail.com', ambil), null);
  });

  // Izin "anyone" atau "domain" yang kebetulan memuat alamat yang sama bukan
  // izin per-email pembeli, dan menghapusnya membuka atau menutup hal lain.
  it('mengabaikan izin yang bukan bertipe user', async () => {
    const { ambil } = halaman([{ permissions: [{ id: 'g', type: 'group', emailAddress: 'target@mail.com' }] }]);
    assert.equal(await cariIdIzin('target@mail.com', ambil), null);
  });
});

describe('izinTidakAda', () => {
  it('mengenali 404 dari googleapis', () => {
    assert.equal(izinTidakAda({ code: 404 }), true);
    assert.equal(izinTidakAda({ status: 404 }), true);
  });

  it('tidak menelan galat lain', () => {
    assert.equal(izinTidakAda({ code: 403 }), false);
    assert.equal(izinTidakAda(new Error('jaringan')), false);
    assert.equal(izinTidakAda(null), false);
  });
});
