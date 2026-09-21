import { google, type sheets_v4 } from 'googleapis';
import { buatAntrean } from './antrean';
import { putuskanCheckIn, putuskanKlaim, stempelDirebut } from './bootcampKeputusan';
import { generateTicketCode } from './bootcampTicket';
import {
  bersihkanWhatsapp,
  columnLetter,
  formatJakarta,
  identitasMasihSama,
  isPaidValue,
  kekuranganKolom,
  normalizeHeader,
  parseSheetId,
  pilihKolom,
} from './bootcampSheetFormat';
import { bacaKunciServiceAccount } from './googleAuth';
import {
  formatCertificateNumber,
  generateCertificateCode,
  parseCertificateSequence,
} from './bootcampCertificate';

/**
 * Akses langsung ke spreadsheet pendaftar bootcamp lewat Sheets API.
 *
 * Kenapa tidak lewat Apps Script seperti pendaftarannya: webhook itu jalur satu
 * arah untuk menulis pendaftar baru, sedangkan status pembayaran justru diisi
 * manusia di sheet setelahnya. Penerbitan tiket, halaman tiket, dan check-in
 * semuanya perlu MEMBACA kondisi terkini sheet itu, jadi sheet-nya diperlakukan
 * sebagai sumber kebenaran dan dibaca apa adanya, bukan disalin ke database
 * kedua yang langsung basi begitu admin mengedit satu sel.
 *
 * Syarat pakai: spreadsheet di-share sebagai Editor ke `client_email` milik
 * GOOGLE_SERVICE_ACCOUNT_KEY, dan BOOTCAMP_SHEET_ID diisi.
 */

const SHEET_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];
const DEFAULT_TAB = 'Pendaftar Bootcamp';

/** Kolom yang sudah ada di sheet dan hanya dibaca. */
const HEADER_NAMA = 'nama lengkap';
const HEADER_WHATSAPP = 'no. whatsapp';
/** Judul aslinya dua baris ("Status Pembayaran / Mas Ronny yang isi"), jadi dicocokkan sebagai awalan. */
const HEADER_STATUS_PREFIX = 'status pembayaran';

/** Kolom yang dibuat sendiri oleh kode ini kalau belum ada. */
export const HEADER_KODE_TIKET = 'Kode Tiket';
export const HEADER_TIKET_TERKIRIM = 'Tiket Terkirim';
export const HEADER_WAKTU_CHECKIN = 'Waktu Check-in';

/** Kolom sertifikat. Dibuat hanya saat sertifikat pertama kali diterbitkan. */
export const HEADER_KODE_SERTIFIKAT = 'Kode Sertifikat';
export const HEADER_NOMOR_SERTIFIKAT = 'Nomor Sertifikat';
export const HEADER_SERTIFIKAT_TERKIRIM = 'Sertifikat Terkirim';

/**
 * Kolom klaim hadiah bootcamp. Dibuat hanya saat ada peserta yang benar-benar
 * menukarkan kode sertifikatnya, dengan alasan yang sama seperti kolom
 * sertifikat: sheet panitia tidak boleh melebar cuma karena ada yang membuka
 * halaman e-course.
 *
 * `Email Klaim` mengikat satu kode ke satu email pada penukaran pertama. Kode
 * dikirim lewat WhatsApp ke satu orang, jadi kalau kode yang sama datang
 * dengan email berbeda, yang lebih mungkin terjadi adalah kodenya diteruskan,
 * bukan peserta yang sama berganti alamat.
 */
export const HEADER_EMAIL_KLAIM = 'Email Klaim';
export const HEADER_HADIAH_DIKLAIM = 'Hadiah Diklaim';
export const HEADER_WAKTU_KLAIM = 'Waktu Klaim';

export interface Registrant {
  /** Nomor baris di sheet (1-based, sudah termasuk baris header). */
  rowNumber: number;
  nama: string;
  whatsapp: string;
  statusPembayaran: string;
  paid: boolean;
  kodeTiket: string;
  tiketTerkirim: string;
  waktuCheckin: string;
  /** Kosong selama kolom sertifikatnya belum ada di sheet. */
  kodeSertifikat: string;
  nomorSertifikat: string;
  sertifikatTerkirim: string;
  /** Kosong selama kolom klaim hadiah belum ada di sheet. */
  emailKlaim: string;
  /** Slug e-course yang sudah ditukarkan, dipisah koma. */
  hadiahDiklaim: string;
}

interface SheetContext {
  sheets: sheets_v4.Sheets;
  spreadsheetId: string;
  tab: string;
  /** Header ternormalisasi -> indeks kolom 0-based. */
  columns: Map<string, number>;
  rows: string[][];
}

let sheetsClient: sheets_v4.Sheets | null = null;

function getSheets(): sheets_v4.Sheets {
  if (sheetsClient) return sheetsClient;
  const credentials = bacaKunciServiceAccount();
  const auth = new google.auth.GoogleAuth({ credentials, scopes: SHEET_SCOPES });
  sheetsClient = google.sheets({ version: 'v4', auth });
  return sheetsClient;
}

