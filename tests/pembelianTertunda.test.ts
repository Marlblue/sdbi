import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bacaPembelianTertunda } from '../app/lib/pembelianTertunda.ts';

describe('bacaPembelianTertunda', () => {
  it('mengembalikan penanda untuk kelas yang sama', () => {
    const raw = JSON.stringify({ slug: 'kelas-a', id: 'abc' });
    assert.deepEqual(bacaPembelianTertunda(raw, 'kelas-a'), { slug: 'kelas-a', id: 'abc' });
  });

  it('mengabaikan penanda milik kelas lain', () => {
    const raw = JSON.stringify({ slug: 'kelas-b', id: 'abc' });
    assert.equal(bacaPembelianTertunda(raw, 'kelas-a'), null);
  });

  it('mengabaikan penanda kosong, rusak, atau berbentuk salah', () => {
    for (const raw of [null, '', '{', 'null', '[]', JSON.stringify({ slug: 'kelas-a' }), JSON.stringify({ slug: 'kelas-a', id: '' })]) {
      assert.equal(bacaPembelianTertunda(raw, 'kelas-a'), null, String(raw));
    }
  });
});
