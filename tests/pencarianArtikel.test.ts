import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { catatKiriman, terimaUrl } from '../app/lib/pencarianArtikel.ts';

describe('pencarian artikel tahan balapan', () => {
  it('hasil pencarian sendiri yang datang belakangan tidak menimpa ketikan', () => {
    // Pengunjung mengetik "bis", diam, lalu lanjut. Dua pencarian berangkat.
    let tertunda = catatKiriman([], 'bis');
    tertunda = catatKiriman(tertunda, 'bisnis digital');
    // Balasan "bis" tiba duluan: bukan dari luar, catatan dipertahankan.
    const a = terimaUrl(tertunda, 'bis');
    assert.equal(a.ikuti, false);
    // Balasan terakhir tiba: catatan dikosongkan.
    const b = terimaUrl(a.tertunda, 'bisnis digital');
    assert.deepEqual(b, { ikuti: false, tertunda: [] });
  });

  it('navigasi dari luar diikuti, walaupun kata kuncinya pernah dikirim sebelumnya', () => {
    // Hapus (kirim ""), lalu ketik lagi; keduanya sudah terbalas.
    let t = terimaUrl(catatKiriman([], ''), '').tertunda;
    t = terimaUrl(catatKiriman(t, 'zzzz'), 'zzzz').tertunda;
    // Tautan "Semua artikel" mengosongkan ?q=: harus diikuti.
    assert.deepEqual(terimaUrl(t, ''), { ikuti: true, tertunda: [] });
  });

  it('tanpa kiriman tertunda, setiap perubahan URL berasal dari luar', () => {
    assert.equal(terimaUrl([], 'marketing').ikuti, true);
  });

  it('spasi di tepi tidak membedakan kata kunci', () => {
    assert.equal(terimaUrl(catatKiriman([], ' bisnis '), 'bisnis').ikuti, false);
  });

  it('catatannya terbatas dan tidak menyimpan dobel', () => {
    let t: string[] = [];
    for (let i = 0; i < 25; i++) t = catatKiriman(t, `k${i}`);
    t = catatKiriman(t, 'k24');
    assert.equal(t.length, 10);
    assert.equal(t.filter((x) => x === 'k24').length, 1);
  });
});
