// Shared event details for the /bootcamp landing + /bootcamp/konfirmasi pages.
// TODO: confirm date/location with the team — desktop & confirmation mockups
// said 25 Agustus 2026 @ Hotel Malaka Bandung, but the mobile mockup said
// 24 Agustus 2024 @ SDBI Hub Center. Going with the 2-out-of-3 answer for now.
export const BOOTCAMP_EVENT = {
  title: 'Eksklusif Bootcamp AI SEO Digital Marketing',
  tagline: 'Agar Brand Anda Lebih Mudah Ditemukan & Direkomendasikan oleh AI',
  collaboration: 'Kolaborasi LAZ Rabbani bersama Sekolah Digital Bisnis Indonesia dan Paketin Cargo',
  date: '25 Agustus 2026',
  time: '09.00 - 15.00 WIB',
  location: 'Hotel Malaka Bandung',
  quota: 30,
  price: 149000,
  priceLabel: 'Rp149.000',
  totalBenefitLabel: 'Rp1.250.000',
  bankName: 'Syariah Indonesia',
  bankAccountNumber: '7363870591',
  bankAccountName: 'LAZ Rabbani Bandung Infak',
  whatsappAdmin: '6285211436032',
  speakers: [
    {
      name: 'Ustadz Chandra Aditya',
      role: 'Kaidah Bisnis Islam',
      image: undefined as string | undefined,
    },
    {
      name: 'Coach Yoso Lukito',
      role: 'Google Certified | Founder Sekolah Digital Bisnis Indonesia — "Bongkar AI Algorithm Secrets"',
      image: undefined as string | undefined,
    },
  ],
  benefits: [
    { icon: 'video_library', title: '10 Video E-Course Implementasi', desc: 'Materi lanjutan untuk membantu implementasi setelah bootcamp.' },
    { icon: 'menu_book', title: '3 E-Book Eksklusif', desc: 'Materi digital untuk memperdalam pembelajaran.' },
    { icon: 'description', title: 'Modul Pembelajaran', desc: 'Panduan pembelajaran selama mengikuti bootcamp.' },
    { icon: 'coffee', title: '2x Coffee Break', desc: 'Fasilitas selama kegiatan berlangsung.' },
    { icon: 'restaurant', title: '1x Makan Siang', desc: 'Makan siang selama kegiatan berlangsung.' },
    { icon: 'groups', title: 'Diskusi & Networking Session', desc: 'Berbagi insight dan membangun koneksi bersama sesama pelaku usaha.' },
  ],
  partners: ['LAZ Rabbani', 'Paketin Cargo', 'SDBI'],
};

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
