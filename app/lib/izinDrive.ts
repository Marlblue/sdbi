/**
 * Pencarian izin Drive milik satu email di sebuah folder.
 *
 * Dipisahkan dari googleDrive.ts supaya bebas googleapis dan bisa diuji. Aturan
 * paginasinya pernah salah sekali: versi tanpa paginasi berhenti di halaman
 * pertama begitu folder punya lebih dari 100 izin, pulang seolah tidak ada yang
 * perlu dicabut, lalu cron menandai order itu sudah dicabut. Kegagalannya
 * permanen dan senyap, jadi aturannya dijaga uji, bukan cuma komentar.
 */

export interface IzinDrive {
  id?: string | null;
  type?: string | null;
  emailAddress?: string | null;
}

export interface HalamanIzin {
  permissions?: IzinDrive[] | null;
  nextPageToken?: string | null;
}

/**
 * Id izin bertipe `user` milik `email` (tanpa membedakan huruf besar-kecil),
 * atau null kalau sampai halaman terakhir tidak ada.
 */
export async function cariIdIzin(
  email: string,
  ambilHalaman: (pageToken: string | undefined) => Promise<HalamanIzin>
): Promise<string | null> {
  const target = email.trim().toLowerCase();
  let pageToken: string | undefined;

  do {
    const halaman = await ambilHalaman(pageToken);
    const cocok = halaman.permissions?.find(
      (izin) => izin.type === 'user' && izin.emailAddress?.toLowerCase() === target
    );
    if (cocok?.id) return cocok.id;
    pageToken = halaman.nextPageToken ?? undefined;
  } while (pageToken);

  return null;
}

/**
 * Apakah galat dari Drive berarti izinnya memang sudah tidak ada.
 *
 * Dipakai saat menghapus lewat id yang tersimpan: izin yang sudah dicabut
 * tangan dari UI Drive menjawab 404, dan itu hasil yang sama dengan pencabutan
 * yang berhasil, bukan kegagalan yang perlu dicatat.
 */
export function izinTidakAda(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const galat = err as { code?: unknown; status?: unknown };
  return galat.code === 404 || galat.status === 404;
}
