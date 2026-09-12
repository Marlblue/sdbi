// Ekstensi .ts ikut ditulis supaya berkas ini tetap bisa dimuat oleh type
// stripping bawaan Node saat `pnpm test`, yang meresolusi impor relatif apa
// adanya. Alasan yang sama seperti di sheetWebhook.ts.
import { BOOTCAMP_EVENT } from "./bootcampEvent.ts";

export interface CourseModule {
  title: string;
  videoCount: number;
  duration: string;
  /** Materi tambahan di luar yang dijanjikan judul produk, ditandai "BONUS" di halaman detail. */
  bonus?: boolean;
}

export interface CourseTestimonial {
  name: string;
  role: string;
  quote: string;
}

export type CourseCategory = "Digital Marketing" | "Social Media" | "Advertising" | "Marketplace" | "Ebook";
export type CourseLevel = "Pemula" | "Menengah";

export interface Course {
  slug: string;
  title: string;
  badge?: "Bestseller" | "Terbaru";
  category: CourseCategory;
  mentor: string;
  mentorTitle: string;
  level: CourseLevel;
  durationHours: number;
  price: number;
  originalPrice: number;
  description: string;
  learnPoints: string[];
  modules: CourseModule[];
  testimonials: CourseTestimonial[];
  updated: string;
  /**
   * ID folder Google Drive (bukan URL) berisi seluruh video modul kelas ini,
   * shared dengan setting "Restricted". Akses diberikan per-email lewat
   * grantDriveAccess() di app/lib/googleDrive.ts setelah pembayaran lunas:
   * satu grant ke folder ini otomatis mencakup semua video di dalamnya.
   */
  driveFileId: string;
  /**
   * Termasuk hadiah bootcamp: bisa ditukar gratis oleh peserta memakai nomor
   * sertifikatnya, lewat formulir di halaman detail kelas ini.
   */
  bootcampGift?: boolean;
  /** Cover image path (public/). Dipakai sebagai visual kartu di catalog dan detail page. */
  image: string;
  /** Foto mentor (public/). Kalau diisi, dipakai menggantikan avatar inisial di bagian mentor detail page. */
  mentorImage?: string;
  /**
   * Produk digital (ebook/PDF) bukan video course, dipakai untuk menyesuaikan copy
   * ("Video", "Durasi", "Sertifikat", dst.) di catalog & detail page yang defaultnya
   * ditulis untuk kelas video.
   */
  isEbook?: boolean;
  /** Bullet list "isi paket" di purchase card. Kalau diisi, menggantikan bullet video/durasi default. */
  features?: string[];
  /**
   * Jumlah video yang dijanjikan judul produk. Diisi hanya kalau `modules` belum
   * memuat seluruhnya, karena materinya rilis bertahap. Angka inilah yang tampil di
   * badge mentor & kartu katalog, sementara `modules` tetap apa adanya: daftar
   * video yang benar-benar sudah ada di folder Drive dan bisa diakses pembeli.
   */
  videoCount?: number;
}

