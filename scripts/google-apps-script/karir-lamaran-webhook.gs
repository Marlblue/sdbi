/**
 * Webhook lamaran kerja SDBI (/karir/<slug>): tulis satu baris ke Google Sheet
 * dan kirim notifikasi email ke tim. Dipanggil dari
 * app/api/karir/lamaran/route.ts lewat KARIR_SHEET_WEBHOOK_URL.
 *
 * ============================ CARA PASANG ============================
 * 1. Buka Google Sheet tujuan > Extensions > Apps Script.
 *    Sheet-nya BOLEH sheet baru, terpisah dari Leads, Pendaftar Bootcamp,
 *    dan Konsultasi.
 * 2. Hapus isi Code.gs, paste seluruh file ini, lalu Save (Ctrl+S).
 * 3. Pilih fungsi `setup` di dropdown atas, klik Run, lalu Allow.
 *    Google akan minta izin Spreadsheet + Gmail.
 *    `setup` bikin tab "Pelamar" dan melengkapi header yang kurang.
 * 4. Deploy > New deployment > pilih tipe "Web app":
 *      - Execute as:      Me
 *      - Who has access:  Anyone
 *    Copy URL yang berakhiran /exec ke KARIR_SHEET_WEBHOOK_URL,
 *    di .env.local (lokal) dan di panel env cPanel (produksi, lalu restart app).
 * 5. Verifikasi: panggil /api/diag/config. Bagian `sheets` harus menyebut
 *    service "karir-lamaran-webhook".
 *
 * ===================== PENGAMAN & REKAP HARIAN ======================
 * Project Settings (ikon gerigi) > Script properties > Add script property:
 *   SHARED_SECRET          = sama persis dengan FORMS_SHARED_SECRET di env
 *                            cPanel. WAJIB: selama kosong, semua kiriman
 *                            ditolak "unauthorized".
 *   OPS_ALERT_WEBHOOK_URL  = (opsional) sama persis dengan env cPanel, untuk
 *                            rekap harian ke grup Telegram.
 * Isi SHARED_SECRET SEBELUM menempel versi kode ini. Untuk rekap, pilih fungsi
 * pasangRekapHarian di dropdown lalu Run sekali (setujui izin baru); untuk
 * mencoba tanpa menunggu besok jam 08.00, Run kirimRekapHarian.
 *
 * ====================== KALAU KODE INI DIUBAH ========================
 * Apps Script tetap menyajikan versi LAMA sampai di-deploy ulang:
 *   Deploy > Manage deployments > ikon pensil > Version: New version > Deploy.
 * URL /exec tidak berubah, jadi env tidak perlu diisi ulang.
 * Kalau menambah fitur yang butuh izin baru, jalankan `setup` sekali lagi
 * supaya izinnya diperbarui sebelum deploy.
 */

var SHEET_NAME = 'Pelamar';
var RECAP_TITLE = 'Pelamar karir';

/** Tujuan notifikasi. Pisahkan dengan koma kalau mau lebih dari satu alamat. */
var NOTIFY_EMAIL = 'sdbiofficial2023@gmail.com';

// Kolom baru ditambahkan di UJUNG, tidak pernah disisipkan di tengah: baris
// yang sudah terisi tidak boleh bergeser kolomnya.
var HEADERS = [
  'Timestamp',
  'Posisi',
  'Slug',
  'Divisi',
  'Tipe',
  'Nama Lengkap',
  'Email',
  'Nomor WhatsApp',
  'Domisili',
  'Tautan CV',
  'Tautan Portofolio',
  'Catatan Pelamar',
  'Status Seleksi',
];

/**
 * Kolom terakhir sengaja dibiarkan kosong saat baris ditulis: itu kolom kerja
 * tim, diisi manusia di sheet (Dihubungi, Wawancara, Ditolak). Ditaruh di
 * ujung supaya penambahan kolom berikutnya tidak menimpanya.
 */
