import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gtmSudahMulai } from '../app/lib/dataLayer.ts';

describe('gtmSudahMulai', () => {
  it('benar setelah snippet GTM mendorong gtm.js', () => {
    assert.equal(gtmSudahMulai([{ 'gtm.start': 1, event: 'gtm.js' }]), true);
    assert.equal(gtmSudahMulai([{ event: 'purchase' }, { event: 'gtm.js' }]), true);
  });

  it('salah sebelum GTM dimuat atau saat dataLayer tidak berbentuk array', () => {
    for (const nilai of [undefined, null, {}, [], [{ event: 'purchase' }], [null, 'gtm.js']]) {
      assert.equal(gtmSudahMulai(nilai), false, JSON.stringify(nilai));
    }
  });
});