export const courses: Course[] = [
  {
    slug: "50-video-strategi-bisnis-yoso-lukito",
    title: "50 Video Strategi Bisnis untuk Meningkatkan Penjualan di Era Digital",
    badge: "Terbaru",
    category: "Digital Marketing",
    mentor: "Coach Yoso Lukito",
    mentorTitle: "Mentor Bisnis & Digital Marketing | Founder Sekolah Digital Business Indonesia",
    level: "Pemula",
    // Sengaja 0: total durasi baru bisa dihitung setelah 50 video lengkap
    // diunggah. Selama 0, katalog menampilkan jumlah video, bukan "0 Jam".
    durationHours: 0,
    price: 449000,
    originalPrice: 1500000,
    description:
      "Dari 50 video ini membahas berbagai strategi bisnis dan digital marketing yang relevan untuk mengembangkan bisnis di era digital. Materinya mencakup pemasaran, penjualan, konten, hingga strategi digital yang dapat diterapkan sesuai kebutuhan bisnis. Setiap video disampaikan dengan pembahasan yang mudah dipahami dan fokus pada praktik, sehingga kamu bisa mempelajari materinya secara bertahap sekaligus mencoba menerapkannya pada bisnis yang sedang dijalankan.",
    learnPoints: [
      "Memahami kenapa kehadiran online jadi penentu pertumbuhan bisnis hari ini.",
      "Membangun mindset digital leadership sebelum mengeksekusi strategi.",
      "Menyusun konten media sosial yang lebih mudah mendapat like dan view.",
      "Mengoptimalkan WhatsApp bisnis: call to action, greeting, sampai auto respond.",
      "Menyiapkan akun Instagram bisnis agar mudah ditemukan calon customer.",
      "Menjalankan iklan Instagram Boost Post dan Facebook Ads dengan lebih terarah.",
    ],
    // Judul & durasi di sini diambil dari file yang benar-benar ada di folder
    // Drive, dirapikan dari nama uploadnya ("8 FB ads _1 .mp4"). Daftarnya lebih
    // pendek dari 50 karena sisanya belum diunggah (lihat `videoCount`).
    modules: [
      { title: "Perkenalan E-Course", videoCount: 1, duration: "5 menit" },
      { title: "Kenapa Online Penting untuk Bisnis Kita", videoCount: 1, duration: "10 menit" },
      { title: "Agar Media Sosial Kita Banyak Like & View (Part 1)", videoCount: 1, duration: "23 menit" },
      { title: "Agar Media Sosial Kita Banyak Like & View (Part 2)", videoCount: 1, duration: "18 menit" },
      { title: "Mindset Digital Leadership", videoCount: 1, duration: "11 menit" },
      { title: "WhatsApp & Call To Action", videoCount: 1, duration: "16 menit" },
      { title: "Short Link untuk Bisnis", videoCount: 1, duration: "8 menit" },
      { title: "WA Greeting & Auto Respond", videoCount: 1, duration: "15 menit" },
      { title: "Bikin Akun IG Mudah Dicari Calon Customer", videoCount: 1, duration: "20 menit" },
      { title: "Cara Mengubah IG Pribadi ke Profesional", videoCount: 1, duration: "3 menit" },
      { title: "Iklan IG Boost Post yang Optimal (Part 1)", videoCount: 1, duration: "15 menit" },
      { title: "Iklan IG Boost Post yang Optimal (Part 2)", videoCount: 1, duration: "18 menit" },
      { title: "Facebook Ads untuk Pemula", videoCount: 1, duration: "15 menit" },
    ],
    testimonials: [],
    updated: "Agustus 2026",
    // Folder Drive "50 Video Strategi Bisnis untuk Meningkatkan Penjualan di Era Digital".
    driveFileId: "1ox70XMaRTebOlU4QHbMWmJX3WBF2YY-2",
    image: "/ecourse/50-ecourse.webp",
    mentorImage: "/bootcamp-image/coach-yoso.webp",
    videoCount: 50,
    features: [
      "50 Video Pembelajaran",
      "Akses Digital",
      "Materi Bisnis & Digital Marketing",
      "Strategi Praktis & Implementatif",
      "Mentor: Coach Yoso Lukito",
    ],
  },
  {
    slug: "paket-pembuka-strategi-bisnis-yoso-lukito",
    bootcampGift: true,
    title: "Paket Pembuka: 10 Video Strategi Bisnis Digital",
    category: "Digital Marketing",
    mentor: "Coach Yoso Lukito",
    mentorTitle: "Mentor Bisnis & Digital Marketing | Founder Sekolah Digital Business Indonesia",
    level: "Pemula",
    durationHours: 2,
    image: "/ecourse/10-video.webp",
    price: 199000,
    originalPrice: 499000,
    // Isi folder Drive paket ini seluruhnya juga ada di dalam "50 Video
    // Strategi Bisnis": dicek per checksum, 10 dari 10 berkas identik. Karena
    // itu hubungan keduanya disebut terang-terangan di deskripsi, judul, dan
    // daftar fitur. Pembeli yang belakangan menemukan kelas lengkapnya tidak
    // boleh merasa baru diberi tahu saat itu.
    description:
      "Paket ini berisi 10 video pembuka dari kelas 50 Video Strategi Bisnis, total 2 jam 10 menit yang mencakup fondasi paling awal: kenapa bisnis perlu hadir online, cara menyusun konten media sosial yang mendapat like dan view, mengoptimalkan WhatsApp sebagai jalur closing, menyiapkan Instagram bisnis agar mudah ditemukan calon customer, sampai intisari dua buku bisnis rujukan. Cocok kalau kamu ingin mencoba gaya pengajaran dan materinya lebih dulu sebelum mengambil kelas lengkapnya yang berisi 54 video. Seluruh video di paket ini sudah termasuk di dalam kelas lengkap, jadi kalau nanti ingin melanjutkan, ambil kelas lengkapnya dan tidak perlu membeli paket ini lagi.",
    learnPoints: [
      "Memahami kenapa kehadiran online jadi penentu pertumbuhan bisnis hari ini.",
      "Membangun mindset digital leadership sebelum mengeksekusi strategi.",
      "Menyusun konten media sosial yang lebih mudah mendapat like dan view.",
      "Mengoptimalkan WhatsApp sebagai jalur closing lewat call to action yang tepat.",
      "Menyiapkan akun Instagram bisnis agar mudah ditemukan calon customer.",
      "Menyerap intisari dua buku rujukan bisnis: Philip Kotler & Hermawan Kartajaya, dan The Four.",
    ],
    // Judul & durasi diambil dari berkas yang benar-benar ada di folder Drive,
    // dirapikan dari nama uploadnya ("5. WA , Call To Action.mp4").
    modules: [
      { title: "Perkenalan E-Course", videoCount: 1, duration: "5 menit" },
      { title: "Kenapa Online Penting untuk Bisnis Kita", videoCount: 1, duration: "10 menit" },
      { title: "Agar Media Sosial Kita Banyak Like & View (Part 1)", videoCount: 1, duration: "23 menit" },
      { title: "Agar Media Sosial Kita Banyak Like & View (Part 2)", videoCount: 1, duration: "18 menit" },
      { title: "Mindset Digital Leadership", videoCount: 1, duration: "11 menit" },
      { title: "WhatsApp & Call To Action", videoCount: 1, duration: "16 menit" },
      { title: "Bikin Akun IG Mudah Dicari Calon Customer", videoCount: 1, duration: "20 menit" },
      { title: "Cara Mengubah IG Pribadi ke Profesional", videoCount: 1, duration: "3 menit" },
      { title: "Bedah Buku Philip Kotler & Hermawan Kartajaya", videoCount: 1, duration: "10 menit" },
      { title: "Bedah Buku The Four", videoCount: 1, duration: "15 menit" },
    ],
    testimonials: [],
    updated: "Agustus 2026",
    // Folder Drive "10 E-course".
    driveFileId: "1EeyIumfFtqnhjXMNiCeyDVAOA9KDYwgS",
    mentorImage: "/bootcamp-image/coach-yoso.webp",
    features: [
      "10 Video Pembelajaran",
      "Total 2 Jam 10 Menit",
      "Bagian pembuka dari kelas 54 video",
      "Akses Digital",
      "Mentor: Coach Yoso Lukito",
    ],
  },
  {
    slug: "materi-ai-seo-yoso-lukito",
    bootcampGift: true,
    title: "Materi AI SEO: Agar Brand Ditemukan & Direkomendasikan AI",
    badge: "Terbaru",
    category: "Ebook",
    mentor: "Coach Yoso Lukito",
    mentorTitle: "Mentor Bisnis & Digital Marketing | Founder Sekolah Digital Business Indonesia",
    level: "Menengah",
    durationHours: 0,
    image: "/ecourse/materi-ai.webp",
    price: 179000,
    originalPrice: 449000,
    description:
      "Materi yang dipakai di Exclusive Bootcamp AI SEO Digital Marketing Bandung, dirangkum jadi satu ebook 19 halaman. Pembahasannya berangkat dari satu pergeseran: orang tidak lagi hanya mencari lewat mesin pencari, tapi juga bertanya ke AI, dan yang direkomendasikan AI adalah brand yang datanya terbaca sebagai entitas jelas. Dari situ materinya masuk ke cara membangun identitas digital brand, menyiapkan struktur data website, menulis konten dengan bahasa pertanyaan yang benar-benar ditanyakan orang, sampai memeriksa apakah AI sudah mengenal brand kamu. Ditutup dengan peta enam tahap yang bisa dijalankan berurutan.",
    learnPoints: [
      "Membangun identitas digital brand lewat Wikipedia, Wikidata, Google Knowledge Panel, dan Business Profile.",
      "Memasang structured data di website agar isinya terbaca sebagai sumber tepercaya oleh AI.",
      "Menulis konten dengan bahasa pertanyaan yang sering muncul, bukan menumpuk keyword.",
      "Menyiapkan FAQ schema untuk Answer Engine Optimization.",
      "Memeriksa apakah AI sudah mengenal brand kamu, lalu memperbesar authority-nya.",
      "Menjalankan enam tahap AI SEO: riset, fondasi, on page, off page, analytics, sampai scale up.",
    ],
    modules: [
      { title: "Materi AI SEO Bandung (19 halaman)", videoCount: 1, duration: "Ebook PDF" },
    ],
    testimonials: [],
    updated: "Agustus 2026",
    // Folder Drive "Materi AI SEO Bandung".
    driveFileId: "1Ofl9Tyxf4tWFZlTkAzxnbN2B_-1X3Qu3",
    mentorImage: "/bootcamp-image/coach-yoso.webp",
    isEbook: true,
    features: [
      "Ebook PDF 19 Halaman",
      "Materi Eksklusif Bootcamp Bandung",
      "Peta 6 Tahap AI SEO",
      "Akses Digital",
      "Mentor: Coach Yoso Lukito",
    ],
  },
  {
    slug: "3-ebook-praktis-bisnis-yoso-lukito",
    bootcampGift: true,
    title: "3 Ebook Praktis untuk Membangun Bisnis & Meningkatkan Penjualan",
    category: "Ebook",
    mentor: "Coach Yoso Lukito",
    mentorTitle: "Google Certified | Founder Sekolah Digital Business Indonesia",
    level: "Pemula",
    durationHours: 0,
    price: 119000,
    originalPrice: 299000,
    description:
      "Tiga ebook ini dikhususkan untuk membantu kamu lebih memahami langkah penting dalam membangun dan mengembangkan bisnis di dunia digital. Ketiga ebook ini membahas membangun fondasi bisnis online, membuat hook yang mampu menarik perhatian calon pelanggan, hingga menyusun langkah yang lebih terarah untuk meningkatkan peluang penjualan. Materinya disampaikan dengan bahasa yang mudah dipahami, dilengkapi insight dan langkah praktis yang bisa langsung kamu sesuaikan dengan bisnis yang sedang dijalankan.",
    learnPoints: [
      "Membangun fondasi bisnis online yang kokoh dari nol.",
      "Menyusun kunci penting sebelum memulai dan mengembangkan bisnis.",
      "Membuat hook yang mampu menarik perhatian calon pelanggan.",
      "Menyusun langkah yang lebih terarah untuk meningkatkan peluang penjualan.",
      "Menerapkan 5 langkah praktis menuju cuan ala Coach Yoso Lukito.",
      "Menyesuaikan insight & langkah praktis langsung ke bisnis yang sedang dijalankan.",
    ],
    // Judul di sini yang dilihat pembeli. Sengaja tidak memakai nama file Drive
    // apa adanya: beberapa di antaranya masih membawa jejak upload seperti
    // "(1)" dan ".pdf.pdf".
    modules: [
      { title: "Hand Ebook Kunci Membangun Bisnis Online", videoCount: 1, duration: "Ebook PDF" },
      { title: "Ebook HOOK by Yoso Lukito", videoCount: 1, duration: "Ebook PDF" },
      { title: "Ebook 5 Langkah Cuan Coach Yoso Lukito", videoCount: 1, duration: "Ebook PDF" },
    ],
    testimonials: [],
    updated: "Agustus 2026",
    // Folder Drive "3 Ebook Praktis untuk Membangun Bisnis & Meningkatkan Penjualan".
    driveFileId: "1kgWo64s2ElnCpeQOCP-yCc6eUN590GrE",
    image: "/ecourse/ebook.webp",
    mentorImage: "/bootcamp-image/coach-yoso.webp",
    isEbook: true,
    features: [
      "3 Ebook Praktis",
      "Akses Digital",
      "Materi Praktis & Implementatif",
      "Coach Yoso Lukito",
    ],
  },
  {
    slug: "50-formula-copywriting-ai-yoso-lukito",
    title: "50 Formula Copywriting AI untuk Meningkatkan Penjualan",
    category: "Ebook",
    mentor: "Coach Yoso Lukito",
    mentorTitle: "Google Certified | Founder Sekolah Digital Business Indonesia",
    level: "Pemula",
    durationHours: 0,
    price: 149000,
    originalPrice: 375000,
    description:
      "Ebook ini berisi 50 formula copywriting yang dapat digunakan untuk berbagai kebutuhan pemasaran dan penjualan. Setiap formula dilengkapi dengan contoh, hook, CTA, serta AI prompt yang bisa membantu kamu menyusun copy dengan lebih cepat dan terarah. Materinya dapat diterapkan untuk berbagai kebutuhan, mulai dari konten media sosial, iklan, promosi produk, hingga landing page. Pembahasannya disusun secara praktis agar lebih mudah dipahami, dipilih sesuai kebutuhan, dan langsung dicoba untuk bisnis yang sedang dijalankan.",
    learnPoints: [
      "Memakai 50 formula copywriting untuk kebutuhan pemasaran dan penjualan.",
      "Menyusun hook yang menarik perhatian calon pembeli sejak kalimat pertama.",
      "Menulis CTA yang mengarahkan pembaca ke langkah berikutnya.",
      "Memanfaatkan 50+ AI prompt siap pakai agar penyusunan copy lebih cepat.",
      "Menerapkan formula ke konten media sosial, iklan, dan promosi produk.",
      "Menyesuaikan copy untuk landing page sesuai kebutuhan bisnis.",
    ],
    // Satu berkas PDF, bukan kumpulan seperti paket "3 Ebook Praktis", jadi
    // daftarnya memang satu baris. Isi 50 formulanya dirinci di `features`.
    modules: [
      { title: "Ebook 50 Formula Winning Copywriting & AI Prompt", videoCount: 1, duration: "Ebook PDF" },
    ],
    testimonials: [],
    updated: "Agustus 2026",
    // Folder Drive "50 Formula Copywriting AI untuk Meningkatkan Penjualan".
    driveFileId: "1wVr1K9oDAMWh5YyZ5lt26PnzBenO5bSC",
    image: "/ecourse/50-formula-copywriting.webp",
    mentorImage: "/bootcamp-image/coach-yoso.webp",
    isEbook: true,
    features: [
      "Ebook Eksklusif",
      "50 Formula Copywriting",
      "50+ AI Prompt Siap Pakai",
      "Contoh Hook, CTA & Copy Penjualan",
      "Cocok untuk Konten, Iklan & Landing Page",
    ],
  },
];

