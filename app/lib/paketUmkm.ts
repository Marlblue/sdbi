/**
 * Isi halaman /umkm-naik-kelas: paket, harga, dan tabel perbandingannya.
 *
 * Sumbernya deck "UMKM Naik Kelas Digital 2027". Ditaruh di kode, bukan CMS, dengan alasan
 * yang sama seperti katalog course: harga berubah jarang dan setiap perubahannya layak
 * lewat review.
 *
 * Deck itu tidak konsisten di dua tempat, dan yang dipakai di sini:
 * - Artikel Enterprise tertulis 30 di halaman 5, tapi 25 di halaman 6 dan 7 (dan total 41
 *   hanya cocok dengan 25). Dipakai 25: lebih aman menjanjikan kurang daripada lebih.
 * - Google Ads dan Meta Ads disebut eksklusif Enterprise di subjudul halaman 9, tapi
 *   tabelnya menandai Scale Up juga dapat. Dipakai tabelnya.
 */

export type IdPaket = 'starter' | 'growth' | 'scale-up' | 'enterprise';

export interface KuotaBulanan {
  artikel: number;
  reels: number;
  feed: number;
  carousel: number;
}

export interface PaketUmkm {
  id: IdPaket;
  nama: string;
  /** Rupiah per bulan. null berarti harganya lewat diskusi langsung. */
  hargaPerBulan: number | null;
  slogan: string;
  ringkasan: string;
  kuota: KuotaBulanan;
  /** Paket di bawahnya yang seluruh isinya ikut didapat. */
  termasukPaket: string | null;
  fitur: string[];
}

export const PAKET_REKOMENDASI: IdPaket = 'growth';
export const MINIMAL_KONTRAK_BULAN = 5;
export const KUOTA_UMKM = 50;

export const PAKET_UMKM: PaketUmkm[] = [
  {
    id: 'starter',
    nama: 'Starter',
    hargaPerBulan: 3_900_000,
    slogan: 'Build Your Digital Presence',
    ringkasan: 'Fondasi digital dan pengenalan brand.',
    kuota: { artikel: 7, reels: 2, feed: 2, carousel: 1 },
    termasukPaket: null,
    fitur: [
      'Gratis website profil, tombol WhatsApp, dan form',
      'Tim IT untuk maintenance dan update website',
      'SEO, AI SEO, dan GEO untuk Google, ChatGPT, dan Gemini',
      'Riset kata kunci dan pertanyaan calon pelanggan',
      'Kuota Premium Online Workshop untuk owner atau tim',
      'Logo brand tampil di workshop SDBI, 2 kali setahun',
    ],
  },
  {
    id: 'growth',
    nama: 'Growth',
    hargaPerBulan: 4_400_000,
    slogan: 'Grow Your Digital Market',
    ringkasan: 'Visibilitas brand dan jangkauan pelanggan.',
    kuota: { artikel: 15, reels: 3, feed: 4, carousel: 1 },
    termasukPaket: 'Starter',
    fitur: [
      'Gratis perpanjangan domain, hosting, dan admin selama kontrak aktif',
      'Premium Bio Page Instagram dengan domain sendiri',
      'Tampil di Instagram Story SDBI dan @yosolukito',
      'Undangan jadi narasumber Official Podcast SDBI',
    ],
  },
  {
    id: 'scale-up',
    nama: 'Scale Up',
    hargaPerBulan: 7_900_000,
    slogan: 'Scale Your Business Revenue',
    ringkasan: 'Ekspansi pasar, e-commerce, dan transaksi.',
    kuota: { artikel: 25, reels: 6, feed: 8, carousel: 2 },
    termasukPaket: 'Growth',
    fitur: [
      'Halaman e-commerce atau katalog produk',
      'Integrasi payment gateway',
      'Sistem pemesanan atau booking online sesuai industri',
      'Pengelolaan Google Ads dan Meta Ads',
    ],
  },
  {
    id: 'enterprise',
    nama: 'Enterprise',
    hargaPerBulan: null,
    slogan: 'Accelerate Your Business Transformation',
    ringkasan: 'Kemitraan strategis dan pengembangan bisnis.',
    kuota: { artikel: 25, reels: 6, feed: 8, carousel: 2 },
    termasukPaket: 'Scale Up',
    fitur: [
      'Dedicated Digital Marketing Strategist',
      'Strategi SEO, AI SEO, dan GEO tingkat lanjut',
      'Business intelligence dan dashboard',
      'Dukungan CRM dan pengelolaan lead',
      'Website custom dan pengembangan IT',
      'Review strategi dan performa bisnis setiap bulan',
      'Sesi diskusi dengan Founder SDBI dan tim',
    ],
  },
];

