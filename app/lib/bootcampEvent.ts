// Shared event details for the /bootcamp landing + /bootcamp/konfirmasi pages.
// The mobile mockup prints "Selasa, 25 Agustus 2024", but 25 Aug 2024 was a
// Sunday and 25 Aug 2026 is the Tuesday, so the year in that mockup is the
// stale half, and 2026 is what every surface uses.
export const BOOTCAMP_EVENT = {
  title: 'Eksklusif Bootcamp AI SEO Digital Marketing Bandung',
  tagline: 'Agar Brand Anda Lebih Mudah Ditemukan & Direkomendasikan oleh AI',
  collaboration:
    'Special Program by LAZ Rabbani supported by Paketin Cargo & Sekolah Digital Bisnis Indonesia',
  dayName: 'Selasa',
  date: '25 Agustus 2026',
  time: '08.00 - 15.00 WIB',
  location: 'Hotel Malaka Bandung',
  address: 'Jl. Halimun No. 36, Malabar, Kec. Lengkong, Kota Bandung, Jawa Barat 40262',
  mapsUrl: 'https://maps.app.goo.gl/XyLfqWd7XYwqEuU1A',
  /**
   * Pendaftaran ditutup. Dibaca halaman /bootcamp (mengganti formulir dengan
   * pengumuman) DAN /api/bootcamp-registration (menolak kiriman baru).
   *
   * Keduanya harus dari satu penanda: menyembunyikan formulir saja tidak
   * menutup apa pun: halaman yang sudah terbuka di tab seseorang, atau yang
   * masih tersimpan di cache browser, tetap bisa mengirim baris baru ke
   * spreadsheet setelah tim berhenti memantaunya.
   */
  registrationClosed: true,
  /**
   * Penukaran hadiah bootcamp ditutup.
   *
   * Terpisah dari `registrationClosed` karena keduanya menutup hal yang
   * berbeda pada waktu yang berbeda: pendaftaran berhenti sebelum acara,
   * penukaran masih berjalan lama sesudahnya. Menutup pendaftaran TIDAK
   * menyentuh penukaran, karena nomor sertifikat yang sudah terbit tetap ada di
   * tangan peserta dan tetap bisa ditukarkan.
   *
   * Sebelum ini jendelanya tidak punya penutup sama sekali: formulirnya berdiri
   * terus di halaman kelas, sementara tidak ada lagi yang memantau sheet setiap
   * hari seperti saat hari-H. Yang dijaga bukan cuma tiga kelas berbayar yang
   * bisa diambil gratis, tapi juga pengikatan email di penukaran pertama, yang
   * membuat penukaran keliru menolak pemilik sahnya.
   *
   * Dibaca lewat hadiahBootcampTersedia() di courses.ts, bukan langsung dari
   * sini, supaya route klaim dan ketiga tempat yang memajangnya tidak bisa
   * berbeda pendapat: menyembunyikan formulir saja tidak menutup apa pun.
   */
  klaimHadiahDitutup: false,
  quota: 50,
  price: 149000,
  priceLabel: 'Rp149.000',
  totalBenefitLabel: 'Rp1.250.000',
  bankName: 'Syariah Indonesia',
  bankAccountNumber: '7363870591',
  bankAccountName: 'LAZ Rabbani Bandung Infak',
  // Nomor konfirmasi pembayaran: +62 811-8891-601
  whatsappAdmin: '628118891601',
  /**
   * Nomor yang menangani pertanyaan e-sertifikat: +62 812-9960-1987.
   *
   * Sengaja terpisah dari `whatsappAdmin`. Yang di atas itu nomor konfirmasi
   * pembayaran (masih tercetak di invoice dan dipakai halaman konfirmasi), dan
   * mengarahkan orang yang namanya salah eja di sertifikat ke sana berarti
   * menaruh pertanyaan sertifikat di antrean pembayaran.
   */
  whatsappSertifikat: '6281299601987',
  // `short` carries the trimmed wording the mobile speaker cards use: those
  // cards are half-width and the full desktop strings wrap into a wall of text.
  speakers: [
    {
      session: 'Tausiyah',
      name: 'Ustadz Muhammad Ihsan, Lc.',
      role: 'Dewan Pengawas Syariah LAZ Rabbani',
      topic: 'Keutamaan Usaha bagi Seorang Muslim',
      image: '/bootcamp-image/ustadz-baru.webp' as string | undefined,
      badge: undefined as string | undefined,
      short: {
        role: 'Dewan Pengawas Syariah LAZ Rabbani',
        topic: 'Keutamaan Usaha bagi Seorang Muslim',
        badge: undefined as string | undefined,
      },
    },
    {
      session: 'Main Session',
      name: 'Coach Yoso Lukito',
      role: 'Google Certified | Founder Sekolah Digital Business Indonesia',
      topic:
        'Bongkar Algorithm Secrets agar Brand Lebih Mudah Ditemukan & Direkomendasikan AI',
      image: '/bootcamp-image/coach-yoso.webp' as string | undefined,
      badge: 'AI SEO Digital Marketing' as string | undefined,
      short: {
        role: 'Founder SDBI',
        topic: 'Bongkar Algorithm Secrets',
        badge: 'AI SEO Expert' as string | undefined,
      },
    },
  ],
  benefits: [
    { icon: 'video_library', title: '10 Video E-Course Implementasi', desc: 'Materi lanjutan untuk membantu implementasi setelah bootcamp.' },
    { icon: 'menu_book', title: '3 E-Book Eksklusif', desc: 'Materi digital untuk memperdalam pembelajaran.' },
    { icon: 'description', title: 'Modul Pembelajaran', desc: 'Panduan pembelajaran selama mengikuti bootcamp.' },
    { icon: 'coffee', title: '2x Coffee Break', desc: 'Fasilitas selama kegiatan berlangsung.' },
    { icon: 'restaurant', title: '1x Makan Siang', desc: 'Makan siang selama kegiatan di Hotel Malaka Bandung.' },
    { icon: 'groups', title: 'Diskusi & Networking Session', desc: 'Berbagi insight dan membangun koneksi bersama sesama pelaku usaha.' },
  ],
  partners: [
    { name: 'LAZ Rabbani', logo: '/bootcamp-image/logo-laz-rabbani.webp' },
    { name: 'Paketin Cargo', logo: '/bootcamp-image/logo-paketin-cargo.webp' },
    { name: 'Sekolah Digital Bisnis Indonesia', logo: '/bootcamp-image/logo-sdbi.webp' },
  ],
};