var KOLOM_STATUS = HEADERS.length;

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
    if (isUnauthorized(data)) return jsonOutput({ ok: false, error: 'unauthorized' });
    var sheet = getSheet();

    // Nilai teks sudah dinetralkan dari rumus oleh sheetSafe() di server, jadi
    // ditulis apa adanya di sini. Lihat formInput.ts kalau ragu kenapa itu perlu.
    sheet.appendRow([
      data.timestamp ? new Date(data.timestamp) : new Date(),
      data.posisi || '',
      data.slug || '',
      data.divisi || '',
      data.tipe || '',
      data.nama || '',
      data.email || '',
      data.whatsapp || '',
      data.domisili || '',
      data.tautanCv || '',
      data.tautanPortofolio || '',
      data.catatan || '',
      '',
    ]);

    kirimNotifikasi(data);
    return jsonOutput({ ok: true });
  } catch (err) {
    console.error('doPost gagal: ' + err);
    return jsonOutput({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Notifikasi email ke tim.
 *
 * Kegagalannya ditelan dengan sengaja: barisnya sudah tertulis pada titik ini,
 * dan melempar error dari sini membuat server mengira lamarannya hilang lalu
 * meminta pelamar mengirim ulang, yang justru menghasilkan baris dobel.
 */
function kirimNotifikasi(data) {
  try {
    var baris = [
      'Posisi: ' + (data.posisi || '-'),
      'Nama: ' + (data.nama || '-'),
      'Email: ' + (data.email || '-'),
      'WhatsApp: ' + (data.whatsapp || '-'),
      'Domisili: ' + (data.domisili || '-'),
      'CV: ' + (data.tautanCv || '-'),
      'Portofolio: ' + (data.tautanPortofolio || '-'),
      '',
      'Catatan pelamar:',
      data.catatan || '-',
    ];
    MailApp.sendEmail(
      NOTIFY_EMAIL,
      'Lamaran baru: ' + (data.posisi || 'posisi tidak diketahui'),
      baris.join('\n')
    );
  } catch (err) {
    console.error('Notifikasi email gagal: ' + err);
  }
}

/** Health check untuk /api/diag/config. Tidak menulis apa pun. */
function doGet() {
  return jsonOutput({ ok: true, service: 'karir-lamaran-webhook', secret: hasSecret(), sheet: SHEET_NAME });
}

function jsonOutput(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Jalankan sekali dari editor: memicu layar izin dan melengkapi header. */
function setup() {
  var sheet = getSheet();
  sheet.getRange(1, KOLOM_STATUS).setNote('Diisi manual oleh tim: Dihubungi / Wawancara / Ditolak');
  console.log('Setup selesai. Tab "' + SHEET_NAME + '" siap.');
}

/* ---------- Blok bersama: samakan di keempat skrip google-apps-script ---------- */

/** Dilaporkan doGet supaya /api/diag/config bisa memeriksanya tanpa menulis apa pun. */
function hasSecret() {
  return Boolean(PropertiesService.getScriptProperties().getProperty('SHARED_SECRET'));
}

/**
 * Kiriman wajib membawa `token` yang sama persis dengan Script Property
 * SHARED_SECRET (= FORMS_SHARED_SECRET di env cPanel). Tanpa ini siapa pun yang
 * tahu URL /exec bisa menulis baris palsu dan memicu email notifikasi. Properti
 * yang kosong menolak semua kiriman: lebih baik gagal dan ketahuan (server
 * mengabarkannya ke grup tim) daripada diam-diam terbuka.
 */
function isUnauthorized(data) {
  var secret = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET') || '';
  if (!secret) return true;
  return !data || !tokenMatches(data.token, secret);
}

/** Perbandingan yang lamanya tidak bergantung pada isi secret. */
function tokenMatches(candidate, secret) {
  if (typeof candidate !== 'string' || secret.length === 0) return false;
  var diff = candidate.length ^ secret.length;
  for (var i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ secret.charCodeAt(i % secret.length);
  }
  return diff === 0;
}

/**
 * Mengirim satu pesan ke grup Telegram lewat webhook yang sama dengan alert
 * website (app/lib/opsAlert.ts). Alamatnya di Script Property
 * OPS_ALERT_WEBHOOK_URL, sama persis dengan env cPanel. Tidak pernah melempar.
 */
function postToWebhook(text) {
  var url = PropertiesService.getScriptProperties().getProperty('OPS_ALERT_WEBHOOK_URL') || '';
  if (!url) return 'not-configured';
  var body = '[sekolahdigitalbisnis.com] ' + text;
  try {
    var response = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ text: body, content: body }),
      muteHttpExceptions: true,
    });
    return response.getResponseCode() < 300 ? 'sent' : 'failed';
  } catch (err) {
    console.error('Gagal kirim ke webhook: ' + err);
    return 'failed';
  }
}

/** Tanggal kemarin menurut jam Jakarta ("yyyy-MM-dd"), apa pun zona waktu project-nya. */
function yesterdayInJakarta(now) {
  return Utilities.formatDate(new Date(now.getTime() - 24 * 60 * 60 * 1000), 'Asia/Jakarta', 'yyyy-MM-dd');
}

/** Jumlah baris yang kolom Timestamp-nya (kolom A) jatuh di `day`. */
function countRowsOn(sheet, day) {
  if (!sheet || sheet.getLastRow() < 2) return 0;
  var stamps = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
  var count = 0;
  for (var i = 0; i < stamps.length; i++) {
    var value = stamps[i][0];
    if (value instanceof Date && Utilities.formatDate(value, 'Asia/Jakarta', 'yyyy-MM-dd') === day) count++;
  }
  return count;
}

/**
 * Dipanggil trigger harian dari pasangRekapHarian. Tetap dikirim walaupun nol,
 * supaya "tidak ada pesan" tidak tertukar dengan trigger yang mati. Isinya cuma
 * jumlah, tanpa data pengisi.
 */
function kirimRekapHarian() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var day = yesterdayInJakarta(new Date());
  var count = countRowsOn(ss.getSheetByName(SHEET_NAME), day);
  return postToWebhook('Rekap ' + day + ', ' + RECAP_TITLE + ': ' + count + '\n' + ss.getUrl());
}

/**
 * Jalankan SEKALI dari editor untuk memasang rekap harian jam 08.00 WIB.
 * Trigger lama dihapus dulu, jadi aman dijalankan ulang tanpa rekap dobel.
 */
function pasangRekapHarian() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'kirimRekapHarian') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('kirimRekapHarian').timeBased().atHour(8).everyDays(1).inTimezone('Asia/Jakarta').create();
}
