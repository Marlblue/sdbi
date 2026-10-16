import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { rapikanTautanInternal } from '../app/lib/tautanInternal.ts';

describe('rapikanTautanInternal', () => {
  it('www, http, dan garis miring di ujung jadi path relatif', () => {
    assert.equal(rapikanTautanInternal('https://www.sekolahdigitalbisnis.com/proses-membangun-brand-baru/'), '/proses-membangun-brand-baru');
    assert.equal(rapikanTautanInternal('http://www.sekolahdigitalbisnis.com'), '/');
    assert.equal(rapikanTautanInternal('https://sekolahdigitalbisnis.com/ceo/'), '/ceo');
  });

  it('query dan hash ikut terbawa', () => {
    assert.equal(rapikanTautanInternal('https://www.sekolahdigitalbisnis.com/#beranda'), '/#beranda');
    assert.equal(rapikanTautanInternal('https://sekolahdigitalbisnis.com/blog?tag=SEO'), '/blog?tag=SEO');
  });

  it('alamat Studio jadi alamat artikelnya', () => {
    assert.equal(
      rapikanTautanInternal('https://www.sekolahdigitalbisnis.com/studio/structure/article;article-menjaga-founder-mentality'),
      '/menjaga-founder-mentality'
    );
  });

  it('arsip bulanan WordPress jadi daftar artikel', () => {
    assert.equal(rapikanTautanInternal('https://sekolahdigitalbisnis.com/2026/01/'), '/blog');
  });

  it('tautan lain dibiarkan', () => {
    for (const href of ['https://wa.me/628123', 'https://evil.com/sekolahdigitalbisnis.com', '/blog', 'mailto:a@b.c', 'bukan url']) {
      assert.equal(rapikanTautanInternal(href), href);
    }
  });
});