async function loadContext(): Promise<SheetContext> {
  const configured = process.env.BOOTCAMP_SHEET_ID;
  if (!configured) throw new Error('BOOTCAMP_SHEET_ID belum dikonfigurasi.');
  const spreadsheetId = parseSheetId(configured);

  const tab = process.env.BOOTCAMP_SHEET_TAB || DEFAULT_TAB;
  const sheets = getSheets();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${tab}!A1:BZ`,
    // Ambil apa yang TERBACA di layar, bukan formula/serial mentahnya: timestamp
    // dan dropdown status jadi teks yang sama seperti dilihat admin.
    valueRenderOption: 'FORMATTED_VALUE',
  });

  const values = (response.data.values ?? []) as string[][];
  if (values.length === 0) throw new Error(`Tab "${tab}" kosong atau tidak ditemukan.`);

  const columns = new Map<string, number>();
  values[0].forEach((header, index) => {
    const key = normalizeHeader(String(header ?? ''));
    // Kolom tanpa judul tidak masuk peta, dan judul kembar dipegang yang PERTAMA:
    // sheet ini menyisakan kolom "Column 2"/"Column 3" bawaan Table yang tidak
    // boleh menimpa kolom asli kalau namanya kebetulan bertabrakan.
    if (key && !columns.has(key)) columns.set(key, index);
  });

  return { sheets, spreadsheetId, tab, columns, rows: values.slice(1) };
}

function findColumn(context: SheetContext, normalized: string): number | null {
  const exact = context.columns.get(normalized);
  if (exact !== undefined) return exact;
  for (const [header, index] of context.columns) {
    if (header.startsWith(normalized)) return index;
  }
  return null;
}

function requireColumn(context: SheetContext, normalized: string, label: string): number {
  const index = findColumn(context, normalized);
  if (index === null) {
    throw new Error(`Kolom "${label}" tidak ditemukan di baris header sheet.`);
  }
  return index;
}

/** Pembuatan kolom yang sedang berjalan. Satu kunci untuk semua jenis kolom; lihat ensureColumns. */
const kolomBerjalan = buatAntrean<number[]>();

/** Membaca ulang baris judul, dan hanya itu. */
async function segarkanJudul(context: SheetContext): Promise<void> {
  const response = await context.sheets.spreadsheets.values.get({
    spreadsheetId: context.spreadsheetId,
    range: `${context.tab}!1:1`,
    valueRenderOption: 'FORMATTED_VALUE',
  });
  (response.data.values?.[0] ?? []).forEach((header, index) => {
    const key = normalizeHeader(String(header ?? ''));
    if (key && !context.columns.has(key)) context.columns.set(key, index);
  });
}

/**
 * Melebarkan tab sampai `kolomTerakhir` muat, kalau memang belum muat.
 *
 * Sebuah tab punya lebar tetap, dan Sheets MENOLAK tulisan ke alamat di
 * luarnya ("exceeds grid limits") alih-alih melebarkannya sendiri. Tab
 * pendaftar bootcamp datang dengan 27 kolom dan 26 di antaranya sudah terpakai,
 * jadi ketiga kolom klaim hadiah hanya kebagian satu alamat yang sah: batchUpdate
 * yang memasang judulnya ditolak utuh, dan SETIAP penukaran hadiah gagal di
 * situ, terbaca peserta sebagai "data peserta sedang tidak bisa dibaca".
 *
 * Satu permintaan tambahan, dan hanya di jalur yang memang harus membuat kolom.
 */
async function lebarkanGrid(context: SheetContext, kolomTerakhir: number): Promise<void> {
  const { data } = await context.sheets.spreadsheets.get({
    spreadsheetId: context.spreadsheetId,
    fields: 'sheets.properties(sheetId,title,gridProperties/columnCount)',
  });
  const properties = data.sheets?.find((sheet) => sheet.properties?.title === context.tab)?.properties;
  const sheetId = properties?.sheetId;
  if (sheetId === null || sheetId === undefined) {
    throw new Error(`Tab "${context.tab}" tidak ditemukan saat hendak melebarkan kolomnya.`);
  }

  const kurang = kekuranganKolom(properties?.gridProperties?.columnCount ?? 0, kolomTerakhir);
  if (kurang === 0) return;

  await context.sheets.spreadsheets.batchUpdate({
    spreadsheetId: context.spreadsheetId,
    requestBody: {
      requests: [{ appendDimension: { sheetId, dimension: 'COLUMNS', length: kurang } }],
    },
  });
}

/**
 * Mengembalikan indeks setiap kolom yang diminta, membuat yang belum ada di
 * kolom bebas pertama. Aturan memilih kolom bebasnya ada di pilihKolom().
 *
 * Pembuatannya diantrekan dan baris judul dibaca ulang lebih dulu. Tanpa itu,
 * dua penulis pertama yang tiba bersamaan (penukaran hadiah pertama dan
 * penerbitan sertifikat, misalnya) sama-sama melihat kolom yang sama masih
 * bebas dari pembacaan masing-masing, dan judul yang ditulis belakangan menimpa
 * yang pertama. Biaya tambahannya satu pembacaan baris 1, dan hanya saat memang
 * ada kolom yang harus dibuat.
 */
async function ensureColumns(context: SheetContext, wanted: string[]): Promise<number[]> {
  const awal = pilihKolom(context.columns, context.rows, wanted);
  if (awal.toCreate.length === 0) return awal.resolved;

  return kolomBerjalan('kolom', async () => {
    await segarkanJudul(context);
    const { resolved, toCreate } = pilihKolom(context.columns, context.rows, wanted);
    if (toCreate.length > 0) {
      // Sebelum judulnya ditulis, bukan sesudah: alamat di luar grid ditolak
      // Google, dan penolakannya menjatuhkan seluruh batchUpdate di bawah.
      await lebarkanGrid(context, Math.max(...toCreate.map(({ index }) => index)));
      await context.sheets.spreadsheets.values.batchUpdate({
        spreadsheetId: context.spreadsheetId,
        requestBody: {
          valueInputOption: 'RAW',
          data: toCreate.map(({ title, index }) => ({
            range: `${context.tab}!${columnLetter(index)}1`,
            values: [[title]],
          })),
        },
      });
      for (const { title, index } of toCreate) {
        context.columns.set(normalizeHeader(title), index);
      }
    }
    return resolved;
  });
}

/**
 * Nomor baris yang MASIH memuat orang yang sama seperti saat sheet dibaca.
 *
 * Dipanggil tepat sebelum menulis ke baris-baris itu. Alasannya di
 * identitasMasihSama(). Satu pembacaan tambahan per tulisan, hanya pada kolom
 * nama dan WhatsApp baris yang dituju, bukan rentang penuh A1:BZ.
 */
async function barisMasihSama(context: SheetContext, entries: readonly Registrant[]): Promise<Set<number>> {
  if (entries.length === 0) return new Set();
  const namaCol = requireColumn(context, HEADER_NAMA, 'Nama Lengkap');
  const waCol = requireColumn(context, HEADER_WHATSAPP, 'No. WhatsApp');

  const response = await context.sheets.spreadsheets.values.batchGet({
    spreadsheetId: context.spreadsheetId,
    ranges: entries.flatMap((entry) => [
      `${context.tab}!${columnLetter(namaCol)}${entry.rowNumber}`,
      `${context.tab}!${columnLetter(waCol)}${entry.rowNumber}`,
    ]),
    valueRenderOption: 'FORMATTED_VALUE',
  });

  const ranges = response.data.valueRanges ?? [];
  const sama = new Set<number>();
  entries.forEach((entry, i) => {
    const sekarang = {
      nama: String(ranges[i * 2]?.values?.[0]?.[0] ?? ''),
      whatsapp: String(ranges[i * 2 + 1]?.values?.[0]?.[0] ?? ''),
    };
    if (identitasMasihSama(entry, sekarang)) sama.add(entry.rowNumber);
    else {
      console.error(
        `Baris ${entry.rowNumber} sheet bootcamp berubah sejak dibaca (dulu "${entry.nama}"), tulisan ke baris itu dibatalkan.`
      );
    }
  });
  return sama;
}

interface TicketColumns {
  kode: number;
  terkirim: number;
  checkin: number;
}

async function ensureTicketColumns(context: SheetContext): Promise<TicketColumns> {
  const [kode, terkirim, checkin] = await ensureColumns(context, [
    HEADER_KODE_TIKET,
    HEADER_TIKET_TERKIRIM,
    HEADER_WAKTU_CHECKIN,
  ]);
  return { kode, terkirim, checkin };
}

/**
 * Kolom tiket kalau ketiganya SUDAH ada, tanpa pernah membuatnya. Alasannya
 * sama seperti findCertificateColumns di bawah, dan seharusnya sejak awal
 * berlaku di sini juga: sebelumnya readAll() memanggil versi ensure, jadi satu
 * orang yang membuka halaman tiket sudah cukup untuk menumbuhkan tiga kolom
 * baru di sheet panitia.
 */
function findTicketColumns(context: SheetContext): TicketColumns | null {
  const kode = findColumn(context, normalizeHeader(HEADER_KODE_TIKET));
  const terkirim = findColumn(context, normalizeHeader(HEADER_TIKET_TERKIRIM));
  const checkin = findColumn(context, normalizeHeader(HEADER_WAKTU_CHECKIN));
  if (kode === null || terkirim === null || checkin === null) return null;
  return { kode, terkirim, checkin };
}

interface CertificateColumns {
  kode: number;
  nomor: number;
  terkirim: number;
}

async function ensureCertificateColumns(context: SheetContext): Promise<CertificateColumns> {
  const [kode, nomor, terkirim] = await ensureColumns(context, [
    HEADER_KODE_SERTIFIKAT,
    HEADER_NOMOR_SERTIFIKAT,
    HEADER_SERTIFIKAT_TERKIRIM,
  ]);
  return { kode, nomor, terkirim };
}

/**
 * Kolom sertifikat kalau ketiganya SUDAH ada, tanpa pernah membuatnya.
 *
 * Dipakai di jalur baca supaya sheet panitia tidak tiba-tiba tumbuh tiga kolom
 * kosong cuma karena ada yang membuka panel tiket atau memindai di pintu.
 * Kolomnya baru lahir saat sertifikat pertama benar-benar diterbitkan.
 */
function findCertificateColumns(context: SheetContext): CertificateColumns | null {
  const kode = findColumn(context, normalizeHeader(HEADER_KODE_SERTIFIKAT));
  const nomor = findColumn(context, normalizeHeader(HEADER_NOMOR_SERTIFIKAT));
  const terkirim = findColumn(context, normalizeHeader(HEADER_SERTIFIKAT_TERKIRIM));
  if (kode === null || nomor === null || terkirim === null) return null;
  return { kode, nomor, terkirim };
}

interface ClaimColumns {
  email: number;
  hadiah: number;
  waktu: number;
}

/** Kolom klaim kalau ketiganya SUDAH ada, tanpa pernah membuatnya. */
function findClaimColumns(context: SheetContext): ClaimColumns | null {
  const email = findColumn(context, normalizeHeader(HEADER_EMAIL_KLAIM));
  const hadiah = findColumn(context, normalizeHeader(HEADER_HADIAH_DIKLAIM));
  const waktu = findColumn(context, normalizeHeader(HEADER_WAKTU_KLAIM));
  if (email === null || hadiah === null || waktu === null) return null;
  return { email, hadiah, waktu };
}

async function ensureClaimColumns(context: SheetContext): Promise<ClaimColumns> {
  const [email, hadiah, waktu] = await ensureColumns(context, [
    HEADER_EMAIL_KLAIM,
    HEADER_HADIAH_DIKLAIM,
    HEADER_WAKTU_KLAIM,
  ]);
  return { email, hadiah, waktu };
}

function cell(row: string[], index: number): string {
  return String(row[index] ?? '').trim();
}

/**
 * Membaca seluruh sheet tanpa pernah mengubahnya. Kolom tiket, sertifikat, dan
 * klaim sama-sama dicari, tidak dibuat: pemanggil yang memang akan menulis
 * (issueTicketCodes, checkInTicket) yang memanggil ensure sendiri.
 */
async function readAll(): Promise<{
  context: SheetContext;
  registrants: Registrant[];
  ticketColumns: TicketColumns | null;
  certColumns: CertificateColumns | null;
}> {
  const context = await loadContext();
  const namaCol = requireColumn(context, HEADER_NAMA, 'Nama Lengkap');
  const waCol = requireColumn(context, HEADER_WHATSAPP, 'No. WhatsApp');
  const statusCol = requireColumn(context, HEADER_STATUS_PREFIX, 'Status Pembayaran');
  const ticketColumns = findTicketColumns(context);
  const certColumns = findCertificateColumns(context);
  const claimColumns = findClaimColumns(context);

  const registrants: Registrant[] = [];
  context.rows.forEach((row, offset) => {
    const nama = cell(row, namaCol);
    // Sheet ini dibungkus Table yang memesan ratusan baris kosong berformat di
    // muka; baris tanpa nama adalah baris pesanan itu, bukan pendaftar.
    if (!nama) return;

    const statusPembayaran = cell(row, statusCol);
    registrants.push({
      rowNumber: offset + 2,
      nama,
      // Webhook menulis nomor dengan awalan kutip supaya tidak dibaca sebagai
      // angka; kutipnya bukan bagian dari nomor.
      whatsapp: bersihkanWhatsapp(cell(row, waCol)),
      statusPembayaran,
      paid: isPaidValue(statusPembayaran),
      // Kosong selama kolom tiketnya belum ada, sama seperti kolom sertifikat
      // dan klaim: belum ada kolom berarti belum ada tiket yang terbit.
      kodeTiket: ticketColumns ? cell(row, ticketColumns.kode) : '',
      tiketTerkirim: ticketColumns ? cell(row, ticketColumns.terkirim) : '',
      waktuCheckin: ticketColumns ? cell(row, ticketColumns.checkin) : '',
      kodeSertifikat: certColumns ? cell(row, certColumns.kode) : '',
      nomorSertifikat: certColumns ? cell(row, certColumns.nomor) : '',
      sertifikatTerkirim: certColumns ? cell(row, certColumns.terkirim) : '',
      emailKlaim: claimColumns ? cell(row, claimColumns.email) : '',
      hadiahDiklaim: claimColumns ? cell(row, claimColumns.hadiah) : '',
    });
  });

  return { context, registrants, ticketColumns, certColumns };
}

/** Semua pendaftar apa adanya, untuk layar admin. */
export async function getRegistrants(): Promise<Registrant[]> {
  const { registrants } = await readAll();
  return registrants;
}

/**
 * Snapshot pendaftar yang dibagi ke semua layar yang menyegarkan diri sendiri.
 *
 * Panel admin dan layar panitia sama-sama menanyakan kondisi terbaru tiap
 * beberapa detik, dan besok keduanya terbuka di banyak HP sekaligus. Tanpa
 * penampung ini, tiap HP menagih satu pembacaan spreadsheet sendiri-sendiri:
 * kuota baca Sheets API cuma 60 permintaan per menit untuk satu service
 * account, dan begitu jebol yang berhenti bukan cuma angka di layar: check-in
 * di meja registrasi ikut ditolak Google.
 *
 * Halaman tiket dan sertifikat ikut dilayani dari sini, dan justru merekalah
 * yang paling butuh: keduanya publik dan tanpa kunci, jadi cuma lewat mereka
 * pembacaan spreadsheet bisa ditagih dari luar. Alasan lengkapnya ada di
 * getRegistrantByTicketCode.
 *
 * Sengaja TIDAK dipakai checkInTicket maupun issueTicketCodes: keduanya
 * mengambil keputusan tulis berdasarkan apa yang dibacanya, jadi harus selalu
 * melihat sheet yang sebenarnya, bukan salinan berumur beberapa detik.
 */

/** Umur wajar snapshot saat tidak ada yang berubah. */
const SNAPSHOT_TTL_MS = 8000;

/**
 * Umur minimum snapshot walaupun sheet baru saja ditulisi.
 *
 * Inilah yang menahan beban di jam sibuk. Tanpa lantai ini, setiap check-in
 * membuang snapshot, sehingga saat antrean padat (persis saat kuota paling
 * tidak boleh habis) hampir setiap poll dari setiap HP berubah jadi pembacaan
 * spreadsheet sungguhan, dan jumlahnya ikut naik seiring banyaknya layar yang
 * terbuka. Dengan lantai tiga detik, pembacaan tetap terkurung di sekitar 20
 * per menit berapa pun HP yang membuka layar panitia.
 */
const SNAPSHOT_FLOOR_MS = 3000;

let snapshot: { at: number; registrants: Registrant[] } | null = null;
/** Pembacaan yang sedang berjalan, supaya lima poll yang tiba bersamaan tetap satu permintaan ke Google. */
let inflight: Promise<Registrant[]> | null = null;
/** Ada tulisan ke sheet sejak pembacaan terakhir, jadi snapshot layak diperbarui lebih cepat. */
let adaPerubahan = false;

/**
 * Menandai snapshot ketinggalan zaman. Dipanggil setiap kali kode ini sendiri
 * menulis ke sheet: tanpa itu, peserta yang baru saja check-in masih terlihat
 * belum hadir sampai delapan detik berikutnya, tepat saat panitia menatap layar
 * menunggu konfirmasi.
 */
export function invalidateRegistrantSnapshot(): void {
  adaPerubahan = true;
}

/** Pendaftar untuk layar yang cuma menampilkan; boleh basi beberapa detik. */
export async function getRegistrantsFresh(): Promise<Registrant[]> {
  const batas = adaPerubahan ? SNAPSHOT_FLOOR_MS : SNAPSHOT_TTL_MS;
  if (snapshot && Date.now() - snapshot.at < batas) return snapshot.registrants;
  if (inflight) return inflight;

  // Dinolkan di AWAL, bukan setelah pembacaan selesai: tulisan yang mendarat di
  // tengah pembacaan ini belum tentu ikut terbaca, jadi ia harus bisa menandai
  // ulang dan memicu pembacaan berikutnya.
  adaPerubahan = false;

  inflight = getRegistrants()
    .then((registrants) => {
      snapshot = { at: Date.now(), registrants };
      return registrants;
    })
    .catch((err) => {
      // Pembacaan gagal bukan bukti sheet tidak berubah.
      adaPerubahan = true;
      throw err;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/**
 * Lewat snapshot, bukan readAll(), karena pemanggilnya adalah /tiket/[kode]:
 * halaman publik, tanpa kunci, tanpa rate limit, dan `force-dynamic`. Dengan
 * pembacaan langsung, satu permintaan halaman sama dengan satu pembacaan
 * spreadsheet, dan bentuk kode yang sah (`SDBI-` + 8 karakter) gampang
 * dibangkitkan, jadi kode acak yang tidak terdaftar pun tetap menagih
 * pembacaan penuh. Itu jalur yang bisa menghabiskan kuota baca service account
 * dari luar, dan yang pertama mati bukan halaman ini melainkan check-in di
 * meja registrasi, yang berbagi kuota yang sama.
 *
 * Basi beberapa detik tidak berarti apa-apa di sini: yang dibaca cuma status
 * lunas milik satu orang, dan itu tidak berubah dalam delapan detik. Jalur
 * tulis (checkInTicket, issueTicketCodes) tetap membaca sheet sungguhan.
 */
export async function getRegistrantByTicketCode(code: string): Promise<Registrant | null> {
  const registrants = await getRegistrantsFresh();
  return registrants.find((entry) => entry.kodeTiket.toUpperCase() === code) ?? null;
}

/**
 * Memberi kode tiket ke setiap pendaftar lunas yang belum punya, lalu
 * mengembalikan seluruh daftar terbaru.
 *
 * Aman dipanggil berulang: yang sudah berkode tidak pernah ditimpa, jadi kode
 * yang terlanjur dikirim ke peserta tidak berubah di bawah kakinya.
 */
export function issueTicketCodes(): Promise<{ registrants: Registrant[]; issued: number }> {
  return terbitBerjalan('terbitkan', prosesTerbitTiket);
}

/**
 * Penerbitan kode yang sedang berjalan. Tiket dan sertifikat memakai SATU kunci.
 *
 * Penerbitan adalah baca-lalu-tulis: dua tab admin yang menekan "Terbitkan"
 * bersamaan sama-sama melihat baris yang sama belum berkode. Untuk tiket,
 * kode yang ditulis belakangan menimpa yang pertama; untuk sertifikat, dua
 * pemanggil dengan dasar berbeda melanjutkan nomor urut dari angka tertinggi
 * yang sama dan menerbitkan dua sertifikat bernomor kembar. Keduanya berbagi
 * kunci karena keduanya bisa membuat kolom baru di ujung sheet.
 */
const terbitBerjalan = buatAntrean<{ registrants: Registrant[]; issued: number }>();

async function prosesTerbitTiket(): Promise<{ registrants: Registrant[]; issued: number }> {
  const { context, registrants } = await readAll();
  // Jalur tulis, jadi di sinilah kolomnya dibuat kalau memang belum ada. Tidak
  // ada permintaan tambahan ke Google saat ketiganya sudah ada: ensureColumns
  // hanya menulis untuk kolom yang benar-benar kurang.
  const ticketColumns = await ensureTicketColumns(context);

  const used = new Set(registrants.map((entry) => entry.kodeTiket.toUpperCase()).filter(Boolean));
  const calon = registrants.filter((entry) => entry.paid && !entry.kodeTiket);
  const masihSama = await barisMasihSama(context, calon);
  const updates: Array<{ range: string; values: string[][] }> = [];

  for (const entry of calon) {
    if (!masihSama.has(entry.rowNumber)) continue;

    let code = generateTicketCode();
    while (used.has(code)) code = generateTicketCode();
    used.add(code);

    entry.kodeTiket = code;
    updates.push({
      range: `${context.tab}!${columnLetter(ticketColumns.kode)}${entry.rowNumber}`,
      values: [[code]],
    });
  }

  if (updates.length > 0) {
    await context.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: context.spreadsheetId,
      requestBody: { valueInputOption: 'RAW', data: updates },
    });
    invalidateRegistrantSnapshot();
  }

  return { registrants, issued: updates.length };
}

/** Kolom stempel mana yang ditulis satu sesi blast. */
export type JenisBlast = 'tiket' | 'sertifikat';

export interface SesiBlast {
  /** Isi sheet saat sesi dibuka. Boleh diubah pemanggil; ikut diperbarui stempel. */
  registrants: Registrant[];
  /**
   * Menstempel "terkirim" pada baris yang benar-benar berhasil dikirim.
   * Mengembalikan nomor baris yang TIDAK distempel karena barisnya sudah
   * bergeser ke orang lain sejak sesi dibuka.
   */
  tandaiTerkirim(jenis: JenisBlast, rowNumbers: number[], at?: Date): Promise<number[]>;
}

/**
 * Satu pembacaan sheet yang dipakai untuk MEMILIH antrean sekaligus MENSTEMPEL
 * hasilnya.
 *
 * Ini yang menggantikan pasangan getRegistrants() + markTicketsSent(). Bentuk
 * lama membaca rentang penuh A1:BZ tiga kali per potongan blast: sekali untuk
 * menyusun antrean, sekali lagi di dalam penstempelan (yang memuat konteksnya
 * sendiri), dan sekali lagi untuk balasan ke panel. Blast ke 50 peserta terpecah
 * jadi tujuh potongan, jadi 21 pembacaan penuh dalam waktu sekitar satu menit,
 * sementara kuota baca Sheets API cuma 60 per menit untuk satu service account.
 * Yang mati duluan kalau jebol bukan panel ini melainkan checkInTicket di meja
 * registrasi, yang berbagi kuota yang sama.
 *
 * Balasan ke panel dilayani dari salinan di memori yang ikut diperbarui, bukan
 * dari pembacaan keempat: yang berubah sejak sesi dibuka cuma stempel yang
 * ditulis sesi ini sendiri.
 */
export async function bukaSesiBlast(): Promise<SesiBlast> {
  const { context, registrants } = await readAll();
  const perBaris = new Map(registrants.map((entry) => [entry.rowNumber, entry]));

  return {
    registrants,
    async tandaiTerkirim(jenis, rowNumbers, at = new Date()) {
      const entries = rowNumbers
        .map((rowNumber) => perBaris.get(rowNumber))
        .filter((entry): entry is Registrant => Boolean(entry));
      if (entries.length === 0) return [];

      // Jalur tulis, jadi di sinilah kolomnya dibuat kalau memang belum ada.
      // Tidak ada permintaan tambahan ke Google saat ketiganya sudah ada:
      // ensureColumns hanya menulis untuk kolom yang benar-benar kurang.
      const kolom =
        jenis === 'tiket'
          ? (await ensureTicketColumns(context)).terkirim
          : (await ensureCertificateColumns(context)).terkirim;
      const stamp = formatJakarta(at);

      // Diperiksa di sini, bukan saat sesi dibuka: jendela yang berbahaya justru
      // jeda kirim di antaranya. Lihat identitasMasihSama().
      const masihSama = await barisMasihSama(context, entries);
      const distempel = entries.filter((entry) => masihSama.has(entry.rowNumber));

      if (distempel.length > 0) {
        await context.sheets.spreadsheets.values.batchUpdate({
          spreadsheetId: context.spreadsheetId,
          requestBody: {
            valueInputOption: 'RAW',
            data: distempel.map((entry) => ({
              range: `${context.tab}!${columnLetter(kolom)}${entry.rowNumber}`,
              values: [[stamp]],
            })),
          },
        });
        for (const entry of distempel) {
          if (jenis === 'tiket') entry.tiketTerkirim = stamp;
          else entry.sertifikatTerkirim = stamp;
        }
        invalidateRegistrantSnapshot();
      }

      return entries.filter((entry) => !masihSama.has(entry.rowNumber)).map((entry) => entry.rowNumber);
    },
  };
}

/**
 * Dasar kepesertaan sertifikat.
 *
 * 'hadir' yang benar: sertifikat ini menyebut kata "peserta", dan satu-satunya
 * bukti kehadiran yang kita punya adalah stempel check-in dari pintu. 'lunas'
 * disediakan karena keputusannya milik panitia, bukan milik kode ini. Ada
 * kalanya orang yang sudah bayar tapi berhalangan tetap diberi sertifikat.
 */
export type CertificateBasis = 'hadir' | 'lunas';

export function isCertificateEligible(entry: Registrant, basis: CertificateBasis): boolean {
  return basis === 'hadir' ? Boolean(entry.waktuCheckin) : entry.paid;
}

/** Lewat snapshot dengan alasan yang sama seperti getRegistrantByTicketCode. */
export async function getRegistrantByCertificateCode(code: string): Promise<Registrant | null> {
  // Kolom sertifikat belum ada berarti belum ada sertifikat terbit sama sekali,
  // dan setiap kodeSertifikat masih string kosong, dan perbandingan di bawah tidak
  // boleh menganggap kode kosong cocok dengan apa pun.
  //
  // Diperiksa sebelum pembacaan, bukan sesudah: kode kosong sudah pasti tidak
  // cocok dengan apa pun, jadi tidak ada gunanya menagih pembacaan dulu.
  if (!code) return null;
  const registrants = await getRegistrantsFresh();
  return registrants.find((entry) => entry.kodeSertifikat.toUpperCase() === code) ?? null;
}

/**
 * Memberi kode + nomor sertifikat ke setiap peserta yang berhak dan belum
 * punya, lalu mengembalikan seluruh daftar terbaru.
 *
 * Aman dipanggil berulang: yang sudah bersertifikat tidak pernah ditimpa, jadi
 * nomor yang terlanjur dikirim ke peserta tidak berubah di bawah kakinya.
 * Penomoran dilanjutkan dari nomor tertinggi yang sudah ada di sheet, termasuk
 * yang diketik tangan panitia, supaya menaikkan dasar dari 'hadir' ke 'lunas'
 * di panel tidak pernah menerbitkan dua sertifikat bernomor sama.
 */
export function issueCertificates(
  basis: CertificateBasis
): Promise<{ registrants: Registrant[]; issued: number }> {
  return terbitBerjalan('terbitkan', () => prosesTerbitSertifikat(basis));
}

async function prosesTerbitSertifikat(
  basis: CertificateBasis
): Promise<{ registrants: Registrant[]; issued: number }> {
  const { context, registrants } = await readAll();
  const certColumns = await ensureCertificateColumns(context);

  const used = new Set(
    registrants.map((entry) => entry.kodeSertifikat.toUpperCase()).filter(Boolean)
  );
  let nextSequence =
    registrants.reduce((tertinggi, entry) => {
      const sequence = parseCertificateSequence(entry.nomorSertifikat);
      return sequence && sequence > tertinggi ? sequence : tertinggi;
    }, 0) + 1;

  const calon = registrants.filter((entry) => isCertificateEligible(entry, basis) && !entry.kodeSertifikat);
  const masihSama = await barisMasihSama(context, calon);
  const updates: Array<{ range: string; values: string[][] }> = [];

  for (const entry of calon) {
    if (!masihSama.has(entry.rowNumber)) continue;

    let code = generateCertificateCode();
    while (used.has(code)) code = generateCertificateCode();
    used.add(code);

    const nomor = formatCertificateNumber(nextSequence);
    nextSequence += 1;

    entry.kodeSertifikat = code;
    entry.nomorSertifikat = nomor;
    updates.push(
      {
        range: `${context.tab}!${columnLetter(certColumns.kode)}${entry.rowNumber}`,
        values: [[code]],
      },
      {
        range: `${context.tab}!${columnLetter(certColumns.nomor)}${entry.rowNumber}`,
        values: [[nomor]],
      }
    );
  }

  if (updates.length > 0) {
    await context.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: context.spreadsheetId,
      requestBody: { valueInputOption: 'RAW', data: updates },
    });
    invalidateRegistrantSnapshot();
  }

  // Dua sel ditulis per sertifikat (kode + nomor), jadi jumlah rangenya bukan
  // jumlah sertifikatnya.
  return { registrants, issued: updates.length / 2 };
}

export type GiftClaimResult =
  | { status: 'ok'; registrant: Registrant; sudahPernah: boolean }
  | { status: 'tidak-ditemukan' }
  | { status: 'wa-tidak-cocok' }
  | { status: 'email-lain' }
  | { status: 'dijeda' };

/** Penukaran yang sedang dikerjakan, per nomor sertifikat. Lihat claimGift. */
const klaimBerjalan = buatAntrean<GiftClaimResult>();

/**
 * Menukarkan satu hadiah bootcamp: memeriksa kepemilikan, mengikat email ke
 * nomor sertifikat, lalu mencatat slug yang ditukarkan.
 *
 * SELURUHNYA di sini, bukan sepotong-sepotong di route handler, karena ini
 * baca-lalu-tulis di atas spreadsheet yang tidak punya transaksi. Versi
 * sebelumnya membaca kondisi terikat/belum lewat snapshot bersama yang boleh
 * basi delapan detik, lalu menulis jauh sesudahnya: dua permintaan di dalam
 * jendela itu sama-sama melihat kolom email kosong dan sama-sama lolos, jadi
 * satu nomor sertifikat bisa menukarkan hadiah ke dua email berbeda. Dua hal
 * yang menutupnya: antrean per kode di bawah, dan readAll() yang membaca sheet
 * sungguhan alih-alih snapshot.
 *
 * Pencatatan dilakukan SEBELUM akses Drive diberikan, dan itu urutan yang
 * disengaja: hak yang tercatat tapi belum terkirim masih bisa diulang peserta
 * yang sama, karena emailnya sudah cocok sehingga permintaan kedua lolos dan
 * mengulang pemberian aksesnya. Akses yang terkirim tapi belum tercatat tidak
 * bisa ditarik lagi dari orang yang salah.
 */
export function claimGift(input: {
  kode: string;
  email: string;
  empatDigit: string;
  slug: string;
  /**
   * Diperiksa ulang SETELAH giliran antrean tiba, bukan cuma sebelum masuk.
   * Pemeriksaan di route saja bisa dilewati dengan mengirim banyak permintaan
   * serentak: semuanya lolos sebelum tebakan pertama sempat tercatat gagal,
   * lalu diproses satu per satu tanpa pernah melihat hitungannya naik.
   */
  dijeda?: () => boolean;
}): Promise<GiftClaimResult> {
  return klaimBerjalan(input.kode, () =>
    input.dijeda?.() ? Promise.resolve({ status: 'dijeda' as const }) : prosesKlaim(input)
  );
}

async function prosesKlaim({
  kode,
  email,
  empatDigit,
  slug,
}: {
  kode: string;
  email: string;
  empatDigit: string;
  slug: string;
}): Promise<GiftClaimResult> {
  const { context, registrants } = await readAll();
  const registrant = registrants.find((entry) => entry.kodeSertifikat.toUpperCase() === kode);

  // Seluruh aturannya ada di putuskanKlaim(), yang murni dan diuji langsung.
  // Yang tersisa di sini cuma efeknya: menulis sel dan menjawab pemanggil.
  const keputusan = putuskanKlaim(registrant, { email, empatDigit, slug });
  if (keputusan.status !== 'ok') return { status: keputusan.status };
  // putuskanKlaim hanya menjawab 'ok' kalau barisnya ada, tapi TypeScript tidak
  // bisa menyimpulkan itu lewat batas fungsi.
  if (!registrant) return { status: 'tidak-ditemukan' };

  const { sudahPernah, selHadiah } = keputusan;
  const claim = await ensureClaimColumns(context);

  // Baris yang bergeser sejak dibaca berarti email ini akan diikat ke orang
  // lain. Dilempar supaya route menjawab "coba lagi", dan permintaan berikutnya
  // membaca sheet yang sudah benar.
  if (!(await barisMasihSama(context, [registrant])).has(registrant.rowNumber)) {
    throw new Error(`Baris ${registrant.rowNumber} berubah sejak dibaca; klaim ${kode} dibatalkan.`);
  }

  const emailRange = `${context.tab}!${columnLetter(claim.email)}${registrant.rowNumber}`;
  // Daftar slug ditulis utuh setiap kali, bukan ditambahkan di ujung sel, supaya
  // satu penukaran yang gagal separuh jalan tidak meninggalkan sel berisi koma
  // menggantung yang harus dibersihkan tangan.
  await context.sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: context.spreadsheetId,
    requestBody: {
      valueInputOption: 'RAW',
      data: [
        {
          range: emailRange,
          values: [[email]],
        },
        {
          range: `${context.tab}!${columnLetter(claim.hadiah)}${registrant.rowNumber}`,
          values: [[selHadiah]],
        },
        {
          range: `${context.tab}!${columnLetter(claim.waktu)}${registrant.rowNumber}`,
          values: [[formatJakarta(new Date())]],
        },
      ],
    },
  });
  invalidateRegistrantSnapshot();

  // Lapis kedua di belakang antrean per kode, sama seperti check-in: antrean
  // hanya menahan permintaan di dalam proses ini. Penulis dari proses lain yang
  // mengikat email berbeda di detik yang sama terlihat di sini sebagai sel yang
  // tidak berisi email kita.
  const verify = await context.sheets.spreadsheets.values.get({
    spreadsheetId: context.spreadsheetId,
    range: emailRange,
    valueRenderOption: 'FORMATTED_VALUE',
  });
  const landed = String(verify.data.values?.[0]?.[0] ?? '').trim().toLowerCase();
  if (landed && landed !== email.trim().toLowerCase()) {
    return { status: 'email-lain' };
  }

  registrant.emailKlaim = email;
  registrant.hadiahDiklaim = selHadiah;
  return { status: 'ok', registrant, sudahPernah };
}

export type CheckInResult =
  | { status: 'ok'; registrant: Registrant; at: string }
  | { status: 'sudah-checkin'; registrant: Registrant; at: string }
  | { status: 'belum-lunas'; registrant: Registrant }
  | { status: 'tidak-ditemukan' };

/** Pemindaian yang sedang dikerjakan, per kode tiket. Lihat checkInTicket. */
const checkinBerjalan = buatAntrean<CheckInResult>();

/**
 * Menandai satu tiket hadir, dan menolak tiket yang sudah dipakai.
 *
 * Dua panitia bisa memindai tiket yang sama nyaris bersamaan, dan keduanya lolos
 * pemeriksaan "masih kosong" di awal. Ada dua lapis yang menahannya:
 *
 * 1. Antrean per kode (lihat antrean.ts). Pemindaian kode yang sama dikerjakan
 *    berurutan, jadi yang kedua baru mulai membaca setelah yang pertama selesai
 *    menulis, dan langsung berhenti di pemeriksaan `waktuCheckin` seperti
 *    pemindaian ulang biasa. Inilah yang benar-benar menutup kasus nyatanya:
 *    Passenger menjalankan satu proses Node, dan seluruh HP panitia di ruangan
 *    itu bicara ke proses yang sama.
 * 2. Pembacaan ulang di bawah, untuk penulis di luar proses ini (instance kedua,
 *    atau panitia yang mengetik langsung di spreadsheet).
 *
 * Lapis kedua sendirian tidak cukup, dan itu sebabnya lapis pertama ditambahkan:
 * stempel yang ditulis cuma sedetik presisinya, jadi dua penulis dalam detik
 * yang sama membaca kembali stempel yang identik dengan miliknya dan keduanya
 * mengaku menang.
 */
export function checkInTicket(code: string): Promise<CheckInResult> {
  return checkinBerjalan(code, () => prosesCheckIn(code));
}

async function prosesCheckIn(code: string): Promise<CheckInResult> {
  const { context, registrants, ticketColumns } = await readAll();
  const registrant = registrants.find((entry) => entry.kodeTiket.toUpperCase() === code);

  // Aturannya ada di putuskanCheckIn(), yang murni dan diuji langsung. Yang
  // tersisa di sini efeknya: menstempel sel lalu membacanya kembali.
  const keputusan = putuskanCheckIn(registrant, ticketColumns !== null);
  if (keputusan.status === 'tidak-ditemukan') return { status: 'tidak-ditemukan' };
  // Kedua cabang di bawah butuh barisnya, dan putuskanCheckIn tidak pernah
  // sampai ke sana tanpa itu. TypeScript tidak bisa menyimpulkannya lewat batas
  // fungsi, jadi dinyatakan di sini.
  if (!registrant || !ticketColumns) return { status: 'tidak-ditemukan' };
  if (keputusan.status === 'belum-lunas') return { status: 'belum-lunas', registrant };
  if (keputusan.status === 'sudah-checkin') {
    return { status: 'sudah-checkin', registrant, at: keputusan.at };
  }

  // Tanpa barisMasihSama(), berbeda dengan jalur tulis lain di berkas ini. Jarak
  // antara pembacaan dan tulisan di sini cuma satu perjalanan ke Google, bukan
  // detik-detik jeda kirim, dan ini jalur terpadat saat hari-H: satu pembacaan
  // tambahan per pindaian dibayar dari kuota yang sama dengan pindaian itu.
  const range = `${context.tab}!${columnLetter(ticketColumns.checkin)}${registrant.rowNumber}`;
  // Detik ikut ditulis: dua pemindaian beruntun dalam menit yang sama harus tetap
  // bisa dibedakan saat dibandingkan di bawah.
  const stamp = formatJakarta(new Date(), true);

  await context.sheets.spreadsheets.values.update({
    spreadsheetId: context.spreadsheetId,
    range,
    valueInputOption: 'RAW',
    requestBody: { values: [[stamp]] },
  });
  // Sheet sudah berubah, apa pun hasil pemeriksaan di bawah, jadi panel admin dan
  // penghitung di layar panitia harus melihatnya pada poll berikutnya.
  invalidateRegistrantSnapshot();

  const verify = await context.sheets.spreadsheets.values.get({
    spreadsheetId: context.spreadsheetId,
    range,
    valueRenderOption: 'FORMATTED_VALUE',
  });
  const landed = String(verify.data.values?.[0]?.[0] ?? '').trim();

  if (stempelDirebut(landed, stamp)) {
    return { status: 'sudah-checkin', registrant, at: landed };
  }

  registrant.waktuCheckin = stamp;
  return { status: 'ok', registrant, at: stamp };
}

// columnLetter, parseSheetId, dan formatJakarta pindah ke bootcampSheetFormat.ts
// supaya bisa diuji tanpa menyeret googleapis. Diteruskan dari sini karena
// keduanya sudah jadi bagian permukaan modul ini.
export { columnLetter, formatJakarta, parseSheetId } from './bootcampSheetFormat';
