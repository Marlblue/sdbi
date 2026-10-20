import { google } from 'googleapis';
import { bacaKunciServiceAccount, DRIVE_SCOPES } from './googleAuth';
import { cariIdIzin, izinTidakAda } from './izinDrive';

let drive: ReturnType<typeof google.drive> | null = null;

function getDrive() {
  if (drive) return drive;
  const auth = new google.auth.GoogleAuth({
    credentials: bacaKunciServiceAccount(),
    scopes: DRIVE_SCOPES,
  });
  drive = google.drive({ version: 'v3', auth });
  return drive;
}

/**
 * Mengundang `email` sebagai viewer di berkas atau folder Drive. Izinnya per email (bukan
 * "siapa pun yang punya tautan"), jadi hanya berlaku saat masuk dengan email itu. Untuk
 * folder, viewer mendapat semua isinya (termasuk yang ditambah nanti), jadi satu izin cukup
 * untuk seluruh kelas.
 *
 * Mengembalikan id izinnya supaya pencabutan nanti bisa menghapusnya langsung
 * (lihat revokeDriveAccess). Drive mengembalikan izin yang sudah ada kalau
 * email itu sudah punya akses, jadi memanggil ini berulang aman.
 */
export async function grantDriveAccess(fileOrFolderId: string, email: string): Promise<string | null> {
  const client = getDrive();
  const { data } = await client.permissions.create({
    fileId: fileOrFolderId,
    sendNotificationEmail: true,
    fields: 'id',
    requestBody: {
      type: 'user',
      role: 'reader',
      emailAddress: email,
    },
  });
  return data.id ?? null;
}

/**
 * Mencabut izin `email` di berkas atau folder Drive.
 *
 * Kalau id izin dari saat grant tersimpan, izin itu dihapus langsung. Tanpa id
 * (order dari sebelum migration 0009, atau grant yang id-nya gagal dicatat),
 * daftar izin folder ditelusuri sampai halaman terakhir. Penelusuran itu tumbuh
 * satu halaman per 100 pembeli seumur hidup folder, dan dikerjakan sekali per
 * order kedaluwarsa, jadi jalur id langsung inilah yang membuat cron harian
 * tetap pendek.
 */
export async function revokeDriveAccess(
  fileOrFolderId: string,
  email: string,
  permissionId?: string | null
): Promise<void> {
  const client = getDrive();

  if (permissionId) {
    try {
      await client.permissions.delete({ fileId: fileOrFolderId, permissionId });
      return;
    } catch (err) {
      // Izin yang sudah dicabut tangan dari UI Drive menjawab 404. Masih
      // ditelusuri lewat email di bawah, karena grant ulang bisa saja membuat
      // izin baru dengan id lain untuk email yang sama.
      if (!izinTidakAda(err)) throw err;
    }
  }

  const id = await cariIdIzin(email, async (pageToken) => {
    const { data } = await client.permissions.list({
      fileId: fileOrFolderId,
      fields: 'nextPageToken, permissions(id, emailAddress, type)',
      pageSize: 100,
      pageToken,
    });
    return data;
  });
  if (id) {
    await client.permissions.delete({ fileId: fileOrFolderId, permissionId: id });
  }
}

/**
 * Menyalakan "viewer dan commenter tidak bisa mengunduh, mencetak, atau menyalin" (di UI
 * Drive: dialog bagikan > ikon roda gigi), sama dengan `copyRequiresWriterPermission: true`.
 * Dijalankan sekali per berkas/folder setelah diunggah; bukan bagian dari grant/revoke di
 * atas, dan tidak bisa lewat drive.permissions.*.
 */
export async function disableViewerDownloads(fileOrFolderId: string): Promise<void> {
  const client = getDrive();
  await client.files.update({
    fileId: fileOrFolderId,
    requestBody: {
      copyRequiresWriterPermission: true,
      writersCanShare: false,
    },
  });
}
