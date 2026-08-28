import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatTanggal,
  formatTanggalPanjang,
  formatWaktuRelatif,
} from '../app/lib/tanggal.ts';
import { kategoriDariSlug, slugKategori } from '../app/lib/kategoriArtikel.ts';

describe('formatTanggalPanjang', () => {
  it('menulis nama bulan penuh dalam bahasa Indonesia', () => {
    assert.equal(formatTanggalPanjang('2026-08-28'), '28 Agustus 2026');
  });

  it('membuang angka nol di depan tanggal', () => {
    assert.equal(formatTanggalPanjang('2026-01-05'), '5 Januari 2026');
  });

  it('mengembalikan nilai apa adanya kalau formatnya tidak dikenal', () => {
    assert.equal(formatTanggalPanjang('kemarin'), 'kemarin');
  });
});

describe('formatTanggal', () => {
  it('tetap memakai singkatan bulan untuk kartu ringkas', () => {
    assert.equal(formatTanggal('2026-08-28'), '28 AGU 2026');
  });
});

describe('formatWaktuRelatif', () => {
  // Tanggal artikel dianggap tengah malam WIB, jadi pukul 12.00 WIB di hari
  // yang sama = 05:00Z berjarak 12 jam dari 2026-08-27T17:00Z.
  it('menghitung jam dari tengah malam WIB', () => {
    assert.equal(
      formatWaktuRelatif('2026-08-28', new Date('2026-08-28T05:00:00.000Z')),
      '12 jam lalu'
    );
  });

  it('memakai menit di bawah satu jam', () => {
    assert.equal(
      formatWaktuRelatif('2026-08-28', new Date('2026-08-27T17:30:00.000Z')),
      '30 menit lalu'
    );
  });

  it('memakai "baru saja" tepat saat terbit dan untuk tanggal di masa depan', () => {
    assert.equal(
      formatWaktuRelatif('2026-08-28', new Date('2026-08-27T17:00:00.000Z')),
      'baru saja'
    );
    assert.equal(
      formatWaktuRelatif('2026-09-01', new Date('2026-08-27T17:00:00.000Z')),
      'baru saja'
    );
  });

  it('naik ke hari, minggu, bulan, lalu tahun', () => {
    const acuan = new Date('2026-08-28T05:00:00.000Z');
    assert.equal(formatWaktuRelatif('2026-08-25', acuan), '3 hari lalu');
    assert.equal(formatWaktuRelatif('2026-08-10', acuan), '2 minggu lalu');
    assert.equal(formatWaktuRelatif('2026-05-28', acuan), '3 bulan lalu');
    assert.equal(formatWaktuRelatif('2024-08-28', acuan), '2 tahun lalu');
  });
});

describe('slug kategori', () => {
  it('meringkas ampersand dan spasi jadi satu tanda hubung', () => {
    assert.equal(slugKategori('SEO & AI'), 'seo-ai');
    assert.equal(slugKategori('Meta Ads & Google Ads'), 'meta-ads-google-ads');
    assert.equal(slugKategori('Bisnis & Corporate'), 'bisnis-corporate');
  });

  it('mengenali slug maupun label mentah yang diketik manual', () => {
    assert.equal(kategoriDariSlug('seo-ai'), 'SEO & AI');
    assert.equal(kategoriDariSlug('SEO & AI'), 'SEO & AI');
    assert.equal(kategoriDariSlug('news'), 'News');
  });

  it('menolak kategori di luar daftar resmi', () => {
    assert.equal(kategoriDariSlug('uncategorized'), undefined);
    assert.equal(kategoriDariSlug(undefined), undefined);
  });
});
