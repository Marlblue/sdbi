/**
 * Webhook formulir konsultasi bisnis SDBI (/konsultasi): tulis satu baris ke
 * Google Sheet. Dipanggil dari app/api/konsultasi/route.ts lewat
 * KONSULTASI_SHEET_WEBHOOK_URL.
 *
 * ============================ CARA PASANG ============================
 * 1. Buka Google Sheet tujuan > Extensions > Apps Script.
 *    Sheet-nya BOLEH sheet baru, terpisah dari Leads dan Pendaftar Bootcamp.
 * 2. Hapus isi Code.gs, paste seluruh file ini, lalu Save (Ctrl+S).
 * 3. Pilih fungsi `setup` di dropdown atas, klik Run, lalu Allow.
 *    `setup` bikin tab "Konsultasi" dan melengkapi header yang kurang.
 * 4. Deploy > New deployment > pilih tipe "Web app":
 *      - Execute as:      Me
 *      - Who has access:  Anyone
 *    Copy URL yang berakhiran /exec ke KONSULTASI_SHEET_WEBHOOK_URL,
 *    di .env.local (lokal) dan di panel env cPanel (produksi, lalu restart app).
 * 5. Verifikasi: panggil /api/diag/config. Bagian `sheets` harus menyebut
 *    service "konsultasi-webhook".
 *
 * ====================== KALAU KODE INI DIUBAH ========================
 * Apps Script tetap menyajikan versi LAMA sampai di-deploy ulang:
 *   Deploy > Manage deployments > ikon pensil > Version: New version > Deploy.
 * URL /exec tidak berubah, jadi env tidak perlu diisi ulang.
 */

var SHEET_NAME = 'Konsultasi';

// Kolom baru ditambahkan di UJUNG, tidak pernah disisipkan di tengah: baris
// yang sudah terisi tidak boleh bergeser kolomnya.
var HEADERS = [
  'Timestamp',
  'Mewakili',
  'Nama Lengkap',
  'Nomor WhatsApp',
  'Email',
  'Nama Bisnis / Perusahaan / Institusi',
  'Jabatan / Peran',
  'Ingin Didiskusikan',
  'Tantangan Utama',
  'Kapan Mulai',
];

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return sheet;
  }

  var existing = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (existing.length < HEADERS.length) {
    var missing = HEADERS.slice(existing.length);
    sheet
      .getRange(1, existing.length + 1, 1, missing.length)
      .setValues([missing])
      .setFontWeight('bold');
  }
  return sheet;
}

function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return jsonOutput({ ok: false, error: 'Request tanpa body JSON.' });
  }

  // Dua kiriman yang tiba bersamaan tidak boleh berebut baris terakhir.
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = getSheet();

    // Nilai teks sudah dinetralkan dari rumus oleh sheetSafe() di server, jadi
    // ditulis apa adanya di sini. Lihat formInput.ts kalau ragu kenapa itu perlu.
    sheet.appendRow([
      data.timestamp ? new Date(data.timestamp) : new Date(),
      data.jenis || '',
      data.nama || '',
      data.whatsapp || '',
      data.email || '',
      data.organisasi || '',
      data.jabatan || '',
      data.topik || '',
      data.tantangan || '',
      data.mulai || '',
    ]);

    return jsonOutput({ ok: true });
  } catch (err) {
    console.error('doPost gagal: ' + err);
    return jsonOutput({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** Health check untuk /api/diag/config. Tidak menulis apa pun. */
function doGet() {
  return jsonOutput({ ok: true, service: 'konsultasi-webhook', sheet: SHEET_NAME });
}

function jsonOutput(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Jalankan sekali dari editor: memicu layar izin dan melengkapi header. */
function setup() {
  getSheet();
  console.log('Setup selesai. Tab "' + SHEET_NAME + '" siap.');
}
