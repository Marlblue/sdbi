import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TANTANGAN_MAX_LENGTH,
  buildPesanKonsultasi,
  kunciDuplikat,
  normalkanJenis,
  normalkanTopik,
  normalkanWaktuMulai,
  periksaKonsultasi,
  type KonsultasiData,
} from '../app/lib/konsultasi.ts';

/** Kiriman sah paling sederhana, dipakai sebagai dasar di sebagian besar kasus. */
const kiriman = {
  jenis: 'Personal',
  nama: 'Budi Santoso',
  whatsapp: '+628123456789',
  email: 'budi@contoh.com',
  organisasi: 'Warung Kopi Budi',
  jabatan: 'Pemilik',
  topik: 'Digital Marketing Management',
  tantangan: 'Penjualan turun tiga bulan terakhir dan belum pernah pasang iklan.',
  mulai: 'Secepatnya',
};

/** Kiriman Corporate yang lengkap: aturannya lebih ketat, lihat periksaKonsultasi. */
const korporat = {
  ...kiriman,
  jenis: 'Corporate',
  organisasi: 'PT Maju Jaya',
  jabatan: 'Direktur Pemasaran',
};

describe('normalkan nilai dari daftar tertutup', () => {
  it('membakukan besar kecil huruf', () => {
    assert.equal(normalkanJenis('personal'), 'Personal');
    assert.equal(normalkanJenis('CORPORATE'), 'Corporate');
    assert.equal(normalkanJenis('  Corporate  '), 'Corporate');
    assert.equal(normalkanWaktuMulai('secepatnya'), 'Secepatnya');
    assert.equal(normalkanTopik('website development'), 'Website Development');
  });

  it('menolak nilai di luar daftar', () => {
    for (const nilai of ['', 'perorangan', undefined, null, 42, {}]) {
      assert.equal(normalkanJenis(nilai), null);
      assert.equal(normalkanWaktuMulai(nilai), null);
      assert.equal(normalkanTopik(nilai), null);
    }
  });

  it('menolak rentang bulan yang ditulis dengan tanda hubung biasa', () => {
    // Daftar memakai en dash. Nilai yang datang dengan "-" berarti bukan dari
    // kontrol di form, jadi lebih baik ditolak daripada mendarat di sheet
    // sebagai varian kedua dari pilihan yang sama.
    assert.equal(normalkanWaktuMulai('1-3 bulan lagi'), null);
    assert.equal(normalkanWaktuMulai('1–3 bulan lagi'), '1–3 bulan lagi');
  });
});

describe('periksaKonsultasi', () => {
  it('menerima kiriman yang lengkap', () => {
    const hasil = periksaKonsultasi({ ...kiriman });
    assert.equal(hasil.ok, true);
    assert.equal(hasil.data.jenis, 'Personal');
    assert.equal(hasil.data.organisasi, 'Warung Kopi Budi');
    assert.equal(hasil.data.mulai, 'Secepatnya');
  });

  it('mewajibkan isian inti di kedua jenis', () => {
    const wajib = ['jenis', 'nama', 'whatsapp', 'topik', 'tantangan', 'mulai'];
    for (const jenis of ['Personal', 'Corporate']) {
      for (const kunci of wajib) {
        const hasil = periksaKonsultasi({ ...korporat, jenis, [kunci]: '' });
        assert.equal(hasil.ok, false, `${kunci} seharusnya wajib di ${jenis}`);
      }
    }
  });

  it('Personal boleh tanpa email dan tanpa nama usaha', () => {
    // Yang datang sebagai Personal sering belum punya badan usaha. Menuntut
    // nama perusahaan dari dia cuma memaksa isian karangan.
    const hasil = periksaKonsultasi({ ...kiriman, email: '', organisasi: '' });
    assert.equal(hasil.ok, true);
    assert.equal(hasil.data.email, '');
    assert.equal(hasil.data.organisasi, '');
  });

  it('Corporate mewajibkan email, institusi, dan jabatan', () => {
    for (const kunci of ['email', 'organisasi', 'jabatan']) {
      const hasil = periksaKonsultasi({ ...korporat, [kunci]: '' });
      assert.equal(hasil.ok, false, `${kunci} seharusnya wajib di Corporate`);
    }
    assert.equal(periksaKonsultasi({ ...korporat }).ok, true);
  });

  it('membuang jabatan yang ikut terkirim di kiriman Personal', () => {
    // Isian itu tidak pernah tampil di form Personal, jadi orang yang mengisinya
    // sebagai Corporate lalu berpindah tidak boleh mengirim sisa isian yang
    // sudah hilang dari layarnya.
    const hasil = periksaKonsultasi({ ...kiriman, jabatan: 'Direktur' });
    assert.equal(hasil.ok, true);
    assert.equal(hasil.data.jabatan, '');
  });

  it('tetap menolak email yang terisi tapi salah bentuk', () => {
    // Email salah ketik lebih buruk daripada email kosong: tim mengira punya
    // jalur kedua yang sebenarnya tidak pernah sampai.
    for (const email of ['budi', 'budi@', 'budi@contoh', 'budi contoh.com']) {
      assert.equal(periksaKonsultasi({ ...kiriman, email }).ok, false);
    }
  });

  it('menolak nomor WhatsApp yang tidak bisa dihubungi', () => {
    for (const whatsapp of ['', '123', '62'.repeat(20)]) {
      assert.equal(periksaKonsultasi({ ...kiriman, whatsapp }).ok, false);
    }
  });

  it('memotong tantangan yang kepanjangan, bukan menolaknya', () => {
    const hasil = periksaKonsultasi({ ...kiriman, tantangan: 'a'.repeat(9000) });
    assert.equal(hasil.ok, true);
    assert.equal(hasil.data.tantangan.length, TANTANGAN_MAX_LENGTH);
  });
});

