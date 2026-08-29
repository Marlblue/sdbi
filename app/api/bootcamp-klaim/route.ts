import { NextRequest, NextResponse } from 'next/server';
import { getCourseBySlug } from '../../lib/courses';
import { normalizeCertificateCode } from '../../lib/bootcampCertificate';
import { getRegistrantByCertificateCode, saveGiftClaim } from '../../lib/bootcampSheet';
import { grantDriveAccess } from '../../lib/googleDrive';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';

/**
 * Menukarkan satu hadiah bootcamp dengan nomor sertifikat.
 *
 * Penukaran memakai jalur pengiriman yang sama dengan pembeli: akses Drive
 * diberikan per-email lewat grantDriveAccess(), bukan tautan "siapa pun yang
 * punya link". Kelas-kelas ini juga dijual, jadi satu tautan terbuka akan
 * beredar dan menggugurkan produknya.
 *
 * Sheet pendaftar bootcamp tidak punya kolom email sama sekali, jadi email
 * ditanyakan di sini. Itu bukan sekadar keperluan teknis: emailnya sekalian
 * mengisi kolom yang selama ini kosong.
 */

const RATE_LIMIT = 8;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

/** Cukup ketat untuk menolak salah ketik, cukup longgar untuk alamat yang sah. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`bootcamp-klaim:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return bad('Terlalu banyak percobaan. Coba lagi beberapa menit lagi.', 429);
  }

  let body: { kode?: unknown; email?: unknown; slug?: unknown };
  try {
    body = await request.json();
  } catch {
    return bad('Permintaan tidak terbaca.');
  }

  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const course = getCourseBySlug(slug);
  if (!course || !course.bootcampGift) {
    return bad('Kelas ini tidak termasuk hadiah bootcamp.');
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!EMAIL_PATTERN.test(email)) {
    return bad('Masukkan alamat email yang benar.');
  }

  const kodeMentah = typeof body.kode === 'string' ? body.kode : '';
  const kode = normalizeCertificateCode(kodeMentah);
  if (!kode) {
    return bad('Nomor sertifikat tidak dikenali. Salin ulang dari pesan WhatsApp panitia.');
  }

  let registrant;
  try {
    registrant = await getRegistrantByCertificateCode(kode);
  } catch (err) {
    // Sheet tak terbaca bukan berarti kodenya salah, dan itu dua pesan yang sangat
    // berbeda buat peserta yang sedang menunggu haknya.
    console.error('Gagal membaca sheet saat klaim hadiah bootcamp:', err);
    return bad('Data peserta sedang tidak bisa dibaca. Coba lagi beberapa saat lagi.', 503);
  }

  if (!registrant || !registrant.nomorSertifikat) {
    return bad('Nomor sertifikat ini tidak ditemukan. Pastikan memakai tautan terbaru dari panitia.');
  }

  // Satu kode terikat ke satu email pada penukaran pertama. Kode dikirim lewat
  // WhatsApp ke satu orang; kode yang sama datang dengan email lain lebih
  // mungkin diteruskan daripada peserta yang berganti alamat.
  const emailTerikat = registrant.emailKlaim.trim().toLowerCase();
  if (emailTerikat && emailTerikat !== email) {
    return bad(
      'Nomor sertifikat ini sudah ditukarkan dengan email lain. Kalau ini milik Anda, hubungi panitia lewat WhatsApp.',
      409
    );
  }

  const sudah = registrant.hadiahDiklaim
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    await grantDriveAccess(course.driveFileId, email);
  } catch (err) {
    // Google menolak pemberian izin yang sudah ada. Peserta yang menekan tombol
    // dua kali sebenarnya sudah punya aksesnya, jadi itu bukan kegagalan yang
    // perlu ditampilkan sebagai kegagalan.
    const pesan = err instanceof Error ? err.message : String(err);
    const sudahPunya = /already|duplicate|exists/i.test(pesan);
    if (!sudahPunya) {
      console.error('Gagal memberi akses Drive saat klaim hadiah:', err);
      return bad('Akses gagal diberikan. Coba lagi, atau hubungi panitia lewat WhatsApp.', 502);
    }
  }

  const daftarBaru = sudah.includes(course.slug) ? sudah : [...sudah, course.slug];
  try {
    await saveGiftClaim(registrant.rowNumber, email, daftarBaru);
  } catch (err) {
    // Aksesnya sudah diberikan; yang gagal cuma catatannya. Menahan pesan
    // sukses di sini akan membuat peserta menekan tombol lagi padahal materinya
    // sudah terbuka di email mereka.
    console.error('Akses Drive diberikan tapi gagal dicatat di sheet:', err);
  }

  return NextResponse.json({
    ok: true,
    nama: registrant.nama,
    judul: course.title,
    sudahPernah: sudah.includes(course.slug),
  });
}
