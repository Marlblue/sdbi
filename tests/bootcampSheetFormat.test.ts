import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  columnLetter,
  formatJakarta,
  identitasMasihSama,
  isPaidValue,
  kekuranganKolom,
  normalizeHeader,
  parseSheetId,
  pilihKolom,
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

/**
 * "lunas" di tengah kata dan pembayaran yang belum penuh. Keduanya dulu
 * menerbitkan tiket dan meloloskan check-in.
 */
describe('isPaidValue: pembayaran belum penuh', () => {
  it('tidak membaca pelunasan yang masih ditunggu sebagai lunas', () => {
    for (const value of [
      'menunggu pelunasan',
      'DP, pelunasan H-1',
      'DP 50%',
      'sisa 250rb',
      'cicilan ke-1',
      'bayar sebagian',
      'lunas, minta refund',
      'pelunasan',
    ]) {
      assert.equal(isPaidValue(value), false, `seharusnya TIDAK lunas: "${value}"`);
    }
  });

  it('tetap membaca bentuk lunas yang wajar', () => {
    for (const value of ['Lunas', 'LUNAS via BCA', 'sudah bayar', 'Sudah Bayar (tf)']) {
      assert.equal(isPaidValue(value), true, `seharusnya lunas: "${value}"`);
    }
  });
});

describe('identitasMasihSama', () => {
  const dulu = { nama: 'Budi Santoso', whatsapp: '081234567890' };

  it('cocok untuk orang yang sama walau sel WA berawalan kutip', () => {
    assert.equal(identitasMasihSama(dulu, { nama: ' Budi Santoso ', whatsapp: "'081234567890" }), true);
  });

  it('tidak cocok kalau barisnya sudah berisi orang lain', () => {
    assert.equal(identitasMasihSama(dulu, { nama: 'Siti Aminah', whatsapp: '089999999999' }), false);
  });

  // Nama kembar bukan hal langka; nomornya yang membedakan.
  it('tidak cocok untuk nama kembar dengan nomor berbeda', () => {
    assert.equal(identitasMasihSama(dulu, { nama: 'Budi Santoso', whatsapp: '089999999999' }), false);
  });

  it('tidak cocok untuk baris yang sudah dihapus', () => {
    assert.equal(identitasMasihSama(dulu, { nama: '', whatsapp: '' }), false);
  });
});

describe('pilihKolom', () => {
  const judul = (daftar: string[]) => new Map(daftar.map((j, i) => [normalizeHeader(j), i] as [string, number]));

  it('memakai ulang kolom yang judulnya sudah ada', () => {
    const hasil = pilihKolom(judul(['Nama Lengkap', 'Kode Tiket']), [], ['Kode Tiket']);
    assert.deepEqual(hasil, { resolved: [1], toCreate: [] });
  });

  // Bug nyata yang pernah terjadi: judul dipasang di atas catatan lepas tim,
  // lalu catatan itu terbaca sebagai kode tiket dan stempel check-in.
  it('melewati kolom tak berjudul yang berisi catatan', () => {
    const columns = judul(['Nama Lengkap', 'No. WhatsApp', '']);
    columns.delete('');
    const rows = [
      ['Budi', '0812', 'belm bayar'],
      ['Siti', '0813', ''],
    ];
    const hasil = pilihKolom(columns, rows, ['Kode Tiket', 'Tiket Terkirim']);
    assert.deepEqual(hasil.resolved, [3, 4]);
    assert.deepEqual(hasil.toCreate, [
      { title: 'Kode Tiket', index: 3 },
      { title: 'Tiket Terkirim', index: 4 },
    ]);
  });

  it('memakai kolom kosong di tengah kalau memang kosong sepenuhnya', () => {
    const columns = new Map([
      ['nama lengkap', 0],
      ['status pembayaran', 2],
    ]);
    const rows = [['Budi', '', 'lunas']];
    assert.deepEqual(pilihKolom(columns, rows, ['Kode Tiket']).resolved, [1]);
  });

  it('tidak mengubah peta judul yang diberikan', () => {
    const columns = judul(['Nama Lengkap']);
    pilihKolom(columns, [], ['Kode Tiket']);
    assert.equal(columns.size, 1);
  });
});

/**
 * Kegagalan nyatanya: tab pendaftar berlebar 27 kolom dengan 26 terpakai, lalu
 * tiga kolom klaim hadiah diminta sekaligus. Dua alamat terakhir jatuh di luar
 * grid, Google menolak seluruh batchUpdate, dan tidak ada satu pun peserta yang
 * bisa menukarkan hadiahnya.
 */
describe('kekuranganKolom', () => {
  it('menghitung kekurangan sampai kolom terakhir muat', () => {
    // Lebar 27 (A..AA), kolom yang dituju AC (indeks 28).
    assert.equal(kekuranganKolom(27, 28), 2);
  });

  it('tidak menambah apa pun kalau kolom terakhir masih di dalam grid', () => {
    assert.equal(kekuranganKolom(27, 26), 0);
    assert.equal(kekuranganKolom(27, 0), 0);
  });

  // Kolom pertama di luar tepi kanan: batas yang paling mudah meleset satu, dan
  // melesetnya berarti gagal lagi dengan cara yang persis sama.
  it('menambah tepat satu untuk kolom pertama di luar grid', () => {
    assert.equal(kekuranganKolom(27, 27), 1);
  });
});