describe('kunciDuplikat', () => {
  it('menyamakan nomor yang ditulis dengan format berbeda', () => {
    const a = periksaKonsultasi({ ...kiriman, whatsapp: '+62 812-3456-789' });
    const b = periksaKonsultasi({ ...kiriman, whatsapp: '628123456789' });
    assert.equal(a.ok && b.ok && kunciDuplikat(a.data) === kunciDuplikat(b.data), true);
  });

  it('memisahkan dua orang berbeda di nomor yang sama', () => {
    const a = periksaKonsultasi({ ...kiriman });
    const b = periksaKonsultasi({ ...kiriman, nama: 'Siti Aminah' });
    assert.equal(a.ok && b.ok && kunciDuplikat(a.data) !== kunciDuplikat(b.data), true);
  });
});

describe('buildPesanKonsultasi', () => {
  const data: KonsultasiData = {
    jenis: 'Corporate',
    nama: 'Budi Santoso',
    whatsapp: '+628123456789',
    email: 'budi@contoh.com',
    organisasi: 'PT Maju Jaya',
    jabatan: 'Direktur Pemasaran',
    topik: 'Digital Marketing Management',
    tantangan: 'Tim pemasaran baru dibentuk dan belum punya alur kerja.',
    mulai: 'Secepatnya',
  };

  it('memuat seluruh isian', () => {
    const pesan = buildPesanKonsultasi(data, '');
    for (const potongan of [
      'Mewakili: Corporate',
      'Nama: Budi Santoso',
      'Bisnis/Institusi: PT Maju Jaya',
      'Jabatan: Direktur Pemasaran',
      'Topik: Digital Marketing Management',
      'Kapan Mulai: Secepatnya',
    ]) {
      assert.match(pesan, new RegExp(potongan.replace(/[/()]/g, '\\$&')));
    }
  });

  it('menandai isian opsional yang kosong dengan strip', () => {
    const pesan = buildPesanKonsultasi({ ...data, email: '', jabatan: '' }, '');
    assert.match(pesan, /^Email: -$/m);
    assert.match(pesan, /^Jabatan: -$/m);
  });

  it('meruntuhkan isian berbaris supaya blok lead kedua tidak bisa dipalsukan', () => {
    const jahat = buildPesanKonsultasi(
      { ...data, nama: 'Budi\n\nWhatsApp: +6289999999999' },
      ''
    );
    // Yang dijaga adalah awal barisnya, bukan ada tidaknya teks itu: nilai yang
    // ditanam pengirim boleh tetap terbaca, asalkan ikut terseret ke dalam baris
    // "Nama:" dan tidak pernah berdiri sebagai baris sendiri yang terlihat
    // seperti isian resmi.
    assert.equal(jahat.match(/^WhatsApp:/gm)?.length, 1);
    assert.match(jahat, /^Nama: Budi WhatsApp: \+6289999999999$/m);
  });

  it('menempelkan peringatan sheet di ujung pesan', () => {
    const pesan = buildPesanKonsultasi(data, '\n\nBELUM MASUK SPREADSHEET');
    assert.match(pesan, /BELUM MASUK SPREADSHEET$/);
  });
});
