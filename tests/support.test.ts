import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeHtml, maskEmail, whatsappHref } from '../app/lib/support.ts';

/**
 * escapeHtml adalah satu-satunya pertahanan yang tersisa di email dan blok
 * JSON-LD: CSP situs ini memakai 'unsafe-inline', jadi tidak ada lapis kedua
 * yang menangkap markup yang lolos dari sini.
 */
describe('escapeHtml', () => {
  it('neutralises every character that can open a tag or break an attribute', () => {
    assert.equal(escapeHtml('<script>'), '&lt;script&gt;');
    assert.equal(escapeHtml('a "b" c'), 'a &quot;b&quot; c');
    assert.equal(escapeHtml("it's"), 'it&#39;s');
    assert.equal(escapeHtml('a & b'), 'a &amp; b');
  });

  /**
   * Ampersand harus diganti PALING DULU, kalau tidak "&" hasil penggantian
   * berikutnya ikut ter-escape lagi dan "<" berubah jadi "&amp;lt;", yang
   * tampil sebagai teks mentah "&lt;" di inbox pembeli.
   */
  it('does not double-escape the ampersands it introduces itself', () => {
    assert.equal(escapeHtml('<'), '&lt;');
    assert.equal(escapeHtml('&lt;'), '&amp;lt;');
    assert.equal(escapeHtml('Kelas A & B <untuk> "pemula"'), 'Kelas A &amp; B &lt;untuk&gt; &quot;pemula&quot;');
  });

  /**
   * Yang benar-benar menutup lubang di blok <script type="application/ld+json">
   * pada app/[slug]/page.tsx: JSON.stringify tidak meloloskan "<", jadi
   * "</script>" di jawaban FAQ akan menutup blok itu kalau tidak di-escape.
   */
  it('defuses a closing script tag', () => {
    assert.doesNotMatch(escapeHtml('</script><img onerror=alert(1)>'), /<\/script>/i);
  });

  it('leaves ordinary text untouched', () => {
    assert.equal(escapeHtml('Kelas Digital Marketing 2026'), 'Kelas Digital Marketing 2026');
    assert.equal(escapeHtml(''), '');
  });
});

/**
 * Halaman /akses dan /pesanan bisa dibuka siapa pun yang memegang tautannya,
 * jadi alamat lengkapnya tidak boleh tercetak di sana. Yang harus tetap ada:
 * cukup petunjuk untuk pembeli mengenali alamatnya sendiri, karena akses Drive
 * hanya terbuka kalau dia login dengan email itu.
 */
describe('maskEmail', () => {
  it('keeps just enough for the buyer to recognise their own address', () => {
    assert.equal(maskEmail('budisantoso@gmail.com'), 'bu*********@gmail.com');
    assert.equal(maskEmail('yoso@sekolahdigitalbisnis.com'), 'yo**@sekolahdigitalbisnis.com');
  });

  /**
   * Nama lokal yang sangat pendek tidak boleh tersaji nyaris utuh, dan jumlah
   * bintangnya tidak boleh membocorkan panjang aslinya untuk kasus ini.
   */
  it('does not leave a short local part almost readable', () => {
    assert.equal(maskEmail('ab@gmail.com'), 'a**@gmail.com');
    assert.equal(maskEmail('a@gmail.com'), 'a**@gmail.com');
    assert.equal(maskEmail('abc@gmail.com'), 'ab**@gmail.com');
  });

  /** Bukan alamat email: dikembalikan apa adanya, bukan dipotong jadi menyesatkan. */
  it('passes through anything without a domain', () => {
    assert.equal(maskEmail('bukan-email'), 'bukan-email');
    assert.equal(maskEmail(''), '');
  });
});

describe('whatsappHref', () => {
  /**
   * Pesannya wajib ter-encode: satu "&" di dalam teks akan memotong sisanya
   * jadi parameter query lain, dan pembeli membuka WhatsApp dengan pesan yang
   * terpenggal di tengah.
   */
  it('encodes the prefilled message so it survives the query string', () => {
    const href = whatsappHref('Halo, saya butuh bantuan A & B?');
    assert.ok(href.startsWith('https://wa.me/'));
    assert.ok(href.includes('%26'), `ampersand tidak ter-encode: ${href}`);
    assert.equal(href.split('?text=')[1], encodeURIComponent('Halo, saya butuh bantuan A & B?'));
  });
});
