import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  columnLetter,
  formatJakarta,
  isPaidValue,
  normalizeHeader,
  parseSheetId,
  urutanCheckin,
} from '../app/lib/bootcampSheetFormat.ts';

/**
 * Yang diurutkan dengan ini adalah daftar "hadir terbaru" yang ditatap panitia
 * di meja registrasi, dan formatnya datang dari formatJakarta() di berkas yang
 * sama, jadi keduanya harus tetap sejalan.
 */
describe('urutanCheckin', () => {
  it('mengurutkan tanggal dengan benar, bukan menurut abjad', () => {
    const stempel = [
      formatJakarta(new Date('2026-08-25T02:14:03Z'), true),
      formatJakarta(new Date('2026-09-09T02:14:03Z'), true),
      formatJakarta(new Date('2026-08-09T02:14:03Z'), true),
    ];
    const urut = stempel.slice().sort((a, b) => urutanCheckin(a).localeCompare(urutanCheckin(b)));
    assert.deepEqual(urut, [stempel[2], stempel[0], stempel[1]]);
  });

  /** Dua pemindaian beruntun dalam menit yang sama harus tetap bisa dibedakan. */
  it('ikut membandingkan detik', () => {
    const lebihDulu = urutanCheckin('25/08/2026 09.14.03');
    const berikutnya = urutanCheckin('25/08/2026 09.14.41');
    assert.ok(lebihDulu < berikutnya, lebihDulu + ' harusnya sebelum ' + berikutnya);
  });

  /** Stempel lama tanpa detik tidak boleh melompat ke urutan yang salah. */
  it('menganggap stempel tanpa detik sebagai detik ke-nol', () => {
    assert.equal(urutanCheckin('25/08/2026 09.14'), '20260825091400');
  });

  /**
   * Sel yang isinya catatan panitia, bukan stempel, harus jatuh ke bawah dan
   * tidak boleh mengacaukan pembandingnya.
   */
  it('menjawab string kosong untuk sel yang bukan stempel', () => {
    assert.equal(urutanCheckin(''), '');
    assert.equal(urutanCheckin('hadir'), '');
    assert.equal(urutanCheckin('25/08'), '');
  });
});

/**
 * Salah satu huruf di sini berarti stempel check-in atau kode tiket mendarat di
 * kolom yang salah, menimpa isian panitia tanpa satu pun error.
 */
describe('columnLetter', () => {
  it('maps the boundaries where the letter count rolls over', () => {
    assert.equal(columnLetter(0), 'A');
    assert.equal(columnLetter(25), 'Z');
    assert.equal(columnLetter(26), 'AA');
    assert.equal(columnLetter(27), 'AB');
    assert.equal(columnLetter(51), 'AZ');
    assert.equal(columnLetter(52), 'BA');
    // Rentang yang dibaca loadContext() berhenti di BZ, jadi ini batas nyatanya.
    assert.equal(columnLetter(77), 'BZ');
    assert.equal(columnLetter(701), 'ZZ');
    assert.equal(columnLetter(702), 'AAA');
  });
});

/**
 * Sel status dibaca apa adanya dari tulisan tangan panitia, dan hasilnya
 * memutuskan siapa yang menerima tiket serta siapa yang boleh masuk pintu.
 */
