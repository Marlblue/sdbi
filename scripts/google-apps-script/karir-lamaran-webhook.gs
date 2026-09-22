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
 * ====================== KALAU KODE INI DIUBAH ========================
 * Apps Script tetap menyajikan versi LAMA sampai di-deploy ulang:
 *   Deploy > Manage deployments > ikon pensil > Version: New version > Deploy.
 * URL /exec tidak berubah, jadi env tidak perlu diisi ulang.
 * Kalau menambah fitur yang butuh izin baru, jalankan `setup` sekali lagi
 * supaya izinnya diperbarui sebelum deploy.
 */

var SHEET_NAME = 'Pelamar';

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
  return jsonOutput({ ok: true, service: 'karir-lamaran-webhook', sheet: SHEET_NAME });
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
