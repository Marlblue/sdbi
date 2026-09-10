import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { courses, getCourseBySlug, getCourseDriveUrl } from '../app/lib/courses.ts';
import { localImageVariants } from '../app/lib/localImageVariants.ts';

/**
 * Katalog kelas ada di kode, bukan CMS, jadi tidak ada satu pun skema atau
 * constraint database yang menjaganya. Yang menjaganya cuma berkas ini.
 *
 * Semua yang diperiksa di sini punya bentuk kegagalan yang sama: tidak ada
 * error di mana pun, pembeli tetap membayar, dan yang salah baru ketahuan dari
 * keluhan satu per satu.
 */
describe('katalog courses', () => {
  it('tidak punya slug kembar', () => {
    const terlihat = new Set<string>();
    for (const course of courses) {
      // getCourseBySlug() memakai find(), jadi slug kembar berarti kelas yang
      // kedua tidak pernah bisa dibeli: checkout-nya akan membuat order dengan
      // judul dan harga milik kelas yang pertama.
      assert.equal(terlihat.has(course.slug), false, `slug kembar: ${course.slug}`);
      terlihat.add(course.slug);
    }
  });

  it('tidak memakai satu folder Drive untuk dua kelas', () => {
    const terlihat = new Map<string, string>();
    for (const course of courses) {
      const pemilik = terlihat.get(course.driveFileId);
      // Satu grant Drive membuka seluruh isi folder, jadi dua kelas yang berbagi
      // folder berarti membeli yang termurah sekaligus membuka yang termahal.
      assert.equal(
        pemilik,
        undefined,
        `${course.slug} memakai folder yang sama dengan ${pemilik}`
      );
      terlihat.set(course.driveFileId, course.slug);
    }
  });

  it('menyimpan ID folder Drive, bukan URL-nya', () => {
    for (const course of courses) {
      assert.notEqual(course.driveFileId.trim(), '', `${course.slug}: driveFileId kosong`);
      // getCourseDriveUrl() menempelkan nilai ini di belakang URL folder. Satu
      // URL utuh yang tersalin ke sini menghasilkan tautan yang 404, dan
      // grantDriveAccess() menolaknya dengan error yang tidak menyebut sebabnya.
      assert.match(
        course.driveFileId,
        /^[a-zA-Z0-9_-]{10,}$/,
        `${course.slug}: driveFileId bukan ID Drive polos`
      );
      assert.ok(getCourseDriveUrl(course.driveFileId).startsWith('https://drive.google.com/'));
    }
  });

  it('memakai harga rupiah bulat yang lebih murah dari harga coret', () => {
    for (const course of courses) {
      // Midtrans menerima gross_amount rupiah bulat, dan isExpectedAmount()
      // membandingkannya persis dengan angka ini. Pecahan di sini berarti
      // notifikasi yang sah selamanya dibaca sebagai nominal tidak cocok, dan
      // pembelinya menggantung di 'pending' tanpa akses.
      assert.ok(Number.isSafeInteger(course.price), `${course.slug}: price bukan bilangan bulat`);
      assert.ok(course.price > 0, `${course.slug}: price harus positif`);
      assert.ok(
        Number.isSafeInteger(course.originalPrice) && course.originalPrice >= course.price,
        `${course.slug}: originalPrice harus bilangan bulat dan tidak lebih murah dari price`
      );
    }
  });

  /**
   * Gambar yang belum punya varian dikirim ke browser dalam ukuran aslinya,
   * tanpa satu pun error. Ini jebakan yang ditulis di README dan CLAUDE.md, dan
   * satu-satunya cara ia ketahuan sebelum sampai pengunjung.
   */
  it('punya gambar sampul yang ada di disk dan sudah dibuatkan varian', () => {
    for (const course of courses) {
      assert.ok(course.image.startsWith('/'), `${course.slug}: image harus path /public`);
      assert.ok(
        existsSync(new URL(`../public${course.image}`, import.meta.url)),
        `${course.slug}: ${course.image} tidak ada di public/`
      );
      assert.ok(
        course.image in localImageVariants,
        `${course.slug}: ${course.image} belum punya varian, jalankan "pnpm images:variants"`
      );
    }
  });

  /**
   * /api/diag/config memakai slug ini untuk menguji kredensial Drive dengan
   * memanggil files.get() pada foldernya. Kalau slug-nya hilang dari katalog,
   * yang dikirim adalah fileId string kosong: pemeriksaannya tetap jalan, tetap
   * merah, dan pesannya menuduh kredensial yang sebenarnya baik-baik saja.
   */
  it('masih memuat slug yang dipakai pemeriksaan Drive di /api/diag/config', () => {
    assert.ok(getCourseBySlug('3-ebook-praktis-bisnis-yoso-lukito'));
  });
});