describe('isPaidValue', () => {
  it('accepts the ways the team actually writes it', () => {
    for (const value of [
      'Sudah Bayar',
      'sudah bayar',
      '  SUDAH   BAYAR  ',
      'Lunas',
      'lunas transfer BCA',
      'sudah bayar / lunas',
    ]) {
      assert.equal(isPaidValue(value), true, `seharusnya lunas: "${value}"`);
    }
  });

  it('refuses everything that is not a confirmation', () => {
    for (const value of ['', '   ', 'belum bayar', 'Belum', 'menunggu transfer', 'batal']) {
      assert.equal(isPaidValue(value), false, `seharusnya belum lunas: "${value}"`);
    }
  });

  /**
   * Ini dulunya batasan yang sengaja dibiarkan dan dikunci di sini apa adanya:
   * penyaringnya berbasis "mengandung", jadi "belum lunas" ikut terbaca lunas.
   * Uji itu memang meminta perubahannya diambil sadar, dan inilah keputusannya.
   *
   * Yang membalikkannya adalah arah gagalnya. Sel ini memutuskan siapa yang
   * menerima tiket, siapa yang boleh masuk pintu, dan siapa yang ikut terbit
   * sertifikat atas dasar 'lunas'. Membaca kalimat negatif sebagai sudah bayar
   * berarti gagal ke arah yang memberi barang gratis tanpa satu baris pun yang
   * menunjukkannya, sementara gagal ke arah sebaliknya cuma berarti panitia
   * merapikan tulisan di satu sel.
   */
  it('menolak kalimat negatif walau memuat kata "lunas"', () => {
    for (const value of [
      'belum lunas',
      'Belum Lunas',
      'BELUM LUNAS',
      'blm lunas',
      'belm lunas',
      'tidak lunas',
      'batal, sudah bayar tapi minta refund',
    ]) {
      assert.equal(isPaidValue(value), false, `seharusnya TIDAK lunas: "${value}"`);
    }
  });

  /**
   * Penolakan di atas dibatasi pada batas kata, supaya keterangan yang kebetulan
   * memuat rangkaian hurufnya tidak ikut membatalkan baris yang sah.
   */
  it('tidak ikut menolak keterangan yang cuma memuat huruf yang sama', () => {
    // "Bukalapak" memuat "buka", bukan kata "bukan"; "Tidakah" bukan kata
    // "tidak". Tanpa batas kata, keduanya membatalkan baris yang sah.
    assert.equal(isPaidValue('lunas, tf via Bukalapak'), true);
    assert.equal(isPaidValue('sudah bayar, Tidakah Jaya Store'), true);
  });
});

describe('normalizeHeader', () => {
  it('flattens the ways a header cell gets typed', () => {
    assert.equal(normalizeHeader('Nama Lengkap'), 'nama lengkap');
    assert.equal(normalizeHeader('  NO.   WhatsApp '), 'no. whatsapp');
    // Judul dua baris di dalam satu sel: dicocokkan sebagai awalan oleh pemanggil.
    assert.equal(
      normalizeHeader('Status Pembayaran\nMas Ronny yang isi'),
      'status pembayaran mas ronny yang isi'
    );
    assert.equal(normalizeHeader(''), '');
  });
});

/**
 * Nilai ini disalin manusia dari address bar, dan ekor yang ikut tersalin
 * membuat Google membalas 404 yang di layar terbaca sebagai "sheet tidak ada".
 */
describe('parseSheetId', () => {
  const ID = '1r3qAbC_dEf-123';

  it('pulls the id out of every shape it gets pasted in', () => {
    for (const raw of [
      ID,
      `  ${ID}  `,
      `${ID}/edit?gid=0`,
      `${ID}?hl=id`,
      `https://docs.google.com/spreadsheets/d/${ID}/edit?hl=id&gid=0#gid=0`,
      `https://docs.google.com/spreadsheets/d/${ID}`,
    ]) {
      assert.equal(parseSheetId(raw), ID, `gagal mengurai: "${raw}"`);
    }
  });
});

/**
 * Stempel ini ditulis sebagai teks ke sheet lalu dibandingkan kembali apa
 * adanya oleh prosesCheckIn untuk memutuskan siapa yang menang saat dua panitia
 * memindai tiket yang sama, jadi bentuknya tidak boleh bergeser.
 */
describe('formatJakarta', () => {
  // 2026-08-25T02:14:03Z = 09.14.03 WIB, hari yang sama.
  const saat = new Date('2026-08-25T02:14:03Z');

  it('writes WIB in the fixed shape the sheet is read back with', () => {
    assert.equal(formatJakarta(saat), '25/08/2026 09.14');
    assert.equal(formatJakarta(saat, true), '25/08/2026 09.14.03');
  });

  /** Tengah malam WIB harus 00, bukan 24: perbandingan teksnya ikut rusak kalau tidak. */
  it('uses a 24-hour clock that starts at 00', () => {
    assert.equal(formatJakarta(new Date('2026-08-24T17:00:00Z'), true), '25/08/2026 00.00.00');
  });

  /**
   * Zona server tidak ikut menentukan: acaranya di Jakarta dan sheet-nya dibaca
   * panitia di Jakarta, jadi stempel sore hari UTC tetap harus jatuh di tanggal
   * WIB-nya, bukan tanggal UTC.
   */
  it('stamps the Jakarta date even when UTC is still on the previous day', () => {
    assert.equal(formatJakarta(new Date('2026-08-24T20:30:00Z')), '25/08/2026 03.30');
  });
});
