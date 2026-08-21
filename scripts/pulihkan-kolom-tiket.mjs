/**
 * Perbaikan sekali pakai: mengembalikan kolom yang salah diklaim sistem tiket.
 *
 *   node scripts/pulihkan-kolom-tiket.mjs           (dry run — tidak menulis)
 *   node scripts/pulihkan-kolom-tiket.mjs --apply   (menulis)
 *
 * Versi pertama ensureTicketColumns() memilih kolom kosong hanya dengan melihat
 * baris judul, lalu memasang "Kode Tiket"/"Tiket Terkirim"/"Waktu Check-in" di
 * atas kolom tak berjudul yang ternyata sudah berisi catatan manual tim. Skrip
 * ini menghapus JEJAK SISTEM saja — judul yang persis sama dengan yang dipasang
 * kode, dan nilai yang berpola kode tiket atau stempel waktu check-in. Catatan
 * manusia dibiarkan utuh, apa pun isinya.
 */

import fs from 'node:fs';
import path from 'node:path';
import { google } from 'googleapis';

const ROOT = path.resolve(import.meta.dirname, '..');
const APPLY = process.argv.includes('--apply');

for (const file of ['.env.local']) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) continue;
  for (const line of fs.readFileSync(full, 'utf-8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (match && !(match[1] in process.env)) {
      process.env[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
    }
  }
}

const TITLES = ['Kode Tiket', 'Tiket Terkirim', 'Waktu Check-in'];
const TICKET_CODE = /^SDBI-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;
/** Stempel yang ditulis formatJakarta(): 21/08/2026 10.52.10 */
const STAMP = /^\d{2}\/\d{2}\/\d{4} \d{2}\.\d{2}(\.\d{2})?$/;

const parseSheetId = (raw) => {
  const value = raw.trim();
  const fromUrl = value.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return fromUrl ? fromUrl[1] : value.split('/')[0].split('?')[0];
};

const spreadsheetId = parseSheetId(process.env.BOOTCAMP_SHEET_ID ?? '');
const tab = process.env.BOOTCAMP_SHEET_TAB || 'Pendaftar Bootcamp';
const creds = JSON.parse(Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY, 'base64').toString());

const auth = new google.auth.GoogleAuth({
  credentials: { client_email: creds.client_email, private_key: creds.private_key },
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});
const sheets = google.sheets({ version: 'v4', auth });

const letter = (index) => {
  let out = '';
  for (let n = index; n >= 0; n = Math.floor(n / 26) - 1) out = String.fromCharCode((n % 26) + 65) + out;
  return out;
};

const { data } = await sheets.spreadsheets.values.get({
  spreadsheetId,
  range: `${tab}!A1:BZ`,
  valueRenderOption: 'FORMATTED_VALUE',
});

const rows = data.values ?? [];
const header = rows[0] ?? [];
const cell = (row, col) => String(rows[row]?.[col] ?? '').trim();

const clears = [];
const kept = [];

for (const title of TITLES) {
  const col = header.findIndex((value) => String(value ?? '').trim() === title);
  if (col === -1) continue;

  clears.push({ ref: `${letter(col)}1`, was: title, why: 'judul dipasang sistem' });

  for (let row = 1; row < rows.length; row += 1) {
    const value = cell(row, col);
    if (!value) continue;
    const nama = cell(row, 1);
    if (TICKET_CODE.test(value) || STAMP.test(value)) {
      clears.push({ ref: `${letter(col)}${row + 1}`, was: value, why: `kode/stempel sistem (${nama})` });
    } else {
      kept.push({ ref: `${letter(col)}${row + 1}`, was: value, nama });
    }
  }
}

console.log(`\n=== Pulihkan kolom tiket ${APPLY ? '(MENULIS)' : '(dry run)'} ===\n`);

console.log(`Akan dikosongkan (${clears.length}):`);
for (const item of clears) console.log(`  ${item.ref.padEnd(5)} "${item.was}"  — ${item.why}`);

console.log(`\nDibiarkan utuh — catatan manusia (${kept.length}):`);
for (const item of kept) console.log(`  ${item.ref.padEnd(5)} "${item.was}"  — ${item.nama}`);

if (!APPLY) {
  console.log('\nDry run. Jalankan ulang dengan --apply untuk benar-benar menulis.\n');
  process.exit(0);
}

if (clears.length > 0) {
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: 'RAW',
      data: clears.map((item) => ({ range: `${tab}!${item.ref}`, values: [['']] })),
    },
  });
}

console.log(`\n${clears.length} sel dikosongkan. Kolom U/V/W kembali seperti semula.\n`);
