/**
 * Preflight e-tiket bootcamp: memastikan spreadsheet benar-benar terbaca
 * SEBELUM panel admin dipakai.
 *
 *   node scripts/cek-sheet-tiket.mjs
 *
 * Ada karena kegagalannya semua terlihat sama dari layar: ID salah, sheet belum
 * di-share, tab salah nama, dan kolom status yang judulnya berubah semuanya
 * muncul sebagai satu halaman "Tiket Belum Bisa Ditampilkan". Skrip ini
 * memisahkan keempatnya dan menyebut persis mana yang harus dibetulkan.
 *
 * Hanya membaca: tidak menerbitkan kode, tidak mengirim WhatsApp, tidak menulis
 * satu sel pun.
 */

import fs from 'node:fs';
import path from 'node:path';
import { google } from 'googleapis';
// Aturan lunas diambil dari aplikasinya sendiri, bukan ditulis ulang di sini.
// Salinan lama membaca "belum lunas" sebagai lunas, jadi skrip ini melaporkan
// angka yang berbeda dari yang dilihat panel admin. Node 24 memuat berkas .ts
// langsung lewat type stripping bawaannya.
import { isPaidValue } from '../app/lib/bootcampSheetFormat.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

/**
 * Parser .env seadanya. Sengaja tidak memakai dotenv: skrip ini dipakai justru
 * saat konfigurasi sedang dicurigai, jadi lebih baik ia tidak bergantung pada
 * dependency yang bisa ikut hilang.
 */
