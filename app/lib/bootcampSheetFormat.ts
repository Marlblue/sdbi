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
const PEMBATAL = /\b(belum|blm|belom|belm|tidak|tdk|bukan|batal|gagal)\b/;

/**
 * Yang dianggap lunas. Sengaja longgar soal bentuk positifnya, karena sel ini
 * diisi tangan, tapi bentuk negatifnya ditolak lebih dulu: longgar tidak boleh
 * berarti membaca "Belum Lunas" sebagai sudah bayar.
 */
export function isPaidValue(value: string): boolean {
  const status = value.replace(/\s+/g, ' ').trim().toLowerCase();
  if (PEMBATAL.test(status)) return false;
  return status.includes('sudah bayar') || status.includes('lunas');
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
