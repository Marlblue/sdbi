/**
 * Folder Google Drive per kelas, dipisah dari katalog di courses.ts.
 *
 * Kenapa tidak lagi jadi ruas `Course`. Katalog itu diimpor komponen klien
 * (CourseCatalog memakai `courseCategories`, yang dihitung dari seluruh array),
 * dan objek `Course` dikirim sebagai props ke komponen klien lain, jadi setiap
 * ID folder ikut tercetak di bundel JavaScript publik dan di payload RSC. Akses
 * tetap dijaga per email, tapi satu folder yang tidak sengaja di-share "anyone
 * with the link" langsung jadi produk gratis bagi siapa pun yang membuka DevTools.
 *
 * Aturannya: berkas ini hanya boleh diimpor dari kode server (route handler,
 * halaman server, app/lib yang dipakai keduanya). tests/courses.test.ts
 * memeriksa tidak ada berkas 'use client' yang mengimpornya.
 */

/**
 * ID folder (bukan URL), shared dengan setting "Restricted". Akses diberikan
 * per-email lewat grantDriveAccess() di googleDrive.ts setelah pembayaran
 * lunas: satu grant ke folder mencakup semua isi di dalamnya.
 */
export const FOLDER_DRIVE_KELAS: Readonly<Record<string, string>> = {
  // Folder Drive "50 Video Strategi Bisnis untuk Meningkatkan Penjualan di Era Digital".
  '50-video-strategi-bisnis-yoso-lukito': '1ox70XMaRTebOlU4QHbMWmJX3WBF2YY-2',
  // Folder Drive "10 E-course".
  'paket-pembuka-strategi-bisnis-yoso-lukito': '1EeyIumfFtqnhjXMNiCeyDVAOA9KDYwgS',
  // Folder Drive "Materi AI SEO Bandung".
  'materi-ai-seo-yoso-lukito': '1Ofl9Tyxf4tWFZlTkAzxnbN2B_-1X3Qu3',
  // Folder Drive "3 Ebook Praktis untuk Membangun Bisnis & Meningkatkan Penjualan".
  '3-ebook-praktis-bisnis-yoso-lukito': '1kgWo64s2ElnCpeQOCP-yCc6eUN590GrE',
  // Folder Drive "50 Formula Copywriting AI untuk Meningkatkan Penjualan".
  '50-formula-copywriting-ai-yoso-lukito': '1wVr1K9oDAMWh5YyZ5lt26PnzBenO5bSC',
};

/** ID folder Drive untuk sebuah slug, atau undefined kalau slug-nya tidak dikenal. */
export function folderDriveKelas(slug: string): string | undefined {
  return Object.hasOwn(FOLDER_DRIVE_KELAS, slug) ? FOLDER_DRIVE_KELAS[slug] : undefined;
}

/** Builds the Drive folder URL a buyer opens after being granted per-email access. */
export function getCourseDriveUrl(driveFileId: string): string {
  return `https://drive.google.com/drive/folders/${driveFileId}`;
}