export function totalMediaSosial(kuota: KuotaBulanan): number {
  return kuota.reels + kuota.feed + kuota.carousel;
}

export function totalProduksi(kuota: KuotaBulanan): number {
  return kuota.artikel + totalMediaSosial(kuota);
}

/** 3900000 -> "3,9 juta", bentuk yang dipakai di deck dan di percakapan sales. */
export function hargaJuta(rupiah: number): string {
  return `${(rupiah / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} juta`;
}

/** Nilai per paket, urutannya sama dengan PAKET_UMKM. */
export interface BarisPerbandingan {
  label: string;
  nilai: (boolean | number)[];
  tebal?: boolean;
}

export interface TabelPerbandingan {
  id: string;
  judul: string;
  baris: BarisPerbandingan[];
  catatan: string;
}

const SEMUA = [true, true, true, true];
const MULAI_GROWTH = [false, true, true, true];
const MULAI_SCALE_UP = [false, false, true, true];
const HANYA_ENTERPRISE = [false, false, false, true];

// Angka produksi diturunkan dari kuota di atas, bukan diketik ulang, supaya kartu dan
// tabelnya tidak bisa menyebut jumlah yang berbeda seperti yang terjadi di deck.
const dariKuota = (hitung: (kuota: KuotaBulanan) => number) =>
  PAKET_UMKM.map((paket) => hitung(paket.kuota));

export const TABEL_PERBANDINGAN: TabelPerbandingan[] = [
  {
    id: 'produksi',
    judul: 'Produksi konten per bulan',
    baris: [
      { label: 'Artikel SEO, AI SEO, dan GEO', nilai: dariKuota((k) => k.artikel) },
      { label: 'Reels', nilai: dariKuota((k) => k.reels) },
      { label: 'Feed', nilai: dariKuota((k) => k.feed) },
      { label: 'Carousel', nilai: dariKuota((k) => k.carousel) },
      { label: 'Total produksi per bulan', nilai: dariKuota(totalProduksi), tebal: true },
    ],
    catatan:
      'Ide konten, script, desain, dan copywriting termasuk di semua paket. Kuota ditutup setiap bulan dan tidak diakumulasi ke bulan berikutnya.',
  },
  {
    id: 'website',
    judul: 'Website dan aset digital',
    baris: [
      { label: 'Website profil, tombol WhatsApp, dan form', nilai: SEMUA },
      { label: 'Template sesuai warna identitas brand', nilai: SEMUA },
      { label: 'Tim IT, maintenance, dan update website', nilai: SEMUA },
      { label: 'Publikasi artikel di website', nilai: SEMUA },
      { label: 'Alih kepemilikan domain dan hosting setelah 2 tahun', nilai: SEMUA },
      { label: 'Gratis perpanjangan domain, hosting, dan admin', nilai: MULAI_GROWTH },
      { label: 'Premium Bio Page Instagram (domain sendiri)', nilai: MULAI_GROWTH },
      { label: 'Halaman e-commerce atau katalog produk', nilai: MULAI_SCALE_UP },
      { label: 'Integrasi payment gateway', nilai: MULAI_SCALE_UP },
      { label: 'Pemesanan atau booking online sesuai industri', nilai: MULAI_SCALE_UP },
      { label: 'Website custom dan pengembangan IT', nilai: HANYA_ENTERPRISE },
    ],
    catatan: 'Perpanjangan gratis berlaku selama kontrak aktif. Biaya pihak ketiga terpisah.',
  },
  {
    id: 'seo-iklan',
    judul: 'SEO, AI search, dan iklan',
    baris: [
      { label: 'Tim SEO dan copywriter online', nilai: SEMUA },
      { label: 'Riset kata kunci brand, produk, dan jasa', nilai: SEMUA },
      { label: 'Riset pertanyaan calon pelanggan di platform AI', nilai: SEMUA },
      { label: 'Google Search Optimization (SEO)', nilai: SEMUA },
      { label: 'AI SEO dan Generative Engine Optimization (GEO)', nilai: SEMUA },
      { label: 'Optimasi ChatGPT, Gemini, dan Google AI Mode', nilai: SEMUA },
      { label: 'Pengelolaan Google Ads', nilai: MULAI_SCALE_UP },
      { label: 'Pengelolaan Meta Ads', nilai: MULAI_SCALE_UP },
      { label: 'Strategi SEO, AI SEO, dan GEO tingkat lanjut', nilai: HANYA_ENTERPRISE },
    ],
    catatan:
      'Layanan ini meningkatkan visibilitas dan peluang direkomendasikan, tanpa menjamin peringkat tertentu. Anggaran iklan di luar paket.',
  },
  {
    id: 'ekosistem',
    judul: 'Ekosistem SDBI dan kemitraan',
    baris: [
      { label: 'Kuota Premium Online Workshop untuk owner atau tim', nilai: SEMUA },
      { label: 'Logo brand di workshop SDBI (2 kali setahun)', nilai: SEMUA },
      { label: 'Instagram Story SDBI dan @yosolukito', nilai: MULAI_GROWTH },
      { label: 'Undangan narasumber Official Podcast SDBI', nilai: MULAI_GROWTH },
      { label: 'Dedicated Digital Marketing Strategist', nilai: HANYA_ENTERPRISE },
      { label: 'Business intelligence dan dashboard', nilai: HANYA_ENTERPRISE },
      { label: 'Dukungan CRM dan pengelolaan lead', nilai: HANYA_ENTERPRISE },
      { label: 'Review strategi dan performa bisnis bulanan', nilai: HANYA_ENTERPRISE },
      { label: 'Diskusi dengan Founder SDBI dan tim', nilai: HANYA_ENTERPRISE },
    ],
    catatan: 'Ruang lingkup, target, dan KPI Enterprise disepakati lewat konsultasi langsung.',
  },
];

