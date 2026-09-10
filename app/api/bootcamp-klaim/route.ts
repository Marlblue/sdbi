import { NextRequest, NextResponse } from 'next/server';
import { getCourseBySlug } from '../../lib/courses';
import { normalizeCertificateCode } from '../../lib/bootcampCertificate';
import { normalizeEmpatDigit } from '../../lib/bootcampKlaim';
import { claimGift } from '../../lib/bootcampSheet';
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
 *
 * Seluruh keputusan sah/tidaknya penukaran ada di claimGift(), bukan di sini:
 * ini baca-lalu-tulis di atas spreadsheet tanpa transaksi, jadi pemeriksaan dan
 * pencatatannya harus duduk di dalam satu antrean yang sama. Route ini tinggal
 * menerjemahkan hasilnya jadi pesan, lalu memberi akses Drive.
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

  let body: { kode?: unknown; email?: unknown; slug?: unknown; wa?: unknown };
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

  const kode = normalizeCertificateCode(typeof body.kode === 'string' ? body.kode : '');
  if (!kode) {
    return bad('Nomor sertifikat tidak dikenali. Salin ulang dari pesan WhatsApp panitia.');
  }

  const empatDigit = normalizeEmpatDigit(body.wa);
  if (!empatDigit) {
    return bad('Masukkan empat digit terakhir nomor WhatsApp yang Anda daftarkan.');
  }

  let hasil;
  try {
    hasil = await claimGift({ kode, email, empatDigit, slug: course.slug });
  } catch (err) {
    // Sheet tak terbaca bukan berarti kodenya salah, dan itu dua pesan yang sangat
    // berbeda buat peserta yang sedang menunggu haknya.
    console.error('Gagal memproses klaim hadiah bootcamp:', err);
    return bad('Data peserta sedang tidak bisa dibaca. Coba lagi beberapa saat lagi.', 503);
  }

  if (hasil.status === 'tidak-ditemukan') {
    return bad('Nomor sertifikat ini tidak ditemukan. Pastikan memakai tautan terbaru dari panitia.');
  }
  if (hasil.status === 'wa-tidak-cocok') {
    // Sengaja tidak menyebut nomor mana pun, bahkan sebagian. Yang bertanya
    // belum tentu peserta, dan halaman ini bisa dibuka siapa saja.
    return bad(
      'Empat digit terakhir nomor WhatsApp tidak cocok dengan data pendaftaran nomor sertifikat ini. ' +
        'Pakai nomor yang Anda isi saat mendaftar bootcamp.',
      403
    );
  }
  if (hasil.status === 'email-lain') {
    return bad(
      'Nomor sertifikat ini sudah ditukarkan dengan email lain. Kalau ini milik Anda, hubungi panitia lewat WhatsApp.',
      409
    );
  }

  // Haknya sudah tercatat di sheet, jadi tinggal mengirimkannya. Tetap dicoba
  // walau `sudahPernah`: baris yang tercatat tapi grant-nya gagal kemarin cuma
  // bisa diperbaiki dari sini.
  try {
    await grantDriveAccess(course.driveFileId, email);
  } catch (err) {
    // Google menolak pemberian izin yang sudah ada. Peserta yang menekan tombol
    // dua kali sebenarnya sudah punya aksesnya, jadi itu bukan kegagalan yang
    // perlu ditampilkan sebagai kegagalan.
    const pesan = err instanceof Error ? err.message : String(err);
    if (!/already|duplicate|exists/i.test(pesan)) {
      console.error('Gagal memberi akses Drive saat klaim hadiah:', err);
      return bad('Akses gagal diberikan. Coba lagi, atau hubungi panitia lewat WhatsApp.', 502);
    }
  }

  return NextResponse.json({
    ok: true,
    nama: hasil.registrant.nama,
    judul: course.title,
    sudahPernah: hasil.sudahPernah,
  });
}
