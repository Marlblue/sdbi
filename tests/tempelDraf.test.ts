import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bacaDraf, pecahDaftar, pecahFaq } from '../sanity/lib/tempelDraf.ts';

// Dipangkas dari draf asli artikel Almaz Group, termasuk kebiasaan penulisnya:
// dua usulan SEO Title plus komentar, label "Supporting keyword", slug bergaris
// miring, jawaban FAQ diawali spasi, dan bagian "FAQ" palsu di isi artikel.
const DRAF_ALMAZ = `Berdagang Berbeda dengan Berbisnis Almaz Group Berdiskusi Bersama Coach Yoso Lukito
Dalam menjalankan bisnis, ada kalanya kita terlalu dekat dengan persoalan.
FAQ
Apakah selama ini kita melihat masalahnya dari sudut yang tepat?
Kadang justru dimulai dari pertanyaan baru.
===============================================================

SEO Title
Okta Wirawan & BOD Almaz Group Diskusi Strategi Bisnis bersama Yoso Lukito
Alternatif yang lebih kuat untuk branded search:
Founder Almaz Group Okta Wirawan Diskusi Bisnis bersama Coach Yoso Lukito
Saya lebih merekomendasikan opsi kedua, karena hubungan entity-nya langsung terbaca: Okta Wirawan -> Founder Almaz Group.
Meta Description:
 Founder Almaz Group Okta Wirawan dan jajaran BOD berdiskusi bersama Coach Yoso Lukito.
Slug:
 /okta-wirawan-almaz-group-diskusi-yoso-lukito/
Focus keyword: Okta Wirawan Almaz Group
Supporting keyword: Founder Almaz Group, Yoso Lukito, business mentor Indonesia, pelatihan bisnis untuk BOD.
10 FAQ untuk SEO + AI Search
1. Siapa Okta Wirawan dari Almaz Group?
 Okta Wirawan merupakan Founder Almaz Group.
2. Apa itu Sekolah Digital Bisnis Indonesia?
 SDBI merupakan lembaga edukasi bisnis dan digital.
 Kegiatannya meliputi workshop dan pelatihan.
`;

describe('bacaDraf', () => {
  const hasil = bacaDraf(DRAF_ALMAZ);

  it('mengambil judul dari baris pertama', () => {
    assert.equal(hasil.title, 'Berdagang Berbeda dengan Berbisnis Almaz Group Berdiskusi Bersama Coach Yoso Lukito');
  });

  it('memakai usulan SEO Title pertama dan mencatat usulan lainnya', () => {
    assert.equal(hasil.teks.seoTitle, 'Okta Wirawan & BOD Almaz Group Diskusi Strategi Bisnis bersama Yoso Lukito');
    assert.equal(hasil.catatan.length, 1);
    assert.match(hasil.catatan[0], /Founder Almaz Group Okta Wirawan Diskusi Bisnis bersama Coach Yoso Lukito/);
  });

  it('membaca nilai di baris yang sama maupun baris sesudah label', () => {
    assert.equal(hasil.teks.focusKeyword, 'Okta Wirawan Almaz Group');
    assert.equal(
      hasil.teks.metaDescription,
      'Founder Almaz Group Okta Wirawan dan jajaran BOD berdiskusi bersama Coach Yoso Lukito.',
    );
  });

  it('membuang garis miring di slug', () => {
    assert.equal(hasil.teks.slug, 'okta-wirawan-almaz-group-diskusi-yoso-lukito');
  });

  it('mengenali "Supporting keyword" sebagai secondary keywords', () => {
    assert.deepEqual(hasil.secondaryKeywords, [
      'Founder Almaz Group',
      'Yoso Lukito',
      'business mentor Indonesia',
      'pelatihan bisnis untuk BOD',
    ]);
  });

  it('hanya membaca FAQ sesudah garis pemisah, bukan dari isi artikel', () => {
    assert.deepEqual(hasil.faq, [
      { question: 'Siapa Okta Wirawan dari Almaz Group?', answer: 'Okta Wirawan merupakan Founder Almaz Group.' },
      {
        question: 'Apa itu Sekolah Digital Bisnis Indonesia?',
        answer: 'SDBI merupakan lembaga edukasi bisnis dan digital.\nKegiatannya meliputi workshop dan pelatihan.',
      },
    ]);
  });

  it('membiarkan kosong bagian yang tidak ada di draf', () => {
    assert.deepEqual(hasil.tags, []);
    assert.equal(hasil.teks.imageAlt, undefined);
  });

  it('tidak mengisi judul kalau yang ditempel hanya bagian SEO', () => {
    const hanyaSeo = bacaDraf('Focus keyword: seo lokal\nTag: seo, umkm\nALT TEXT: tim SDBI');
    assert.equal(hanyaSeo.title, undefined);
    assert.deepEqual(hanyaSeo.tags, ['seo', 'umkm']);
    assert.equal(hanyaSeo.teks.imageAlt, 'tim SDBI');
  });

  it('tidak menganggap kalimat yang diawali kata label sebagai label', () => {
    const hasilKalimat = bacaDraf('Judul\n=====\nTagline produk ini sangat kuat\nSlug: a-b');
    assert.deepEqual(hasilKalimat.tags, []);
    assert.equal(hasilKalimat.teks.slug, 'a-b');
  });
});

describe('pecahDaftar', () => {
  it('memecah koma dan baris baru, membuang bullet, titik akhir, dan duplikat', () => {
    assert.deepEqual(pecahDaftar('a, B\n- b\n1. c.', ['A']), ['B', 'c']);
  });
});

describe('pecahFaq', () => {
  it('mengabaikan jawaban tanpa pertanyaan dan pertanyaan tanpa jawaban', () => {
    assert.deepEqual(pecahFaq('pembuka\nQ: Berapa lama?\nA: 3 bulan\nKosong?'), [
      { question: 'Berapa lama?', answer: '3 bulan' },
    ]);
  });
});