// Set by /api/bootcamp-registration on a successful submit, checked by
// /bootcamp/konfirmasi before it renders, which keeps people from reaching the
// confirmation + invoice page (and its payment instructions) by guessing the
// URL instead of registering.
export const BOOTCAMP_REGISTERED_COOKIE = 'bootcamp_registered';

export const jenisKelaminOptions = [
  { value: 'laki-laki', label: 'Laki-laki' },
  { value: 'perempuan', label: 'Perempuan' },
];

export const jenisUsahaOptions = [
  { value: 'kuliner', label: 'Kuliner (F&B)' },
  { value: 'fashion', label: 'Fashion & Apparel' },
  { value: 'jasa', label: 'Jasa / Layanan' },
  { value: 'retail', label: 'Retail / Produk Fisik' },
  { value: 'digital', label: 'Produk Digital / SaaS' },
  { value: 'lainnya', label: 'Lainnya' },
];

export const jumlahKaryawanOptions = [
  { value: '1-4', label: '1–4 Orang' },
  { value: '5-19', label: '5–19 Orang' },
  { value: '20-49', label: '20–49 Orang' },
  { value: '50-99', label: '50–99 Orang' },
  { value: '100+', label: '100+ Orang' },
];

export const lamaUsahaOptions = [
  { value: '<1', label: '< 1 Tahun' },
  { value: '1-2', label: '1–2 Tahun' },
  { value: '3-5', label: '3–5 Tahun' },
  { value: '6-10', label: '6–10 Tahun' },
  { value: '>10', label: '> 10 Tahun' },
];

export const omzetOptions = [
  { value: '<10jt', label: '< Rp10 juta' },
  { value: '10-50jt', label: 'Rp10–50 juta' },
  { value: '50-100jt', label: 'Rp50–100 juta' },
  { value: '100-500jt', label: 'Rp100–500 juta' },
  { value: '>500jt', label: '> Rp500 juta' },
];
