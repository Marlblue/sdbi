import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PESAN_WHATSAPP,
  adalahTautanWhatsapp,
  hrefWhatsappTombol,
  pesanArtikel,
  pesanIsiArtikel,
  pesanKelasBawah,
  pesanKelasHarga,
  pesanLayanan,
  pesanMarquee,
  pesanPaketUmkm,
  tambahPesanKeTautanWhatsapp,
} from '../app/lib/pesanWhatsapp.ts';
import { PAKET_UMKM } from '../app/lib/paketUmkm.ts';
import { SUPPORT_WHATSAPP_URL, whatsappHref } from '../app/lib/support.ts';

describe('pesan WhatsApp per tombol', () => {
  it('tidak ada dua tombol dengan URL yang sama', () => {
    // Inilah seluruh alasan pesan ini ada: URL yang sama membuat klik otomatis
    // Meta menyatukan tombol-tombolnya. Contoh item dan layanan diambil dari
    // yang tampil di situs saat ini.
    const semua = [
      ...Object.values(PESAN_WHATSAPP),
      ...['Free Business Consultation', 'Business Speaker', 'Business Seminar'].map(pesanMarquee),
      ...['Digital Ads Management', 'Website Development'].map(pesanLayanan),
      ...PAKET_UMKM.map((paket) => pesanPaketUmkm(paket.nama)),
      pesanKelasHarga('Kelas A'),
      pesanKelasBawah('Kelas A'),
      pesanArtikel('Judul'),
      pesanIsiArtikel('Judul'),
    ];
    assert.equal(new Set(semua).size, semua.length);
  });

  it('selalu membawa pesan, tidak pernah tautan polos', () => {
    for (const sumber of Object.keys(PESAN_WHATSAPP) as (keyof typeof PESAN_WHATSAPP)[]) {
      const href = hrefWhatsappTombol(sumber);
      assert.notEqual(href, SUPPORT_WHATSAPP_URL);
      assert.ok(new URL(href).searchParams.get('text'), sumber);
    }
  });
});

describe('tambahPesanKeTautanWhatsapp', () => {
  it('menambah pesan ke tautan WA polos dari Studio', () => {
    const hasil = tambahPesanKeTautanWhatsapp('https://wa.me/6285211436032', 'Halo dari artikel');
    assert.equal(new URL(hasil).searchParams.get('text'), 'Halo dari artikel');
    assert.ok(hasil.startsWith('https://wa.me/6285211436032?'));
  });

  it('tidak menimpa pesan yang sudah ditulis penulis artikel', () => {
    const asli = 'https://wa.me/6281299601987?text=Halo%20kak';
    assert.equal(tambahPesanKeTautanWhatsapp(asli, 'lain'), asli);
  });

  it('membiarkan tautan selain WhatsApp', () => {
    assert.equal(tambahPesanKeTautanWhatsapp('https://instagram.com/sdbi', 'x'), 'https://instagram.com/sdbi');
    assert.equal(tambahPesanKeTautanWhatsapp('/blog', 'x'), '/blog');
  });
});

describe('adalahTautanWhatsapp', () => {
  it('mengenali tautan WhatsApp yang dipakai situs', () => {
    assert.ok(adalahTautanWhatsapp(SUPPORT_WHATSAPP_URL));
    assert.ok(adalahTautanWhatsapp(whatsappHref('Halo')));
    assert.ok(adalahTautanWhatsapp('https://api.whatsapp.com/send?phone=6281234'));
    assert.ok(adalahTautanWhatsapp('whatsapp://send?phone=6281234'));
  });

  it('tidak menganggap tautan lain sebagai WhatsApp', () => {
    // Termasuk domain yang sekadar memuat "wa.me", yang akan lolos kalau
    // pengecekannya pakai includes().
    assert.equal(adalahTautanWhatsapp('https://wa.me.contoh.com/628'), false);
    assert.equal(adalahTautanWhatsapp('https://instagram.com/sdbi'), false);
    assert.equal(adalahTautanWhatsapp('/hubungi'), false);
  });
});