function loadEnv(file) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) return;
  for (const line of fs.readFileSync(full, 'utf-8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!match) continue;
    const value = match[2].trim().replace(/^["']|["']$/g, '');
    if (!(match[1] in process.env)) process.env[match[1]] = value;
  }
}

loadEnv('.env.local');
loadEnv('.env.production.local');

const ok = (msg) => console.log(`  OK    ${msg}`);
const bad = (msg) => console.log(`  GAGAL ${msg}`);
const info = (msg) => console.log(`    ${msg}`);

function fail(judul, ...saran) {
  console.log('');
  bad(judul);
  for (const baris of saran) info(baris);
  console.log('');
  process.exit(1);
}

console.log('\n=== Preflight E-Tiket Bootcamp ===\n');

// --- 1. Variabel env ---
console.log('1. Konfigurasi');

/** Sama seperti parseSheetId() di app/lib/bootcampSheet.ts, lihat catatan di sana. */
function parseSheetId(raw) {
  const value = raw.trim();
  const fromUrl = value.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (fromUrl) return fromUrl[1];
  return value.split('/')[0].split('?')[0];
}

const configured = process.env.BOOTCAMP_SHEET_ID;
const sheetId = configured ? parseSheetId(configured) : '';
if (!sheetId) {
  fail(
    'BOOTCAMP_SHEET_ID belum diisi di .env.local',
    'Buka spreadsheet pendaftar di browser, salin potongan URL antara /d/ dan /edit:',
    '  docs.google.com/spreadsheets/d/<INI_YANG_DISALIN>/edit#gid=0',
    'Lalu isikan ke .env.local sebagai BOOTCAMP_SHEET_ID=...'
  );
}
ok(`BOOTCAMP_SHEET_ID terisi (${sheetId.length} karakter)`);
if (sheetId !== configured.trim()) {
  info(`· ekor URL diabaikan, yang dipakai: ${sheetId}`);
}

const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
if (!rawKey) fail('GOOGLE_SERVICE_ACCOUNT_KEY belum diisi di .env.local');

let creds;
try {
  creds = JSON.parse(Buffer.from(rawKey, 'base64').toString('utf-8'));
} catch {
  fail('GOOGLE_SERVICE_ACCOUNT_KEY tidak bisa di-decode, kemungkinan tersalin terpotong.');
}
ok(`Service account: ${creds.client_email}`);

for (const name of ['BOOTCAMP_CHECKIN_KEY', 'BOOTCAMP_ADMIN_KEY']) {
  if (process.env[name]) ok(`${name} terisi`);
  else bad(`${name} belum diisi: halaman terkait akan menolak semua kunci`);
}

// --- 2. Akses spreadsheet ---
console.log('\n2. Akses spreadsheet');

const auth = new google.auth.GoogleAuth({
  credentials: { client_email: creds.client_email, private_key: creds.private_key },
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});
const sheets = google.sheets({ version: 'v4', auth });

let meta;
try {
  const response = await sheets.spreadsheets.get({
    spreadsheetId: sheetId,
    fields: 'properties.title,sheets.properties.title',
  });
  meta = response.data;
} catch (err) {
  const status = err?.status ?? err?.code;
  if (status === 403) {
    fail(
      'Spreadsheet ditemukan, tapi service account belum diberi akses.',
      'Buka spreadsheet > tombol Bagikan > undang alamat ini sebagai EDITOR:',
      `  ${creds.client_email}`,
      'Harus Editor, bukan Viewer: sistem perlu menulis kode tiket & check-in.'
    );
  }
  if (status === 404) {
    fail(
      'Spreadsheet dengan ID itu tidak ada.',
      'BOOTCAMP_SHEET_ID kemungkinan salah salin. Ambil ulang dari URL di browser,',
      'bagian antara /d/ dan /edit, bukan angka gid di belakang.'
    );
  }
  fail(`Gagal menghubungi Google Sheets: ${err?.message ?? String(err)}`);
}

ok(`Spreadsheet terbaca: "${meta.properties.title}"`);

const tabs = meta.sheets.map((sheet) => sheet.properties.title);
const wantedTab = process.env.BOOTCAMP_SHEET_TAB || 'Pendaftar Bootcamp';
if (!tabs.includes(wantedTab)) {
  fail(
    `Tab "${wantedTab}" tidak ada di spreadsheet ini.`,
    `Tab yang tersedia: ${tabs.join(', ')}`,
    'Kalau nama tabnya memang beda, set BOOTCAMP_SHEET_TAB di .env.local.'
  );
}
ok(`Tab "${wantedTab}" ditemukan`);

// --- 3. Kolom ---
console.log('\n3. Kolom yang dibutuhkan');

const { data } = await sheets.spreadsheets.values.get({
  spreadsheetId: sheetId,
  range: `${wantedTab}!A1:BZ`,
  valueRenderOption: 'FORMATTED_VALUE',
});

const rows = data.values ?? [];
if (rows.length === 0) fail(`Tab "${wantedTab}" kosong sama sekali.`);

const norm = (value) => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const headers = rows[0].map(norm);
const columnLetter = (index) => {
  let letter = '';
  for (let n = index; n >= 0; n = Math.floor(n / 26) - 1) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
  }
  return letter;
};
const find = (prefix) => headers.findIndex((header) => header.startsWith(prefix));

const required = [
  ['nama lengkap', 'Nama Lengkap'],
  ['no. whatsapp', 'No. WhatsApp'],
  ['status pembayaran', 'Status Pembayaran'],
];

const index = {};
for (const [prefix, label] of required) {
  const at = find(prefix);
  if (at === -1) {
    fail(
      `Kolom "${label}" tidak ditemukan di baris header.`,
      `Judul kolom yang terbaca: ${rows[0].filter(Boolean).join(' | ')}`,
      'Judulnya boleh berbeda huruf besar-kecil, tapi harus diawali teks di atas.'
    );
  }
  index[prefix] = at;
  ok(`${label} -> kolom ${columnLetter(at)}`);
}

for (const [prefix, label] of [
  ['kode tiket', 'Kode Tiket'],
  ['tiket terkirim', 'Tiket Terkirim'],
  ['waktu check-in', 'Waktu Check-in'],
]) {
  const at = find(prefix);
  index[prefix] = at;
  if (at === -1) info(`· ${label} belum ada, akan dibuat otomatis di ujung kanan sheet`);
  else ok(`${label} -> kolom ${columnLetter(at)}`);
}

// --- 4. Isi ---
console.log('\n4. Data peserta');

const cell = (row, at) => (at === -1 ? '' : String(row[at] ?? '').trim());
const peserta = rows.slice(1).filter((row) => cell(row, index['nama lengkap']));
const lunas = peserta.filter((row) => isPaidValue(cell(row, index['status pembayaran'])));

ok(`${peserta.length} pendaftar terbaca`);
ok(`${lunas.length} di antaranya bertanda lunas`);
ok(`${lunas.filter((row) => cell(row, index['kode tiket'])).length} sudah punya kode tiket`);
ok(`${peserta.filter((row) => cell(row, index['waktu check-in'])).length} sudah check-in`);

if (lunas.length === 0) {
  console.log('');
  info('Belum ada baris bertanda lunas, jadi "Terbitkan Kode" belum akan menghasilkan apa pun.');
  info('Untuk mencoba, isi "Sudah bayar" di kolom Status Pembayaran pada satu baris uji.');
}

console.log('\n=== Semua siap. Buka /admin/tiket-bootcamp ===\n');
