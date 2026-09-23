import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  adalahTautanWhatsapp,
  eventKlikWhatsapp,
  namaTombolWhatsapp,
  nomorTujuanWhatsapp,
  parameterMetaKontak,
} from '../app/lib/klikWhatsapp.ts';
import { SUPPORT_WHATSAPP_NUMBER, SUPPORT_WHATSAPP_URL, whatsappHref } from '../app/lib/support.ts';

describe('adalahTautanWhatsapp', () => {
  it('mengenali tautan WhatsApp yang dipakai situs', () => {
    assert.ok(adalahTautanWhatsapp(SUPPORT_WHATSAPP_URL));
    assert.ok(adalahTautanWhatsapp(whatsappHref('Halo')));
    assert.ok(adalahTautanWhatsapp('https://api.whatsapp.com/send?phone=6281234'));
    assert.ok(adalahTautanWhatsapp('whatsapp://send?phone=6281234'));
  });

  it('tidak menghitung tautan lain', () => {
    // Termasuk domain yang sekadar memuat "wa.me", yang akan lolos kalau
    // pengecekannya pakai includes().
    assert.equal(adalahTautanWhatsapp('https://wa.me.contoh.com/628'), false);
    assert.equal(adalahTautanWhatsapp('https://instagram.com/sdbi'), false);
    assert.equal(adalahTautanWhatsapp('/hubungi'), false);
  });
});

describe('nomorTujuanWhatsapp', () => {
  it('mengambil nomor tanpa isi pesan', () => {
    assert.equal(nomorTujuanWhatsapp(whatsappHref('Halo, saya Budi')), SUPPORT_WHATSAPP_NUMBER);
    assert.equal(nomorTujuanWhatsapp('https://api.whatsapp.com/send?phone=6281234&text=hai'), '6281234');
  });
});

describe('eventKlikWhatsapp', () => {
  it('membawa sumber, detail, dan label tombol', () => {
    assert.deepEqual(
      eventKlikWhatsapp({
        href: SUPPORT_WHATSAPP_URL,
        sumber: 'layanan',
        detail: 'Corporate Training',
        label: '\n  Hubungi   Kami \n',
        halaman: '/',
      }),
      {
        event: 'whatsapp_click',
        wa_tombol: 'Hubungi Kami - Corporate Training (Layanan)',
        wa_sumber: 'layanan',
        wa_detail: 'Corporate Training',
        wa_label: 'Hubungi Kami',
        wa_halaman: '/',
        wa_nomor: SUPPORT_WHATSAPP_NUMBER,
      }
    );
  });

  it('menandai tombol tanpa label sebagai lainnya', () => {
    const e = eventKlikWhatsapp({ href: SUPPORT_WHATSAPP_URL, sumber: null, detail: null, label: '', halaman: '/x' });
    assert.equal(e.wa_sumber, 'lainnya');
    assert.equal(e.wa_detail, '');
  });
});

describe('namaTombolWhatsapp', () => {
  it('membedakan tombol yang tujuannya sama', () => {
    // Contoh yang diminta tim: semua ini dulu tercatat sebagai satu klik ke wa.me.
    assert.equal(namaTombolWhatsapp('hero', '', 'Konsultasi Gratis Sekarang'), 'Konsultasi Gratis Sekarang (Hero)');
    assert.equal(
      namaTombolWhatsapp('marquee', 'Business Speaker', 'Hubungi Kami'),
      'Hubungi Kami - Business Speaker (Marquee Bar)'
    );
    assert.equal(
      namaTombolWhatsapp('layanan', 'SEO & AI Search Optimization', 'Hubungi Kami'),
      'Hubungi Kami - SEO & AI Search Optimization (Layanan)'
    );
    assert.equal(namaTombolWhatsapp('float', '', 'Hubungi kami via WhatsApp'), 'Floating WhatsApp');
  });

  it('tetap menampilkan sumber yang belum punya nama', () => {
    assert.equal(namaTombolWhatsapp('tombol_baru', '', 'Chat'), 'Chat (tombol_baru)');
  });
});

describe('parameterMetaKontak', () => {
  it('memakai parameter standar Meta dan tidak membawa isi pesan', () => {
    // Tautan di isi artikel: labelnya datang dari pembungkus, bukan tautannya.
    const p = parameterMetaKontak(
      eventKlikWhatsapp({
        href: whatsappHref('Halo, saya Budi'),
        sumber: 'artikel_isi',
        detail: 'tips-public-speaking',
        label: 'chat admin',
        halaman: '/tips-public-speaking',
      })
    );
    assert.deepEqual(p, {
      content_name: 'chat admin - tips-public-speaking (Isi Artikel)',
      content_category: 'artikel_isi',
      detail: 'tips-public-speaking',
      teks_tombol: 'chat admin',
      halaman: '/tips-public-speaking',
    });
    assert.ok(!JSON.stringify(p).includes('Budi'));
  });
});
