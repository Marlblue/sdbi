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

/**
 * Nama bagian situs untuk setiap nilai `data-wa`, dalam bahasa yang dipakai tim
 * saat membaca laporan. Kunci yang tidak ada di sini tetap tampil apa adanya.
 */
const NAMA_LOKASI: Record<string, string> = {
  float: 'Floating WhatsApp',
  navbar: 'Navbar',
  navbar_mobile: 'Menu Mobile',
  hero: 'Hero',
  marquee: 'Marquee Bar',
  layanan: 'Layanan',
  portofolio: 'Portofolio',
  ecourse_katalog: 'Katalog E-Course',
  ecourse_detail_harga: 'Detail E-Course, kotak harga',
  ecourse_detail_bawah: 'Detail E-Course, bawah',
  artikel: 'Artikel',
  artikel_isi: 'Isi Artikel',
  profil_atas: 'Profil Yoso, atas',
  profil_bawah: 'Profil Yoso, bawah',
  contact_us_layanan: 'Contact Us, layanan',
  contact_us_utama: 'Contact Us, tombol utama',
  contact_us_sosial: 'Contact Us, ikon sosial',
  hubungi_kontak: 'Hubungi Kami',
  kebijakan_pengembalian: 'Kebijakan Pengembalian',
  kebijakan_privasi: 'Kebijakan Privasi',
  syarat_ketentuan: 'Syarat & Ketentuan',
  bootcamp_konfirmasi: 'Konfirmasi Bootcamp',
  bootcamp_tutup: 'Bootcamp Ditutup',
  klaim_hadiah: 'Klaim Hadiah Bootcamp',
  lainnya: 'Lainnya',
};

/**
 * Satu nama tombol yang langsung terbaca di Meta Events Manager, misalnya
 * "Hubungi Kami - Business Speaker (Marquee Bar)". Meta tidak punya tempat
 * yang enak untuk menggabungkan beberapa parameter saat tim menelusuri event,
 * jadi nama gabungan ini yang dipakai untuk membedakan tombol.
 */
export function namaTombolWhatsapp(sumber: string, detail: string, label: string): string {
  const lokasi = NAMA_LOKASI[sumber] ?? sumber;
  // Tombol mengambang hanya berupa ikon; label aria-nya tidak menambah apa-apa.
  if (sumber === 'float') return lokasi;
  const tombol = [label, detail].filter(Boolean).join(' - ');
  return tombol ? `${tombol} (${lokasi})` : lokasi;
}

export function eventKlikWhatsapp(klik: KlikWhatsapp) {
  // `lainnya` sengaja muncul di laporan: tombol baru yang lupa diberi label
  // jadi kelihatan, bukannya diam-diam tercampur ke sumber lain.
  const sumber = klik.sumber?.trim() || 'lainnya';
  const detail = klik.detail?.trim() || '';
  const label = rapikanLabel(klik.label);
  return {
    event: 'whatsapp_click',
    wa_tombol: namaTombolWhatsapp(sumber, detail, label),
    wa_sumber: sumber,
    wa_detail: detail,
    wa_label: label,
    wa_halaman: klik.halaman,
    wa_nomor: nomorTujuanWhatsapp(klik.href),
  };
}

/**
 * Parameter event standar Meta `Contact`, satu-satunya event Meta untuk klik
 * WhatsApp. Dulu ada juga event kustom `KlikWhatsApp` khusus untuk membedakan
 * tombol, tapi satu klik yang tercatat dengan dua nama cuma membingungkan tim
 * saat memilih event untuk iklan dan laporan. Pembeda tombolnya kini ikut di
 * sini.
 *
 * Nama tombol dan lokasinya memakai parameter standar Meta (`content_name`,
 * `content_category`) supaya langsung dikenali Events Manager. Sisanya
 * parameter bebas, tanpa awalan `wa_` karena Meta menampilkan namanya apa
 * adanya.
 */
export function parameterMetaKontak(event: ReturnType<typeof eventKlikWhatsapp>) {
  return {
    content_name: event.wa_tombol,
    content_category: event.wa_sumber,
    detail: event.wa_detail,
    teks_tombol: event.wa_label,
    halaman: event.wa_halaman,
  };
}
