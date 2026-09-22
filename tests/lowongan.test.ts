import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  lowongan,
  lowonganBySlug,
  lowonganTerbuka,
  masihDibuka,
  type Lowongan,
} from '../app/lib/lowongan.ts';

/**
 * Daftar lowongan ada di kode, jadi tidak ada skema atau constraint yang
 * menjaganya. Yang dijaga di sini semuanya punya bentuk kegagalan yang sama:
 * halamannya tetap tayang tanpa error, dan yang salah baru ketahuan dari
 * pelamar yang bingung atau, lebih buruk, dari orang yang mengira lowongannya
 * palsu lalu berhenti melamar.
 */
describe('daftar lowongan', () => {
  it('tidak punya slug kembar', () => {
    const terlihat = new Set<string>();
    for (const item of lowongan) {
      // Slug dipakai sebagai id anchor kartu. Dua kartu dengan id yang sama
      // berarti tautan ke posisi yang kedua selalu mendarat di yang pertama.
      assert.equal(terlihat.has(item.slug), false, `slug kembar: ${item.slug}`);
      terlihat.add(item.slug);
    }
  });

  it('memakai slug yang aman sebagai id anchor', () => {
    for (const item of lowongan) {
      assert.match(item.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, `slug tidak rapi: ${item.slug}`);
    }
  });

  it('tidak memuat kartu yang kosong isinya', () => {
    for (const item of lowongan) {
      // Kartu tanpa tanggung jawab atau kualifikasi tampil sebagai kolom kosong
      // di halaman, dan lowongan yang terlihat asal-asalan adalah persis yang
      // kami minta pelamar curigai di bagian peringatan penipuan.
      assert.ok(item.ringkasan.trim(), `${item.slug}: ringkasan kosong`);
      assert.ok(item.tanggungJawab.length > 0, `${item.slug}: tanggung jawab kosong`);
      assert.ok(item.kualifikasi.length > 0, `${item.slug}: kualifikasi kosong`);
    }
  });

  it('bisa dicari per slug untuk halaman detail, termasuk yang sudah ditutup', () => {
    for (const item of lowongan) {
      assert.equal(lowonganBySlug(item.slug)?.posisi, item.posisi);
    }
    // generateStaticParams hanya membuat halaman untuk slug yang ada, jadi slug
    // lain memang seharusnya jatuh ke notFound(), bukan ke kartu mana pun.
    assert.equal(lowonganBySlug('posisi-yang-tidak-ada'), undefined);
  });

  it('memakai tanggal yang bisa dibaca formatTanggalPanjang', () => {
    for (const item of lowongan) {
      // Format lain tidak membuat halamannya error, cuma tercetak mentah
      // sebagai "2026/10/31" di tengah kalimat bahasa Indonesia.
      assert.match(item.diposting, /^\d{4}-\d{2}-\d{2}$/, `${item.slug}: tanggal posting`);
      assert.match(item.batasLamaran, /^\d{4}-\d{2}-\d{2}$/, `${item.slug}: batas lamaran`);
    }
  });

  it('tidak menutup lamaran sebelum lowongannya diposting', () => {
    for (const item of lowongan) {
      assert.ok(
        item.batasLamaran >= item.diposting,
        `${item.slug}: batas lamaran mendahului tanggal posting`,
      );
    }
  });
});

describe('masihDibuka', () => {
  const contoh: Lowongan = {
    slug: 'contoh',
    posisi: 'Contoh',
    divisi: 'Contoh',
    tipe: 'Penuh Waktu',
    lokasi: 'Jakarta',
    diposting: '2026-09-01',
    batasLamaran: '2026-10-10',
    ringkasan: 'Contoh.',
    tanggungJawab: ['Satu'],
    kualifikasi: ['Satu'],
  };

  it('masih menerima lamaran sepanjang hari terakhir, menurut jam WIB', () => {
    // Pukul 23.00 WIB pada 10 Oktober sudah 11 Oktober di UTC. Membandingkan
    // di UTC akan menutup lowongan tujuh jam lebih cepat, tepat di jam ramai
    // orang mengirim berkas.
    assert.equal(masihDibuka(contoh, new Date('2026-10-10T16:00:00Z')), true);
    assert.equal(masihDibuka(contoh, new Date('2026-10-10T00:30:00Z')), true);
  });

  it('menutup lamaran begitu hari WIB berganti', () => {
    assert.equal(masihDibuka(contoh, new Date('2026-10-10T17:00:00Z')), false);
    assert.equal(masihDibuka(contoh, new Date('2026-12-01T03:00:00Z')), false);
  });

  it('menghormati penanda ditutup walaupun batasnya belum lewat', () => {
    const terisi: Lowongan = { ...contoh, ditutup: true };
    assert.equal(masihDibuka(terisi, new Date('2026-09-22T03:00:00Z')), false);
  });
});

describe('lowonganTerbuka', () => {
  it('menyembunyikan posisi yang ditutup maupun yang lewat batas lamaran', () => {
    const sekarang = new Date('2026-09-22T03:00:00Z');
    const terbuka = lowonganTerbuka(sekarang);
    assert.equal(
      terbuka.every((item) => masihDibuka(item, sekarang)),
      true,
    );
    assert.equal(terbuka.length, lowongan.filter((item) => masihDibuka(item, sekarang)).length);
  });

  it('mengosongkan daftar setelah seluruh batas lamaran lewat', () => {
    // Bentuk kegagalan yang dijaga di sini: halaman karir yang ditinggalkan
    // setahun tetap memajang lowongan lama seolah masih menerima lamaran.
    assert.deepEqual(lowonganTerbuka(new Date('2030-01-01T00:00:00Z')), []);
  });
});
