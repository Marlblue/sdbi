import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LINK_AFILIASI, linkAfiliasi } from '../app/lib/afiliasi.ts';
import { tanggalWib } from '../app/lib/tanggal.ts';

describe('katalog link afiliasi', () => {
  it('menyimpan tujuan sebagai URL absolut https', () => {
    // Redirect ke path relatif akan mengirim pengunjung berputar di domain
    // sendiri, bukan ke penawarannya, dan gagalnya tidak berisik.
    for (const link of LINK_AFILIASI) {
      assert.ok(
        URL.canParse(link.tujuan) && new URL(link.tujuan).protocol === 'https:',
        `${link.slug}: tujuan bukan URL https absolut`
      );
    }
  });

  it('mempertahankan query string yang membawa kode afiliasi', () => {
    // Ini yang paling mungkin hilang tanpa disadari: URL disalin ulang dari
    // browser atau dirapikan tangan, query-nya terpotong, tautannya tetap
    // berfungsi normal, dan komisinya berhenti tanpa satu pun error.
    for (const link of LINK_AFILIASI) {
      assert.ok(
        new URL(link.tujuan).searchParams.get('utm_campaign'),
        `${link.slug}: kode kampanye hilang dari tujuan`
      );
    }
  });

  it('memakai slug yang unik', () => {
    const slug = LINK_AFILIASI.map((link) => link.slug);
    assert.equal(new Set(slug).size, slug.length);
  });

  it('melempar untuk slug yang tidak terdaftar', () => {
    assert.throws(() => linkAfiliasi('belum-ada'), /tidak ada di LINK_AFILIASI/);
  });
});

describe('kunci hari pencacah klik', () => {
  it('memakai hari WIB, bukan hari UTC', () => {
    // Klik jam 8 malam WIB masih tanggal 2 di Indonesia, tapi sudah lewat
    // tengah malam UTC-nya belum: server yang jalan di UTC akan menaruhnya di
    // hari yang sama, jadi yang diuji justru batas sebaliknya di bawah.
    assert.equal(tanggalWib(Date.parse('2026-09-02T13:00:00Z')), '2026-09-02');
  });

  it('sudah berganti hari sejak tengah malam WIB', () => {
    // 17:00 UTC = 00:00 WIB keesokan harinya. Tanpa offset ini, pencacah
    // "harian" bergulir jam 07:00 pagi WIB dan angkanya tidak bisa dicocokkan
    // dengan laporan mana pun.
    assert.equal(tanggalWib(Date.parse('2026-09-02T16:59:59Z')), '2026-09-02');
    assert.equal(tanggalWib(Date.parse('2026-09-02T17:00:00Z')), '2026-09-03');
  });
});
