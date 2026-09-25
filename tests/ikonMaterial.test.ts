import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { IKON_MATERIAL, URL_FONT_IKON } from '../app/lib/ikonMaterial.ts';

/**
 * Font ikon hanya memuat nama yang ada di IKON_MATERIAL. Ikon yang tidak
 * tercantum tidak memicu error apa pun: ia tampil sebagai kata mentah di
 * halaman peserta. Test ini satu-satunya yang akan menyadarinya.
 */

function berkasKode(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return berkasKode(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

function ikonDipakai(): Map<string, string> {
  const dipakai = new Map<string, string>();
  for (const berkas of berkasKode('app')) {
    const isi = readFileSync(berkas, 'utf8');
    const pakaiKelas = isi.includes('material-symbols-outlined');
    // Nama yang ditulis langsung di dalam span ikon.
    if (pakaiKelas) {
      for (const m of isi.matchAll(/material-symbols-outlined[^>]*>\s*([a-z][a-z0-9_]*)\s*</g)) {
        dipakai.set(m[1], berkas);
      }
    }
    // Nama yang disimpan di data lalu dirender lewat `{x.icon}`. Hanya
    // dicari di berkas yang merender ikon dan di app/lib (asal data seperti
    // BOOTCAMP_EVENT.benefits), karena Footer memakai `icon:` untuk hal lain.
    if (pakaiKelas || berkas.startsWith(join('app', 'lib'))) {
      for (const m of isi.matchAll(/\bicon: ?['"]([a-z][a-z0-9_]*)['"]/g)) {
        dipakai.set(m[1], berkas);
      }
    }
  }
  return dipakai;
}

describe('IKON_MATERIAL', () => {
  it('memuat setiap ikon yang dipakai kode', () => {
    const daftar = new Set<string>(IKON_MATERIAL);
    const hilang = [...ikonDipakai()].filter(([nama]) => !daftar.has(nama));
    assert.deepEqual(hilang, [], 'tambahkan ke app/lib/ikonMaterial.ts');
  });

  it('tidak menyimpan ikon yang sudah tidak dipakai', () => {
    const dipakai = ikonDipakai();
    assert.deepEqual(IKON_MATERIAL.filter((n) => !dipakai.has(n)), []);
  });

  it('tidak punya nama ganda', () => {
    assert.equal(new Set(IKON_MATERIAL).size, IKON_MATERIAL.length);
  });

  it('mengirim icon_names urut abjad, atau Google membalas 400', () => {
    const nama = new URL(URL_FONT_IKON).searchParams.get('icon_names')!.split(',');
    assert.deepEqual(nama, [...nama].sort());
    assert.equal(nama.length, IKON_MATERIAL.length);
  });
});
