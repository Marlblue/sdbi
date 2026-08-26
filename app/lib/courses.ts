export interface CourseModule {
  title: string;
  videoCount: number;
  duration: string;
  /** Materi tambahan di luar yang dijanjikan judul produk — ditandai "BONUS" di halaman detail. */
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
  gradient: string;
  icon: string;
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
   * grantDriveAccess() di app/lib/googleDrive.ts setelah pembayaran lunas —
   * satu grant ke folder ini otomatis mencakup semua video di dalamnya.
   */
  driveFileId: string;
  /** Cover image path (public/). Kalau diisi, dipakai menggantikan gradient+icon di catalog & detail page. */
  image?: string;
  /** Foto mentor (public/). Kalau diisi, dipakai menggantikan avatar inisial di bagian mentor detail page. */
  mentorImage?: string;
  /**
   * Produk digital (ebook/PDF) bukan video course — dipakai untuk menyesuaikan copy
   * ("Video", "Durasi", "Sertifikat", dst.) di catalog & detail page yang defaultnya
   * ditulis untuk kelas video.
   */
  isEbook?: boolean;
  /** Bullet list "isi paket" di purchase card. Kalau diisi, menggantikan bullet video/durasi default. */
  features?: string[];
  /**
   * Jumlah video yang dijanjikan judul produk. Diisi hanya kalau `modules` belum
   * memuat seluruhnya — materi yang rilis bertahap. Angka inilah yang tampil di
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
    gradient: "from-blue-600 to-indigo-800",
    icon: "🎬",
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
    // pendek dari 50 karena sisanya belum diunggah — lihat `videoCount`.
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
    image: "/ecourse/50-ecourse.jpeg",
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
    slug: "3-ebook-praktis-bisnis-yoso-lukito",
    title: "3 Ebook Praktis untuk Membangun Bisnis & Meningkatkan Penjualan",
    category: "Ebook",
    mentor: "Coach Yoso Lukito",
    mentorTitle: "Google Certified | Founder Sekolah Digital Business Indonesia",
    level: "Pemula",
    durationHours: 0,
    gradient: "from-amber-500 to-orange-700",
    icon: "📚",
    price: 5000,
    originalPrice: 149000,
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
    // apa adanya — beberapa di antaranya masih membawa jejak upload seperti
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
    image: "/ecourse/ebook.jpeg",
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
    gradient: "from-sky-600 to-blue-900",
    icon: "✍️",
    price: 35000,
    originalPrice: 250000,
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
    // Satu berkas PDF, bukan kumpulan seperti paket "3 Ebook Praktis" — jadi
    // daftarnya memang satu baris. Isi 50 formulanya dirinci di `features`.
    modules: [
      { title: "Ebook 50 Formula Winning Copywriting & AI Prompt", videoCount: 1, duration: "Ebook PDF" },
    ],
    testimonials: [],
    updated: "Agustus 2026",
    // Folder Drive "50 Formula Copywriting AI untuk Meningkatkan Penjualan".
    driveFileId: "1wVr1K9oDAMWh5YyZ5lt26PnzBenO5bSC",
    image: "/ecourse/50-formula-copywriting.jpeg",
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