// Diturunkan dari `courses` supaya tombol filter di katalog hanya memunculkan
// kategori yang benar-benar ada isinya (kategori kosong = hasil "0 kelas ditemukan").
export const courseCategories: CourseCategory[] = [...new Set(courses.map((course) => course.category))];

export function getAllCourses(): Course[] {
  return courses;
}

/**
 * Jumlah video yang ditampilkan ke calon pembeli. Pakai `videoCount` kalau ada
 * (kelas yang materinya masih rilis bertahap), selain itu jumlahkan modulnya.
 */
export function getCourseVideoCount(course: Course): number {
  return course.videoCount ?? course.modules.reduce((sum, module) => sum + module.videoCount, 0);
}

export function getCourseBySlug(slug: string): Course | undefined {
  return courses.find((course) => course.slug === slug);
}

export function getRelatedCourses(slug: string, limit = 3): Course[] {
  const current = getCourseBySlug(slug);
  if (!current) return courses.slice(0, limit);

  const sameCategory = courses.filter((c) => c.slug !== slug && c.category === current.category);
  const rest = courses.filter((c) => c.slug !== slug && c.category !== current.category);
  return [...sameCategory, ...rest].slice(0, limit);
}

export function formatRupiah(value: number): string {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

export function discountPercent(price: number, originalPrice: number): number {
  return Math.round(100 - (price / originalPrice) * 100);
}

/** Builds the Drive folder URL a buyer opens after being granted per-email access. */
export function getCourseDriveUrl(driveFileId: string): string {
  return `https://drive.google.com/drive/folders/${driveFileId}`;
}

/**
 * Apakah kelas ini sedang bisa ditukarkan peserta bootcamp dengan nomor
 * sertifikatnya.
 *
 * Satu-satunya tempat `bootcampGift` dan `klaimHadiahDitutup` dipertemukan,
 * dan itu disengaja. Hadiah bootcamp dipajang di EMPAT tempat: badge di katalog,
 * formulir di halaman kelas, daftar tautan di halaman sertifikat, dan gerbang
 * di /api/bootcamp-klaim. Kalau masing-masing membaca sendiri, menutup jendela
 * penukaran berarti mengingat keempatnya, dan yang terlewat bukan sekadar tidak
 * rapi: badge yang tertinggal menjanjikan gratis pada kelas yang sudah tidak
 * bisa ditukar, dan route yang tertinggal tetap melayani penukaran setelah
 * formulirnya hilang dari layar.
 */
export function hadiahBootcampTersedia(course: Course): boolean {
  return Boolean(course.bootcampGift) && !BOOTCAMP_EVENT.klaimHadiahDitutup;
}

/** Kelas hadiah yang masih bisa ditukarkan; kosong begitu jendelanya ditutup. */
export function hadiahBootcampAktif(): Course[] {
  return courses.filter(hadiahBootcampTersedia);
}
