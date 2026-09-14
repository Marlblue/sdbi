import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { courses, getCourseBySlug } from '../app/lib/courses.ts';
import { FOLDER_DRIVE_KELAS, folderDriveKelas, getCourseDriveUrl } from '../app/lib/courseDrive.ts';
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

  it('punya folder Drive untuk setiap kelas, dan tidak ada folder untuk slug yang tidak ada', () => {
    // Kelas tanpa folder tetap bisa dibeli, lalu pengirimannya gagal di
    // failed_grants untuk setiap pembeli. Folder untuk slug yang tidak ada
    // biasanya slug yang diganti di courses.ts tapi lupa diganti di sini.
    for (const course of courses) {
      assert.ok(folderDriveKelas(course.slug), `${course.slug}: belum ada folder di courseDrive.ts`);
    }
    for (const slug of Object.keys(FOLDER_DRIVE_KELAS)) {
      assert.ok(getCourseBySlug(slug), `courseDrive.ts menyebut slug yang tidak ada di katalog: ${slug}`);
    }
  });

  it('tidak menjawab slug yang kebetulan nama properti bawaan objek', () => {
    assert.equal(folderDriveKelas('constructor'), undefined);
    assert.equal(folderDriveKelas('__proto__'), undefined);
  });

  it('tidak memakai satu folder Drive untuk dua kelas', () => {
    const terlihat = new Map<string, string>();
    for (const [slug, folder] of Object.entries(FOLDER_DRIVE_KELAS)) {
      const pemilik = terlihat.get(folder);
      // Satu grant Drive membuka seluruh isi folder, jadi dua kelas yang berbagi
      // folder berarti membeli yang termurah sekaligus membuka yang termahal.
      assert.equal(pemilik, undefined, `${slug} memakai folder yang sama dengan ${pemilik}`);
      terlihat.set(folder, slug);
    }
  });

  it('menyimpan ID folder Drive, bukan URL-nya', () => {
    for (const [slug, folder] of Object.entries(FOLDER_DRIVE_KELAS)) {
      // getCourseDriveUrl() menempelkan nilai ini di belakang URL folder. Satu
      // URL utuh yang tersalin ke sini menghasilkan tautan yang 404, dan
      // grantDriveAccess() menolaknya dengan error yang tidak menyebut sebabnya.
      assert.match(folder, /^[a-zA-Z0-9_-]{10,}$/, `${slug}: bukan ID Drive polos`);
      assert.ok(getCourseDriveUrl(folder).startsWith('https://drive.google.com/'));
    }
  });

  it('tidak membawa ID folder Drive di objek katalog yang ikut terbundel ke browser', () => {
    for (const course of courses) {
      assert.equal('driveFileId' in course, false, `${course.slug}: driveFileId kembali ke katalog`);
    }
  });

  it('tidak diimpor dari komponen klien', () => {
    // Satu impor dari berkas 'use client' sudah cukup untuk mencetak seluruh
    // ID folder ke bundel JavaScript publik lagi.
    const berkas: string[] = [];
    const telusuri = (dir: string) => {
      for (const nama of readdirSync(dir)) {
        const jalur = join(dir, nama);
        if (statSync(jalur).isDirectory()) telusuri(jalur);
        else if (/\.(ts|tsx)$/.test(nama)) berkas.push(jalur);
      }
    };
    telusuri(fileURLToPath(new URL('../app/', import.meta.url)));
    assert.ok(berkas.length > 50, 'penelusuran app/ tidak menemukan berkas, test ini tidak memeriksa apa pun');
    const pelanggar = berkas.filter((jalur) => {
      const isi = readFileSync(jalur, 'utf8');
      return /^\s*['"]use client['"]/m.test(isi) && /courseDrive/.test(isi);
    });
    assert.deepEqual(pelanggar, []);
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
