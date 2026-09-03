/**
 * Isi landing page Sinergi Tuntas Solusi (/sts-landing-page).
 *
 * Dipisah dari markup karena yang paling sering berubah di halaman ini adalah
 * teksnya, bukan tata letaknya: daftar industri bertambah, testimoni diganti,
 * kartu solusi diurutkan ulang. Semuanya jadi satu berkas yang bisa disunting
 * tanpa menyentuh satu pun kelas Tailwind.
 *
 * Pilihan dropdown juga tinggal di sini supaya label yang dikirim ke
 * spreadsheet persis sama dengan yang dibaca pengisi form. Formulirnya
 * mengirim label, bukan kode, jadi kolom di sheet terbaca apa adanya tanpa
 * perlu tabel terjemahan kedua di Apps Script.
 */

/** Satu pilihan dropdown. `nilai` yang dikirim ke server, `label` yang dilihat orang. */
export interface StsPilihan {
  nilai: string;
  label: string;
}

export const STS_UKURAN_PERUSAHAAN: StsPilihan[] = [
  { nilai: '1-10 Karyawan', label: '1-10 Karyawan' },
  { nilai: '11-50 Karyawan', label: '11-50 Karyawan' },
  { nilai: '51-200 Karyawan', label: '51-200 Karyawan' },
  { nilai: '201-500 Karyawan', label: '201-500 Karyawan' },
  { nilai: '500+ Karyawan', label: '500+ Karyawan' },
];

export const STS_INDUSTRI: StsPilihan[] = [
  'Retail',
  'Trading',
  'Produksi',
  'Edukasi',
  'Konstruksi',
  'Penerbangan',
  'Pemerintahan',
  'Perhotelan',
  'Rumah Sakit',
  'Pertambangan',
  'Logistik',
  'Perkebunan',
  'F&B',
  'Lainnya',
].map((nama) => ({ nilai: nama, label: nama }));

export const STS_SOLUSI_DIBUTUHKAN: StsPilihan[] = [
  'ERP',
  'Akuntansi',
  'CRM',
  'Procurement',
  'POS',
  'Manufaktur',
  'Inventory',
  'Asset',
  'HRM',
  'Konstruksi',
  'Mining',
  'Agriculture',
  'Custom App',
  'Automation',
  'IoT',
  'BI',
  'AI',
  'Lainnya',
].map((nama) => ({ nilai: nama, label: nama }));

/** Kartu pada marquee "Solusi Terintegrasi". */
export interface StsKartuSolusi {
  judul: string;
  deskripsi: string;
}

export const STS_KARTU_SOLUSI: StsKartuSolusi[] = [
  {
    judul: 'ERP',
    deskripsi:
      'Integrasi menyeluruh proses bisnis inti untuk visibilitas dan efisiensi operasional.',
  },
  {
    judul: 'Custom Application',
    deskripsi:
      'Pengembangan perangkat lunak khusus yang dirancang presisi untuk alur kerja unik perusahaan.',
  },
  {
    judul: 'Automation',
    deskripsi:
      'Otomatisasi tugas repetitif untuk meningkatkan produktivitas dan mengurangi error manual.',
  },
  {
    judul: 'IoT',
    deskripsi:
      'Konektivitas perangkat fisik untuk pemantauan data real-time dan kontrol operasional jarak jauh.',
  },
  {
    judul: 'Business Intelligence',
    deskripsi:
      'Analisis data mendalam untuk pengambilan keputusan strategis berbasis metrik faktual.',
  },
  {
    judul: 'AI Solution',
    deskripsi:
      'Penerapan kecerdasan buatan untuk prediktif analitik dan kapabilitas kognitif lanjutan.',
  },
];

/** Logo klien pada marquee di hero. */
export interface StsLogoKlien {
  nama: string;
  /** Isi <svg viewBox="0 0 24 24">, ditulis sebagai data supaya logonya gampang ditukar. */
  bentuk: 'segitiga' | 'cincin' | 'puncak' | 'kotak' | 'kompas' | 'bintang';
}

export const STS_LOGO_KLIEN: StsLogoKlien[] = [
  { nama: 'ACME', bentuk: 'segitiga' },
  { nama: 'NEXUS', bentuk: 'cincin' },
  { nama: 'VERTEX', bentuk: 'puncak' },
  { nama: 'DATASYNC', bentuk: 'kotak' },
  { nama: 'OMNI', bentuk: 'kompas' },
  { nama: 'ZENITH', bentuk: 'bintang' },
];

/** Satu kartu video pada marquee testimoni. */
export interface StsReel {
  kategori: string;
  /** Kartu kedua memakai oranye supaya deretannya tidak jadi tiga merah beruntun. */
  kategoriAksen: 'primary' | 'accent';
  perusahaan: string;
  /** Nama ikon Material Symbols di sebelah nama perusahaan. */
  ikonPerusahaan: string;
  kutipan: string;
  nama: string;
  jabatan: string;
  metrik: string;
  metrikLabel: string;
  ikonMetrik: string;
  videoUrl: string;
}

/**
 * CATATAN: seluruh isi di bawah ini masih contoh, termasuk nama orang, nama PT,
 * angka pencapaian, dan videonya (bucket contoh milik Google). Ganti dulu dengan
 * testimoni sungguhan sebelum halaman ini dipublikasikan: bagian ini menyebut
 * perusahaan dan orang sebagai klien nyata.
 */
export const STS_REELS: StsReel[] = [
  {
    kategori: 'ERP & Pabrik',
    kategoriAksen: 'primary',
    perusahaan: 'PT Mandiri Manufaktur',
    ikonPerusahaan: 'domain',
    kutipan:
      'Visibilitas inventory pabrik real-time dan lead time terpangkas 3 hari lebih cepat.',
    nama: 'Bambang Wicaksono',
    jabatan: 'Direktur Operasional',
    metrik: '+40%',
    metrikLabel: 'Efisiensi',
    ikonMetrik: 'trending_up',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  },
  {
    kategori: 'Distribusi & Armada',
    kategoriAksen: 'accent',
    perusahaan: 'PT Global Ekspedisi',
    ikonPerusahaan: 'hub',
    kutipan:
      'Tracking 50+ armada terintegrasi dan akurasi rute pengiriman meningkat pesat.',
    nama: 'Hendra Nugroho',
    jabatan: 'Head of Supply Chain',
    metrik: '99.4%',
    metrikLabel: 'On-Time',
    ikonMetrik: 'local_shipping',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
  },
  {
    kategori: 'Retail & Otomasi',
    kategoriAksen: 'primary',
    perusahaan: 'PT Megah Retailindo',
    ikonPerusahaan: 'storefront',
    kutipan:
      'Sentralisasi approval pengadaan otomatis di 80+ outlet ritel tanpa bottleneck.',
    nama: 'Rina Wijaya',
    jabatan: 'VP Procurement',
    metrik: '-35%',
    metrikLabel: 'Siklus PO',
    ikonMetrik: 'shopping_cart_checkout',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
  },
];