export const TIM_PENDUKUNG = [
  {
    nama: 'Digital Marketing & SEO',
    tugas: 'Riset kebutuhan pelanggan dan strategi supaya brand mudah ditemukan di Google dan platform AI.',
  },
  {
    nama: 'Social Media Specialist & Copywriter',
    tugas: 'Ide dan script konten, riset kata kunci, serta artikel SEO, AI SEO, dan GEO.',
  },
  {
    nama: 'Creative Designer',
    tugas: 'Produksi reels, feed, dan carousel sesuai kuota paket, dari materi Anda atau dengan AI.',
  },
  {
    nama: 'IT Development',
    tugas: 'Pembuatan website profil, tombol WhatsApp dan form, pemeliharaan, serta publikasi artikel.',
  },
];

export const KETENTUAN_PAKET = [
  {
    judul: 'Masa kontrak',
    isi: `Kerja sama minimal ${MINIMAL_KONTRAK_BULAN} bulan untuk semua paket.`,
  },
  {
    judul: 'Website',
    isi: 'Website profil gratis memakai template standar SDBI dengan warna brand Anda. Pengembangan custom tersedia di Enterprise sesuai kesepakatan.',
  },
  {
    judul: 'Kepemilikan domain dan hosting',
    isi: 'Akadnya sewa. Selama kerja sama di bawah 2 tahun, domain dan hosting tetap aset SDBI. Setelah 2 tahun kerja sama, kepemilikannya dialihkan kepada Anda.',
  },
  {
    judul: 'Biaya perpanjangan tahunan',
    isi: 'Di Starter, biaya perpanjangan sesuai tarif provider ditambah biaya admin per tahun ditanggung klien. Di Growth, Scale Up, dan Enterprise gratis (hosting standar) selama kontrak aktif. Setelah kontrak berakhir, perpanjangan layanan yang dilanjutkan ditanggung klien sesuai ketentuan kepemilikan.',
  },
  {
    judul: 'Materi konten',
    isi: 'Klien menyediakan foto, gambar, dan video mentah dengan resolusi memadai. Kalau materinya tidak ada atau tidak memenuhi standar produksi, konten dapat dibuat dengan AI.',
  },
  {
    judul: 'Biaya di luar paket',
    isi: 'Anggaran iklan Google Ads dan Meta Ads, biaya transaksi payment gateway, API, plugin premium, lisensi aplikasi, dan integrasi pihak ketiga lainnya.',
  },
];
