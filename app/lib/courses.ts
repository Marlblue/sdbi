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

export type CourseCategory = "Social Media" | "Advertising" | "Marketplace" | "Ebook";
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
}

export const courses: Course[] = [
  {
    slug: "3-ebook-praktis-bisnis-yoso-lukito",
    title: "3 Ebook Praktis untuk Membangun Bisnis & Meningkatkan Penjualan",
    badge: "Terbaru",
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
      { title: "50 Formula Copywriting & AI Prompt", videoCount: 1, duration: "Ebook PDF", bonus: true },
      { title: "Meta Business Setup Mastery", videoCount: 1, duration: "Ebook PDF", bonus: true },
      {
        title: "Panduan Lengkap Menghubungkan Google Tag Manager dengan Meta Pixel",
        videoCount: 1,
        duration: "Panduan Visual PDF",
        bonus: true,
      },
    ],
    testimonials: [],
    updated: "Agustus 2026",
    // Folder Drive "Ebook sdbi".
    driveFileId: "1BHkJUPb7OPdfjqaShT5K7TUSZxLllJdd",
    image: "/ecourse/ebook.jpeg",
    mentorImage: "/bootcamp-image/coach-yoso.webp",
    isEbook: true,
    features: [
      "3 Ebook Utama + 3 Ebook Bonus",
      "Akses Digital",
      "Materi Praktis & Implementatif",
      "Coach Yoso Lukito",
    ],
  },
];

// Diturunkan dari `courses` supaya tombol filter di katalog hanya memunculkan
// kategori yang benar-benar ada isinya (kategori kosong = hasil "0 kelas ditemukan").
export const courseCategories: CourseCategory[] = [...new Set(courses.map((course) => course.category))];

export function getAllCourses(): Course[] {
  return courses;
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
