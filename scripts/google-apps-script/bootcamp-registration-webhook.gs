/**
 * Webhook pendaftaran Bootcamp: tulis ke Google Sheet + kirim notifikasi email.
 * Dipanggil dari app/api/bootcamp-registration/route.ts lewat
 * BOOTCAMP_SHEET_WEBHOOK_URL.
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
 *      BOOTCAMP_SHEET_WEBHOOK_URL=<url /exec>
 *    Lalu restart aplikasinya.
 * 6. Verifikasi: buka URL /exec di browser. Harus balas
 *    {"ok":true,"service":"bootcamp-registration-webhook",...}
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
 * Kalau menambah fitur yang butuh izin baru (mis. email), jalankan `setup`
 * sekali lagi supaya izinnya diperbarui sebelum deploy.
 */

var SHEET_NAME = 'Pendaftar Bootcamp';
var RECAP_TITLE = 'Pendaftar Bootcamp';

/** Tujuan notifikasi. Pisahkan dengan koma kalau mau lebih dari satu alamat. */
var NOTIFY_EMAIL = 'sdbiofficial2023@gmail.com';

var EVENT_NAME = 'Eksklusif Bootcamp AI SEO Digital Marketing Bandung';

// "Jenis Kelamin" sengaja ditaruh paling belakang, bukan di sebelah nama:
// sheet yang sudah berisi pendaftar tidak bisa disisipi kolom di tengah tanpa
// menggeser data lama. Kolom baru di ujung bikin baris lama tetap sejajar,
// hanya kosong di kolom terakhir.
var HEADERS = [
  'Timestamp',
  'Nama Lengkap',
  'No. WhatsApp',
  'Nama Usaha',
  'Domisili',
  'Jenis Usaha',
  'Jumlah Karyawan',
  'Lama Usaha',
  'Omzet per Bulan',
  'Jenis Kelamin',
];

// Terjemahan kode dropdown -> label yang kebaca di sheet
var LABELS = {
  jenisKelamin: {
    'laki-laki': 'Laki-laki',
    perempuan: 'Perempuan',
  },
  jenisUsaha: {
    kuliner: 'Kuliner (F&B)',
    fashion: 'Fashion & Apparel',
    jasa: 'Jasa / Layanan',
    retail: 'Retail / Produk Fisik',
    digital: 'Produk Digital / SaaS',
    lainnya: 'Lainnya',
  },
  jumlahKaryawan: {
    '1-4': '1-4 Orang',
    '5-19': '5-19 Orang',
    '20-49': '20-49 Orang',
    '50-99': '50-99 Orang',
    '100+': '100+ Orang',
  },
  lamaUsaha: {
    '<1': '< 1 Tahun',
    '1-2': '1-2 Tahun',
    '3-5': '3-5 Tahun',
    '6-10': '6-10 Tahun',
    '>10': '> 10 Tahun',
  },
  omzet: {
    '<10jt': '< Rp10 juta',
    '10-50jt': 'Rp10-50 juta',
    '50-100jt': 'Rp50-100 juta',
    '100-500jt': 'Rp100-500 juta',
    '>500jt': '> Rp500 juta',
  },
};

function label(field, value) {
  if (!value) return '-';
  var map = LABELS[field] || {};
  return map[value] || value;
}

/**
 * Kalau pendaftar pilih "Lainnya", form ikut mengirim isian bebasnya.
 * Digabung ke kolom yang sama supaya sheet yang sudah jalan tidak perlu
 * ditambah kolom baru (header lama tetap cocok dengan baris baru).
 */
