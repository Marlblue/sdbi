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

/** Yang dianggap lunas. Sengaja longgar: sel ini diisi tangan. */
export function isPaidValue(value: string): boolean {
  const status = value.replace(/\s+/g, ' ').trim().toLowerCase();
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
