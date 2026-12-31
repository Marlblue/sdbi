import { whatsappHref } from './support.ts';

/**
 * Pesan pembuka WhatsApp untuk setiap tombol, satu tempat untuk semuanya.
 *
 * Setiap tombol sengaja punya pesan yang berbeda. Tanpa itu semua tombol
 * menuju URL yang persis sama (wa.me/<nomor>), dan klik otomatis Meta tidak
 * bisa membedakan mana yang diklik. Pesan yang berbeda membuat URL-nya
 * berbeda, dan sekaligus memberi tahu admin dari tombol mana calon klien
 * datang, bahkan tanpa membuka laporan iklan.
 *
 * Kuncinya menamai letak tombolnya di situs.
 * Kalau mengubah teks di sini, jaga supaya tetap unik: test memeriksanya.
 */
export const PESAN_WHATSAPP = {
  float: 'Halo SDBI, saya ingin bertanya.',
  navbar: 'Halo SDBI, saya ingin konsultasi sekarang.',
  navbar_mobile: 'Halo SDBI, saya ingin konsultasi.',
  hero: 'Halo SDBI, saya ingin konsultasi gratis.',
  portofolio: 'Halo SDBI, saya sudah melihat portofolio dan case study SDBI. Saya ingin konsultasi gratis.',
  ecourse_katalog: 'Halo SDBI, saya masih bingung memilih kelas. Boleh dibantu?',
  profil_atas: 'Halo SDBI, saya ingin konsultasi dengan Coach Yoso Lukito.',
  profil_bawah: 'Halo SDBI, saya siap bertumbuh bersama SDBI dan ingin konsultasi.',
  contact_us_layanan: 'Halo SDBI, saya ingin tahu lebih banyak tentang layanan unggulan SDBI.',
  contact_us_utama: 'Halo SDBI, saya ingin konsultasi lewat WhatsApp.',
  contact_us_sosial: 'Halo SDBI, saya menghubungi dari halaman kontak SDBI.',
  hubungi_kontak: 'Halo SDBI, saya ingin menghubungi tim SDBI.',
  kebijakan_pengembalian: 'Halo SDBI, saya ingin bertanya tentang kebijakan pengembalian dana.',
  kebijakan_privasi: 'Halo SDBI, saya ingin bertanya tentang kebijakan privasi.',
  paket_umkm_bawah: 'Halo SDBI, saya tertarik dengan program UMKM Naik Kelas Digital 2027, tapi masih bingung memilih paket. Boleh dibantu?',
  syarat_ketentuan: 'Halo SDBI, saya ingin bertanya tentang syarat dan ketentuan.',
} as const;

export type SumberPesanWhatsapp = keyof typeof PESAN_WHATSAPP;

export function hrefWhatsappTombol(sumber: SumberPesanWhatsapp): string {
  return whatsappHref(PESAN_WHATSAPP[sumber]);
}

/** Kartu layanan: nama layanannya yang membuat tiap pesan berbeda. */
export function pesanLayanan(layanan: string): string {
  return `Halo SDBI, saya tertarik dengan layanan ${layanan}. Boleh minta info lebih lanjut?`;
}

/** Kartu paket di /umkm-naik-kelas: admin langsung tahu paket mana yang dipilih. */
export function pesanPaketUmkm(paket: string): string {
  return `Halo SDBI, saya tertarik dengan paket ${paket} di program UMKM Naik Kelas Digital 2027. Boleh minta info lebih lanjut?`;
}

/**
 * Item marquee. Item konsultasi gratis diberi pesan sendiri karena ajakannya
 * memang berbeda dari item lain yang menawarkan program.
 */
export function pesanMarquee(item: string): string {
  if (item === 'Free Business Consultation') {
    return 'Halo SDBI, saya ingin mengambil konsultasi bisnis gratis.';
  }
  return `Halo SDBI, saya ingin tahu lebih lanjut tentang ${item}.`;
}

/**
 * Dua tombol di halaman detail kelas (hanya tampil saat checkout kelas itu
 * dimatikan). Dibedakan supaya tetap terbaca mana yang diklik.
 */
export function pesanKelasHarga(kelas: string): string {
  return `Halo, saya tertarik dengan kelas "${kelas}"`;
}

export function pesanKelasBawah(kelas: string): string {
  return `Halo, saya ingin mendaftar kelas "${kelas}"`;
}

/** Tombol CTA di bawah artikel. */
export function pesanArtikel(judul: string): string {
  return `Halo SDBI, saya baru membaca artikel "${judul}" dan ingin konsultasi.`;
}

/** Tautan WhatsApp yang ditulis tim di dalam isi artikel. */
export function pesanIsiArtikel(judul: string): string {
  return `Halo SDBI, saya menghubungi dari artikel "${judul}".`;
}

/**
 * Menambahkan pesan ke tautan WhatsApp yang ditulis di Studio, kalau tautannya
 * belum membawa pesan sendiri. Pesan yang sudah ditulis penulis artikel tidak
 * ditimpa. Tautan selain WhatsApp dikembalikan apa adanya.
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

export function tambahPesanKeTautanWhatsapp(href: string, pesan: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return href;
  }
  const host = url.hostname.replace(/^www\./, '');
  if ((host !== 'wa.me' && host !== 'api.whatsapp.com') || url.searchParams.get('text')) return href;
  url.searchParams.set('text', pesan);
  return url.toString();
}
