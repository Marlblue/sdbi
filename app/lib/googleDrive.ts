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
 * Invites `email` as a viewer on the given Drive file or folder. Grant is
 * per-email (not "anyone with the link"), so it only works while the target
 * account is signed in as that exact email. If `fileOrFolderId` is a folder,
 * the viewer gets access to everything currently inside it (and anything
 * added later), so one grant covers a whole multi-module course.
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
 * Removes `email`'s permission on the given Drive file or folder.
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
 * Sets the "viewers and commenters can't download, print, or copy" toggle
 * (Drive UI: share dialog -> gear icon) via API, equivalent to
 * `copyRequiresWriterPermission: true` on the file/folder resource. Run this
 * once per file/folder after upload; it is not part of the per-permission
 * grant/revoke calls above. See setup notes for why this must be set here
 * and can't be done through drive.permissions.*.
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
