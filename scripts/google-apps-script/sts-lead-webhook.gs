/**
 * Webhook formulir konsultasi Sinergi Tuntas Solusi: tulis ke Google Sheet +
 * kirim notifikasi email. Dipanggil dari app/api/sts-lead/route.ts lewat
 * STS_SHEET_WEBHOOK_URL.
 *
 * ============================ CARA PASANG ============================
 * 1. Buka Google Sheet tujuan > Extensions > Apps Script.
 * 2. Hapus isi Code.gs, paste seluruh file ini, lalu Save (Ctrl+S).
 * 3. Pilih fungsi `setup` di dropdown atas, klik Run.
 *    Google akan minta izin (Spreadsheet + Gmail) -> Allow.
 *    `setup` bikin tab + header dan mengirim satu email tes ke NOTIFY_EMAIL.
 *    Cek inbox: kalau email tes masuk, notifikasi sudah siap.
 * 4. Deploy > New deployment > pilih tipe "Web app":
 *      - Execute as:      Me
 *      - Who has access:  Anyone
 *    Copy URL yang berakhiran /exec.
 * 5. Isi ke environment Next.js: .env.local (lokal) DAN env cPanel (produksi):
 *      STS_SHEET_WEBHOOK_URL=<url /exec>
 *    Lalu restart aplikasinya.
 * 6. Verifikasi: buka URL /exec di browser. Harus balas
 *    {"ok":true,"service":"sts-lead-webhook",...}
 *
 * ====================== KALAU KODE INI DIUBAH ========================
 * Apps Script tetap menyajikan versi LAMA sampai di-deploy ulang:
 *   Deploy > Manage deployments > ikon pensil > Version: New version > Deploy.
 * URL /exec tidak berubah, jadi env tidak perlu diisi ulang.
 * Kalau menambah fitur yang butuh izin baru (mis. email), jalankan `setup`
 * sekali lagi supaya izinnya diperbarui sebelum deploy.
 */

var SHEET_NAME = 'Lead Sinergi Tuntas Solusi';

/** Tujuan notifikasi. Pisahkan dengan koma kalau mau lebih dari satu alamat. */
var NOTIFY_EMAIL = 'sdbiofficial2023@gmail.com';

// Urutannya mengikuti urutan isian di formulir supaya sheet terbaca seperti
// membaca form itu sendiri. Kolom baru nanti ditambahkan di UJUNG, tidak
// disisipkan di tengah: sheet yang sudah berisi lead tidak bisa disisipi kolom
// tanpa menggeser seluruh data lama.
var HEADERS = [
  'Timestamp',
  'Nama Lengkap',
  'No. WhatsApp',
  'Email',
  'Nama Perusahaan',
  'Ukuran Perusahaan',
  'Industri',
  'Solusi yang Dibutuhkan',
  'Kebutuhan Bisnis',
  'Halaman',
];

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return sheet;
  }

  // Sheet lama: header-nya masih versi sebelum ada kolom baru. Tambahkan sisanya
  // di ujung supaya tidak perlu diedit manual dan baris lama tidak tergeser.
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

/**
 * Baris kosong pertama menurut kolom Timestamp, bukan menurut appendRow().
 *
 * appendRow() menulis setelah baris terakhir yang dianggap TERPAKAI oleh sheet.
 * Begitu sheet-nya dibungkus fitur Table Google Sheets (yang memesan ratusan
 * baris di muka lengkap dengan format), baris pesanan itu ikut terhitung
 * terpakai dan lead baru mendarat jauh di bawah blok kosong. Dari layar admin
 * itu terlihat persis seperti datanya tidak masuk sama sekali.
 *
 * Kolom A dipakai sebagai patokan karena selalu diisi timestamp oleh doPost:
 * format, dropdown, dan rentang tabel tidak mempengaruhinya.
 */
function firstEmptyRow(sheet) {
  var maxRows = sheet.getMaxRows();
  if (maxRows < 2) return 2;

  var timestamps = sheet.getRange(2, 1, maxRows - 1, 1).getValues();
  for (var i = timestamps.length - 1; i >= 0; i--) {
    var value = timestamps[i][0];
    if (value !== '' && value !== null) return i + 3;
  }
  return 2;
}

/** Nomor dari form ditulis manusia; dijadikan link wa.me buat follow up. */
function waLink(whatsapp) {
  var digits = (whatsapp || '').toString().replace(/\D/g, '');
  if (!digits) return '';
  if (digits.charAt(0) === '0') digits = '62' + digits.slice(1);
  return 'https://wa.me/' + digits;
}

