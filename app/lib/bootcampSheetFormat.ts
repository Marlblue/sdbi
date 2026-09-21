/**
 * Pengubahan bentuk nilai spreadsheet bootcamp: penamaan kolom, pembacaan
 * status bayar, dan stempel waktu.
 *
 * Dipisahkan dari bootcampSheet.ts supaya bebas dari `googleapis` dan bisa
 * diuji langsung, pola yang sama seperti midtransWebhook.ts dan orderExpiry.ts.
 * Semua yang ada di sini murni: yang menyentuh Google tetap di berkas sebelah.
 */

/** 0 -> 'A', 25 -> 'Z', 26 -> 'AA'. */
export function columnLetter(index: number): string {
  let letter = '';
  let n = index;
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

/**
 * Judul kolom disamakan sebelum dicocokkan: admin mengetiknya dengan huruf
 * besar-kecil campur, spasi ganda, dan baris kedua di dalam sel yang sama.
 */
export function normalizeHeader(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Kata yang membatalkan sel ini, diperiksa SEBELUM bentuk positifnya.
 *
 * "lunas" adalah sub-string dari "belum lunas", dan sebelum ini pencarian
 * sub-string polos membaca sel itu sebagai sudah bayar. Akibatnya bukan cuma
 * angka di layar admin: `paid` menerbitkan kode tiket, meloloskan orangnya di
 * meja registrasi, dan ikut menerbitkan sertifikat atas dasar 'lunas'.
 *
 * Dibatasi pada batas kata (`\b`) supaya tidak ada nama atau keterangan yang
 * kebetulan memuat rangkaian huruf yang sama ikut membatalkan barisnya.
 */
const PEMBATAL =
  /\b(belum|blm|belom|belm|tidak|tdk|bukan|batal|gagal|dp|menunggu|sisa|cicil|cicilan|sebagian|refund)\b/;

/**
 * "lunas" sebagai kata utuh, bukan sub-string.
 *
 * Pencarian sub-string membaca "menunggu pelunasan" dan "DP, pelunasan H-1"
 * sebagai sudah bayar, karena keduanya memuat "lunas" di tengah kata dan tidak
 * satu pun memuat kata pembatal di atas. Kata pembatalnya juga ditambah dengan
 * bentuk yang memang dipakai untuk pembayaran belum penuh (DP, sisa, cicilan).
 */
const KATA_LUNAS = /\blunas\b/;

/**
 * Yang dianggap lunas. Sengaja longgar soal bentuk positifnya, karena sel ini
 * diisi tangan, tapi bentuk negatifnya ditolak lebih dulu: longgar tidak boleh
 * berarti membaca "Belum Lunas" sebagai sudah bayar.
 */
export function isPaidValue(value: string): boolean {
  const status = value.replace(/\s+/g, ' ').trim().toLowerCase();
  if (PEMBATAL.test(status)) return false;
  return status.includes('sudah bayar') || KATA_LUNAS.test(status);
}

/** Isi sel nomor WhatsApp tanpa awalan kutip yang ditulis webhook pendaftaran. */
export function bersihkanWhatsapp(value: string): string {
  return value.trim().replace(/^'/, '');
}

/**
 * Apakah baris yang sekarang ada di sebuah nomor baris masih orang yang sama
 * dengan yang dibaca sebelumnya.
 *
 * Setiap tulisan ke sheet dialamatkan lewat nomor baris hasil pembacaan
 * sebelumnya, dan panitia bebas mengurutkan atau menghapus baris kapan saja.
 * Satu potongan blast menahan nomor baris itu beberapa detik sambil mengirim
 * pesan; baris yang bergeser di jendela itu membuat stempel "Terkirim" mendarat
 * di peserta lain, dan peserta yang belum menerima tidak pernah masuk antrean
 * kirim ulang. Nama dan nomor WhatsApp dibandingkan bersama karena nama saja
 * bisa kembar.
 */
export function identitasMasihSama(
  harapan: { nama: string; whatsapp: string },
  sekarang: { nama: string; whatsapp: string }
): boolean {
  return (
    harapan.nama.trim() === sekarang.nama.trim() &&
    bersihkanWhatsapp(harapan.whatsapp) === bersihkanWhatsapp(sekarang.whatsapp)
  );
}

/**
 * Indeks kolom untuk setiap judul yang diminta: kolom yang sudah berjudul sama
 * dipakai ulang, sisanya diberi kolom bebas berikutnya.
 *
 * Kolom bebas adalah kolom yang judulnya kosong DAN tidak ada satu pun baris
 * data yang mengisinya. Isi barisnya ikut diperiksa, bukan cuma judulnya, karena
 * sheet ini punya kolom tak berjudul yang dipakai tim untuk catatan lepas
 * ("belm bayar", "nomor tidak dapat di hubungi"). Versi pertama hanya melihat
 * baris 1, lalu memasang judul "Kode Tiket"/"Waktu Check-in" tepat di atas
 * catatan-catatan itu, membuat sistem membaca sebuah catatan sebagai kode tiket
 * yang sudah terbit, dan sebuah keterangan sebagai bukti orangnya sudah check-in.
 *
 * `columns` berisi judul ternormalisasi -> indeks. Murni: tidak mengubah apa pun.
 */
export function pilihKolom(
  columns: ReadonlyMap<string, number>,
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
  wanted: readonly string[]
): { resolved: number[]; toCreate: Array<{ title: string; index: number }> } {
  const isColumnEmpty = (index: number) =>
    rows.every((row) => String(row[index] ?? '').trim() === '');

  const taken = new Set(columns.values());
  const resolved: number[] = [];
  const toCreate: Array<{ title: string; index: number }> = [];
  let candidate = 0;

  for (const title of wanted) {
    const existing = columns.get(normalizeHeader(title));
    if (existing !== undefined) {
      resolved.push(existing);
      continue;
    }
    while (taken.has(candidate) || !isColumnEmpty(candidate)) candidate += 1;
    taken.add(candidate);
    toCreate.push({ title, index: candidate });
    resolved.push(candidate);
  }

  return { resolved, toCreate };
}

/**
 * Berapa kolom kosong yang harus ditambahkan di kanan tab supaya alamat
 * `kolomTerakhir` (0-based) masih di dalam gridnya.
 *
 * Sheets MENOLAK tulisan ke alamat di luar grid ("exceeds grid limits"), bukan
 * melebarkan tabnya sendiri seperti yang dilakukan append. Tab pendaftar
 * bootcamp datang dengan 27 kolom dan 26 di antaranya sudah terpakai, jadi tiga
 * kolom klaim hadiah cuma kebagian satu alamat yang sah. Ketiganya ditulis
 * dalam satu batchUpdate, jadi satu alamat di luar grid menggagalkan seluruh
 * permintaan, dan setiap penukaran hadiah berhenti di situ.
 */
export function kekuranganKolom(lebarGrid: number, kolomTerakhir: number): number {
  return Math.max(0, kolomTerakhir + 1 - lebarGrid);
}

/**
 * Menerima ID polos maupun URL spreadsheet yang ditempel apa adanya.
 *
 * Nilai ini disalin manusia dari address bar ke .env.local dan sekali lagi ke
 * panel env cPanel, dan yang tersalin nyaris selalu kelebihan ekor
 * `/edit?hl=id&gid=…`. Google membalas ID begitu dengan 404, yang di layar
 * terbaca sama persis seperti "sheet-nya memang tidak ada", bukan "ada yang
 * kelebihan tersalin".
 */
export function parseSheetId(raw: string): string {
  const value = raw.trim();
  const fromUrl = value.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (fromUrl) return fromUrl[1];
  // Ditempel tanpa awalan domain tapi masih berekor: "1r3q…/edit?gid=0".
  return value.split('/')[0].split('?')[0];
}

/**
 * Stempel check-in ("25/08/2026 09.14.03") jadi kunci urut yang bisa
 * dibandingkan apa adanya.
 *
 * Dibalik ke tahun-bulan-tanggal karena bentuk aslinya mengurut tanggal 09 di
 * atas tanggal 25 kalau langsung diadu sebagai teks, dan yang diurutkan dengan
 * ini adalah daftar "hadir terbaru" di layar panitia.
 *
 * Duduk di sini, bukan di dalam route check-in seperti sebelumnya, karena
 * bentuk teksnya datang dari formatJakarta() di berkas yang sama: keduanya
 * harus berubah bersamaan, dan versi yang tertanam di route tidak bisa diuji
 * sama sekali.
 */
export function urutanCheckin(value: string): string {
  const [tanggal, jam = ''] = value.split(' ');
  const [d, m, y] = (tanggal ?? '').split('/');
  if (!y || !m || !d) return '';
  const [jj = '00', mm = '00', dd = '00'] = jam.split('.');
  return `${y}${m}${d}${jj}${mm}${dd}`;
}

/**
 * Stempel waktu WIB dalam bentuk teks. Ditulis sebagai teks, bukan tanggal asli,
 * supaya tampilannya di sheet tidak bergantung pada zona waktu spreadsheet dan
 * tidak berubah kalau kolomnya kena format lain.
 */
export function formatJakarta(date: Date, withSeconds = false): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' as const } : {}),
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const time = `${get('hour')}.${get('minute')}${withSeconds ? `.${get('second')}` : ''}`;
  return `${get('day')}/${get('month')}/${get('year')} ${time}`;
}
