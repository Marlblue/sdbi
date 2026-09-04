import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { getClientIp, isRateLimited } from '../app/lib/rateLimit.ts';

function permintaan(headers: Record<string, string>): { headers: Headers } {
  return { headers: new Headers(headers) };
}

/**
 * Ember penghitung hidup di lingkup modul dan dibagi seluruh berkas ini, jadi
 * tiap uji memakai kunci sendiri supaya tidak saling mewarisi hitungan.
 */
let nomor = 0;
const kunciBaru = () => `uji-${nomor++}`;

describe('getClientIp', () => {
  // Inilah inti berkasnya. Klien boleh mengirim X-Forwarded-For sendiri, dan
  // proxy menambahkan IP asli di BELAKANG nilai kiriman itu, jadi ruas pertama
  // seluruhnya tulisan pemanggil. Membaca ruas pertama berarti tiap limiter di
  // app ini bisa dilewati cukup dengan mengganti header di tiap permintaan.
  it('mengambil ruas terakhir x-forwarded-for, bukan yang pertama', () => {
    const ip = getClientIp(permintaan({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1, 203.0.113.7' }));
    assert.equal(ip, '203.0.113.7');
  });

  it('tetap benar kalau proxy menimpa seluruh header dan cuma menyisakan satu ruas', () => {
    assert.equal(getClientIp(permintaan({ 'x-forwarded-for': '203.0.113.7' })), '203.0.113.7');
  });

  it('memangkas spasi di sekitar ruas', () => {
    assert.equal(getClientIp(permintaan({ 'x-forwarded-for': '9.9.9.9,   203.0.113.7  ' })), '203.0.113.7');
  });

  // Header yang isinya cuma koma dan spasi menyisakan nol ruas setelah
  // disaring, dan itu tidak boleh jadi IP kosong yang menyatukan semua
  // pemanggil ke satu ember.
  it('jatuh ke x-real-ip kalau x-forwarded-for kosong isinya', () => {
    const ip = getClientIp(permintaan({ 'x-forwarded-for': ' , , ', 'x-real-ip': '198.51.100.4' }));
    assert.equal(ip, '198.51.100.4');
  });

  it('memakai x-real-ip kalau x-forwarded-for tidak ada', () => {
    assert.equal(getClientIp(permintaan({ 'x-real-ip': '198.51.100.4' })), '198.51.100.4');
  });

  it('menjawab "unknown" kalau tidak ada header IP sama sekali', () => {
    assert.equal(getClientIp(permintaan({})), 'unknown');
  });
});

describe('isRateLimited', () => {
  it('melepas permintaan sampai batas, lalu menahan berikutnya', () => {
    const kunci = kunciBaru();
    for (let i = 0; i < 3; i++) {
      assert.equal(isRateLimited(kunci, 3, 60_000), false, `permintaan ke-${i + 1} harusnya lolos`);
    }
    assert.equal(isRateLimited(kunci, 3, 60_000), true);
    // Sekali tertahan, tetap tertahan selama jendelanya belum lewat.
    assert.equal(isRateLimited(kunci, 3, 60_000), true);
  });

  it('menghitung tiap kunci sendiri-sendiri', () => {
    const a = kunciBaru();
    const b = kunciBaru();
    assert.equal(isRateLimited(a, 1, 60_000), false);
    assert.equal(isRateLimited(a, 1, 60_000), true);
    // Kunci lain (IP lain, atau endpoint lain di IP yang sama) tidak ikut kena.
    assert.equal(isRateLimited(b, 1, 60_000), false);
  });

  it('membuka lagi setelah jendelanya lewat', (t) => {
    // Waktu dipalsukan, bukan ditunggu: menunggu sungguhan bikin uji ini lambat
    // sekaligus rapuh di mesin CI yang sibuk.
    t.mock.timers.enable({ apis: ['Date'] });
    const kunci = kunciBaru();

    assert.equal(isRateLimited(kunci, 2, 10_000), false);
    assert.equal(isRateLimited(kunci, 2, 10_000), false);
    assert.equal(isRateLimited(kunci, 2, 10_000), true);

    // Masih di dalam jendela: belum boleh terbuka.
    t.mock.timers.tick(9_000);
    assert.equal(isRateLimited(kunci, 2, 10_000), true);

    t.mock.timers.tick(2_000);
    assert.equal(isRateLimited(kunci, 2, 10_000), false);

    mock.timers.reset();
  });

  /**
   * Kasus yang paling butuh limiter sekaligus yang paling mudah lolos dari uji:
   * banjir dari ribuan IP baru di dalam satu jendela. Tidak ada satu pun ember
   * yang kedaluwarsa di situ, jadi pembersihan yang cuma membuang yang
   * kedaluwarsa menghapus nol entri dan Map-nya tumbuh tanpa batas.
   *
   * Ukuran Map tidak diekspor, jadi yang diperiksa akibatnya: kunci lama harus
   * sudah terbuang, yang cuma mungkin kalau ada pembuangan paksa. Angka
   * banjirnya sengaja di atas MAX_TRACKED_KEYS supaya uji ini tidak ikut
   * berubah setiap batasnya disetel ulang.
   */
  it('membuang entri terlama saat penampungnya penuh walau belum ada yang kedaluwarsa', () => {
    const korban = kunciBaru();
    assert.equal(isRateLimited(korban, 1, 600_000), false);
    assert.equal(isRateLimited(korban, 1, 600_000), true, 'kunci ini harusnya sedang dihitung');

    for (let i = 0; i < 6000; i++) isRateLimited(`banjir-${i}`, 1, 600_000);

    // Jendelanya masih jauh dari habis, jadi lolos di sini hanya bisa berarti
    // embernya sudah dibuang, bukan kedaluwarsa.
    assert.equal(isRateLimited(korban, 1, 600_000), false);
  });
});
