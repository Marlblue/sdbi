/**
 * Menerjemahkan satu klik tautan WhatsApp menjadi event dataLayer.
 *
 * Semua tombol WhatsApp di situs ini menuju nomor yang sama tanpa pembeda, jadi
 * di GA4 dan Meta semuanya tercatat sebagai satu klik keluar ke wa.me. Tim tidak
 * bisa tahu apakah orang datang dari tombol mengambang, tombol Konsultasi
 * Sekarang, atau kartu layanan tertentu. Setiap tautan kini diberi atribut
 * `data-wa` (asal tombolnya) dan, kalau perlu, `data-wa-detail` (misalnya nama
 * layanan atau kelas), lalu PelacakWhatsapp.tsx membaca keduanya.
 *
 * Label ditempel di markup, bukan dilacak lewat onClick per tombol, karena
 * sebagian besar tombolnya ada di server component. Menjadikannya komponen
 * klien hanya demi pelacakan akan menambah JavaScript di halaman yang sekarang
 * nyaris statis.
 *
 * Murni supaya bisa diuji tanpa DOM.
 */

/** Tautan yang membuka WhatsApp, termasuk bentuk lama yang mungkin ditempel tim. */
export function adalahTautanWhatsapp(href: string): boolean {
  try {
    const url = new URL(href);
    if (url.protocol === 'whatsapp:') return true;
    const host = url.hostname.replace(/^www\./, '');
    return host === 'wa.me' || host === 'api.whatsapp.com' || host === 'wa.link';
  } catch {
    return false;
  }
}

/**
 * Nomor tujuan, supaya klik ke admin bootcamp tidak tercampur dengan klik ke
 * nomor konsultasi. Hanya nomor, bukan pesan `?text=`, karena pesannya bisa
 * memuat nama peserta.
 */
export function nomorTujuanWhatsapp(href: string): string {
  try {
    const url = new URL(href);
    const dariPath = url.pathname.replace(/\D/g, '');
    return dariPath || (url.searchParams.get('phone') ?? '').replace(/\D/g, '');
  } catch {
    return '';
  }
}

/** Teks tombol dirapikan dan dipotong, sebagai cadangan kalau `data-wa` terlupa. */
export function rapikanLabel(teks: string): string {
  return teks.replace(/\s+/g, ' ').trim().slice(0, 80);
}

export interface KlikWhatsapp {
  href: string;
  sumber: string | null;
  detail: string | null;
  label: string;
  halaman: string;
}

export function eventKlikWhatsapp(klik: KlikWhatsapp) {
  return {
    event: 'whatsapp_click',
    // `lainnya` sengaja muncul di laporan: tombol baru yang lupa diberi label
    // jadi kelihatan, bukannya diam-diam tercampur ke sumber lain.
    wa_sumber: klik.sumber?.trim() || 'lainnya',
    wa_detail: klik.detail?.trim() || '',
    wa_label: rapikanLabel(klik.label),
    wa_halaman: klik.halaman,
    wa_nomor: nomorTujuanWhatsapp(klik.href),
  };
}