function buildEmailHtml(data, sheetUrl) {
  var rows = [
    ['Nama Lengkap', data.nama || '-'],
    ['No. WhatsApp', data.whatsapp || '-'],
    ['Email', data.email || '-'],
    ['Nama Perusahaan', data.perusahaan || '-'],
    ['Ukuran Perusahaan', data.ukuran || '-'],
    ['Industri', data.industri || '-'],
    ['Solusi yang Dibutuhkan', data.solusi || '-'],
    ['Kebutuhan Bisnis', data.kebutuhan || '-'],
  ];

  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#171717;max-width:560px">' +
    '<h2 style="color:#e31e24;margin:0 0 4px">Lead Baru</h2>' +
    '<p style="color:#5c5b5b;margin:0 0 20px">Sinergi Tuntas Solusi</p>' +
    '<table cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">';

  for (var i = 0; i < rows.length; i++) {
    // escapeHtml wajib di sini: isian "Kebutuhan Bisnis" adalah teks bebas dari
    // formulir publik, dan tanpa ini satu tag <img onerror=...> di dalamnya
    // ikut dirender di kotak masuk yang membacanya.
    html +=
      '<tr>' +
      '<td style="border-bottom:1px solid #e4e2e2;color:#5c5b5b;width:40%">' + rows[i][0] + '</td>' +
      '<td style="border-bottom:1px solid #e4e2e2;font-weight:bold">' + escapeHtml(rows[i][1]) + '</td>' +
      '</tr>';
  }

  html += '</table><p style="margin:24px 0 0">';

  var wa = waLink(data.whatsapp);
  if (wa) {
    html +=
      '<a href="' + wa + '" style="background:#e31e24;color:#fff;text-decoration:none;' +
      'padding:12px 20px;border-radius:4px;display:inline-block">Chat via WhatsApp</a>&nbsp;&nbsp;';
  }
  if (sheetUrl) {
    html += '<a href="' + sheetUrl + '" style="color:#e31e24">Buka spreadsheet</a>';
  }

  html += '</p></div>';
  return html;
}

function escapeHtml(value) {
  return (value === null || value === undefined ? '' : String(value))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Notifikasi ke admin. Sengaja dipanggil di dalam try/catch terpisah: kalau
 * kuota email habis atau izin Gmail belum diberikan, lead yang sudah masuk
 * sheet tidak boleh ikut gagal.
 */
function sendNotificationEmail(data, sheetUrl) {
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: 'Lead STS: ' + (data.perusahaan || data.nama || 'Tanpa Nama'),
    htmlBody: buildEmailHtml(data, sheetUrl),
    name: 'Konsultasi Sinergi Tuntas Solusi',
  });
}

function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return jsonOutput({ ok: false, error: 'Request tanpa body JSON.' });
  }

  // Lock supaya dua pengirim barengan nggak nimpa baris yang sama.
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = getSheet();

    var row = [
      data.timestamp ? new Date(data.timestamp) : new Date(),
      data.nama || '-',
      // Awalan tanda kutip supaya nomor WA nggak dianggap angka & kehilangan
      // angka 0 di depan atau berubah jadi notasi ilmiah.
      "'" + (data.whatsapp || '-'),
      data.email || '-',
      data.perusahaan || '-',
      data.ukuran || '-',
      data.industri || '-',
      data.solusi || '-',
      data.kebutuhan || '-',
      data.halaman || '-',
    ];

    var targetRow = firstEmptyRow(sheet);
    // Tabelnya bisa kehabisan baris pesanan; tambah dulu daripada menulis di
    // luar grid dan gagal.
    if (targetRow > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    sheet.getRange(targetRow, 1, 1, row.length).setValues([row]);

    try {
      sendNotificationEmail(data, sheet.getParent().getUrl());
    } catch (mailErr) {
      // Kelihatan di Apps Script > Executions kalau notifikasi gagal.
      console.error('Notifikasi email gagal: ' + mailErr);
    }

    return jsonOutput({ ok: true });
  } catch (err) {
    console.error('doPost gagal: ' + err);
    return jsonOutput({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** Health check: buka URL /exec di browser buat memastikan deployment hidup. */
function doGet() {
  return jsonOutput({
    ok: true,
    service: 'sts-lead-webhook',
    sheet: SHEET_NAME,
    notify: NOTIFY_EMAIL,
  });
}

function jsonOutput(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Jalankan sekali dari editor: memicu layar izin, menyiapkan tab + header,
 * dan mengirim satu email tes supaya ketahuan notifikasi sudah jalan.
 */
function setup() {
  var sheet = getSheet();

  sendNotificationEmail(
    {
      nama: 'Tes Sistem',
      whatsapp: '6281234567890',
      email: 'tes@contoh.com',
      perusahaan: 'PT Contoh Sejahtera',
      ukuran: '11-50 Karyawan',
      industri: 'Produksi',
      solusi: 'ERP',
      kebutuhan: 'Ini kiriman tes dari fungsi setup().',
      halaman: '/sts-landing-page',
    },
    sheet.getParent().getUrl()
  );

  console.log('Setup selesai. Tab "' + SHEET_NAME + '" siap, email tes dikirim ke ' + NOTIFY_EMAIL + '.');
}