function jenisUsahaText(data) {
  var detail = (data.jenisUsahaLainnya || '').toString().trim();
  if (data.jenisUsaha === 'lainnya' && detail) {
    return 'Lainnya - ' + detail;
  }
  return label('jenisUsaha', data.jenisUsaha);
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  // Tulis header sekali saja kalau sheet masih kosong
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
 * appendRow() menulis setelah baris terakhir yang dianggap TERPAKAI oleh sheet,
 * dan sheet ini dibungkus fitur Table Google Sheets yang memesan ~1000 baris di
 * muka lengkap dengan format dan dropdown. Baris pesanan itu ikut terhitung
 * terpakai, jadi pendaftar baru mendarat di bawah seluruh blok kosong (baris
 * 972) sementara pendaftar sebelumnya ada di baris 40-an. Dari layar admin itu
 * terlihat persis seperti datanya tidak masuk sama sekali.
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

/** Nomor dari form sudah berformat 62xxx; dijadikan link wa.me buat follow up. */
function waLink(whatsapp) {
  var digits = (whatsapp || '').toString().replace(/\D/g, '');
  return digits ? 'https://wa.me/' + digits : '';
}

function buildEmailHtml(data, sheetUrl) {
  var rows = [
    ['Nama Lengkap', data.nama || '-'],
    ['No. WhatsApp', data.whatsapp || '-'],
    ['Nama Usaha', data.namaUsaha || '-'],
    ['Domisili', data.domisili || '-'],
    ['Jenis Usaha', jenisUsahaText(data)],
    ['Jumlah Karyawan', label('jumlahKaryawan', data.jumlahKaryawan)],
    ['Lama Usaha', label('lamaUsaha', data.lamaUsaha)],
    ['Omzet per Bulan', label('omzet', data.omzet)],
    ['Jenis Kelamin', label('jenisKelamin', data.jenisKelamin)],
  ];

  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#0b1c30;max-width:560px">' +
    '<h2 style="color:#01072b;margin:0 0 4px">Pendaftar Baru</h2>' +
    '<p style="color:#46464e;margin:0 0 20px">' + EVENT_NAME + '</p>' +
    '<table cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">';

  for (var i = 0; i < rows.length; i++) {
    html +=
      '<tr>' +
      '<td style="border-bottom:1px solid #E2E8F0;color:#46464e;width:40%">' + rows[i][0] + '</td>' +
      '<td style="border-bottom:1px solid #E2E8F0;font-weight:bold">' + rows[i][1] + '</td>' +
      '</tr>';
  }

  html += '</table><p style="margin:24px 0 0">';

  var wa = waLink(data.whatsapp);
  if (wa) {
    html +=
      '<a href="' + wa + '" style="background:#01072b;color:#fff;text-decoration:none;' +
      'padding:12px 20px;border-radius:8px;display:inline-block">Chat via WhatsApp</a>&nbsp;&nbsp;';
  }
  if (sheetUrl) {
    html += '<a href="' + sheetUrl + '" style="color:#01072b">Buka spreadsheet</a>';
  }

  html += '</p></div>';
  return html;
}

/**
 * Notifikasi ke admin. Sengaja dipanggil di dalam try/catch terpisah:
 * kalau kuota email habis atau izin Gmail belum diberikan, data pendaftar
 * yang sudah masuk sheet tidak boleh ikut gagal.
 */
function sendNotificationEmail(data, sheetUrl) {
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: 'Pendaftar Bootcamp: ' + (data.nama || 'Tanpa Nama'),
    htmlBody: buildEmailHtml(data, sheetUrl),
    name: 'Pendaftaran Bootcamp SDBI',
  });
}

function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return jsonOutput({ ok: false, error: 'Request tanpa body JSON.' });
  }

  // Lock supaya dua pendaftar barengan nggak nimpa baris yang sama
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var data = JSON.parse(e.postData.contents);
    if (isUnauthorized(data)) return jsonOutput({ ok: false, error: 'unauthorized' });
    var sheet = getSheet();

    var row = [
      data.timestamp ? new Date(data.timestamp) : new Date(),
      data.nama || '-',
      // Awalan tanda kutip supaya nomor WA nggak dianggap angka & kehilangan angka 0/62
      "'" + (data.whatsapp || '-'),
      data.namaUsaha || '-',
      data.domisili || '-',
      jenisUsahaText(data),
      label('jumlahKaryawan', data.jumlahKaryawan),
      label('lamaUsaha', data.lamaUsaha),
      label('omzet', data.omzet),
      label('jenisKelamin', data.jenisKelamin),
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
    service: 'bootcamp-registration-webhook', secret: hasSecret(),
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
      jenisKelamin: 'laki-laki',
      namaUsaha: 'Contoh Usaha',
      domisili: 'Bandung',
      jenisUsaha: 'lainnya',
      jenisUsahaLainnya: 'Agrikultur',
      jumlahKaryawan: '1-4',
      lamaUsaha: '1-2',
      omzet: '10-50jt',
    },
    sheet.getParent().getUrl()
  );

  console.log('Setup selesai. Tab "' + SHEET_NAME + '" siap, email tes dikirim ke ' + NOTIFY_EMAIL + '.');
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
