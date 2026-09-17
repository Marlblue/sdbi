/**
 * Webhook lead SDBI (chat widget dan CTAForm): tulis satu baris ke Google Sheet.
 * Dipanggil dari app/api/chat-lead/route.ts lewat GOOGLE_SHEET_WEBHOOK_URL.
 *
 * ============================ CARA PASANG ============================
 * 1. Buka Google Sheet tujuan > Extensions > Apps Script.
 * 2. Hapus isi Code.gs, paste seluruh file ini, lalu Save (Ctrl+S).
 * 3. Pilih fungsi `setup` di dropdown atas, klik Run, lalu Allow.
 *    `setup` bikin tab "Leads" dan melengkapi header yang kurang.
 * 4. Deploy > New deployment > pilih tipe "Web app":
 *      - Execute as:      Me
 *      - Who has access:  Anyone
 *    Copy URL yang berakhiran /exec ke GOOGLE_SHEET_WEBHOOK_URL.
 * 5. Verifikasi: panggil /api/diag/config. Bagian `sheets` harus menyebut
 *    service "chat-lead-webhook".
 *
 * ====================== KALAU KODE INI DIUBAH ========================
 * Apps Script tetap menyajikan versi LAMA sampai di-deploy ulang:
 *   Deploy > Manage deployments > ikon pensil > Version: New version > Deploy.
 * URL /exec tidak berubah, jadi env tidak perlu diisi ulang.
 *
 * Versi sebelumnya hanya menulis timestamp, halaman, dan pesan, padahal route
 * mengirim nama, nomor WhatsApp, email, layanan, dan sumber. Isian kontaknya
 * tidak pernah sampai ke sheet, dan karena skrip itu tidak pernah membalas
 * {"ok":false}, server juga tidak pernah tahu.
 */

var SHEET_NAME = 'Leads';

// Tiga kolom pertama sama persis dengan header versi lama, dan kolom baru
// ditambahkan di ujung: sheet yang sudah berisi lead tidak boleh bergeser.
// "Pesan" dipertahankan karena baris lama mengisinya.
var HEADERS = [
  'Timestamp',
  'Halaman',
  'Pesan',
  'Nama',
  'No. WhatsApp',
  'Email',
  'Layanan',
  'Sumber',
  // Atribusi kampanye dari klik iklan terakhir (lihat app/lib/atribusi.ts).
  // "Sumber" di atas adalah jawaban pengisi ("tahu dari mana"); yang di bawah
  // ini dibaca dari URL iklannya, jadi keduanya sengaja dipisah.
  'UTM Source',
  'UTM Medium',
  'UTM Campaign',
  'UTM Content',
  'UTM Term',
  'Click ID',
  'Halaman Pendaratan',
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

  // Dua lead yang tiba bersamaan tidak boleh berebut baris terakhir.
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = getSheet();

    // Nilai teks sudah dinetralkan dari rumus oleh sheetSafe() di server, jadi
    // ditulis apa adanya di sini.
    sheet.appendRow([
      data.timestamp ? new Date(data.timestamp) : new Date(),
      data.page || '',
      data.message || '',
      data.nama || '',
      data.phone || '',
      data.email || '',
      data.layanan || '',
      data.sumber || '',
      data.utmSource || '',
      data.utmMedium || '',
      data.utmCampaign || '',
      data.utmContent || '',
      data.utmTerm || '',
      data.clickId || '',
      data.halamanPendaratan || '',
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
  return jsonOutput({ ok: true, service: 'chat-lead-webhook', sheet: SHEET_NAME });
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
