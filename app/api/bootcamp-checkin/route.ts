import { NextRequest, NextResponse } from 'next/server';
import { checkInTicket } from '../../lib/bootcampSheet';
import { normalizeTicketCode } from '../../lib/bootcampTicket';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import { matchesSecret } from '../../lib/secretCompare';

/**
 * Check-in peserta di meja registrasi. Dipanggil dari /checkin, layar pemindai
 * yang dipegang panitia.
 *
 * Semua keputusan sah/tidaknya tiket diambil DI SINI, bukan di browser: HP
 * panitia cuma membaca QR jadi teks lalu menanyakannya ke server. Kunci panitia
 * pun tidak pernah dipakai untuk membuka apa-apa di sisi klien — ia hanya
 * dititipkan bolak-balik untuk dibandingkan di server.
 */

// Panitia memindai bertubi-tubi saat peserta datang berombongan, jadi batasnya
// jauh lebih longgar daripada form publik — yang dicegah cuma skrip yang
// menebak kode tiket, bukan antrean registrasi yang bergerak cepat.
const RATE_LIMIT = 120;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`bootcamp-checkin:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { ok: false, status: 'error', message: 'Terlalu banyak permintaan. Tunggu sebentar.' },
      { status: 429 }
    );
  }

  const expectedKey = process.env.BOOTCAMP_CHECKIN_KEY;
  if (!expectedKey) {
    return NextResponse.json(
      { ok: false, status: 'error', message: 'BOOTCAMP_CHECKIN_KEY belum dikonfigurasi di server.' },
      { status: 500 }
    );
  }

  let body: { kode?: unknown; kunci?: unknown; periksaKunci?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, status: 'error', message: 'Payload tidak valid.' },
      { status: 400 }
    );
  }

  const kunci = typeof body.kunci === 'string' ? body.kunci : '';
  if (!matchesSecret(kunci, expectedKey)) {
    return NextResponse.json(
      { ok: false, status: 'kunci-salah', message: 'Kunci panitia salah.' },
      { status: 401 }
    );
  }

  // Gerbang kunci di /checkin memanggil ini tanpa kode tiket, hanya untuk
  // memastikan kuncinya benar sebelum panitia dilepas ke layar pemindai.
  // Dijawab di sini, sebelum menyentuh spreadsheet: yang ditanyakan cuma kunci.
  if (body.periksaKunci === true) {
    return NextResponse.json({ ok: true, status: 'kunci-ok', message: 'Kunci panitia benar.' });
  }

  const code = normalizeTicketCode(typeof body.kode === 'string' ? body.kode : '');
  if (!code) {
    return NextResponse.json({
      ok: false,
      status: 'tidak-ditemukan',
      message: 'Yang dipindai bukan kode tiket bootcamp.',
    });
  }

  try {
    const result = await checkInTicket(code);

    switch (result.status) {
      case 'ok':
        return NextResponse.json({
          ok: true,
          status: 'ok',
          kode: code,
          nama: result.registrant.nama,
          message: `Selamat datang, ${result.registrant.nama}`,
          waktu: result.at,
        });
      case 'sudah-checkin':
        return NextResponse.json({
          ok: false,
          status: 'sudah-checkin',
          kode: code,
          nama: result.registrant.nama,
          message: `Tiket ini sudah dipakai check-in pada ${result.at}`,
          waktu: result.at,
        });
      case 'belum-lunas':
        return NextResponse.json({
          ok: false,
          status: 'belum-lunas',
          kode: code,
          nama: result.registrant.nama,
          message: 'Pembayaran peserta ini belum tercatat lunas di spreadsheet.',
        });
      default:
        return NextResponse.json({
          ok: false,
          status: 'tidak-ditemukan',
          kode: code,
          message: 'Kode tiket tidak terdaftar.',
        });
    }
  } catch (err) {
    // Panitia sedang berdiri di depan antrean: sebutkan bahwa ini masalah
    // sistem, jangan sampai terbaca sebagai "tiket peserta ini palsu".
    console.error('Check-in bootcamp gagal:', err);
    return NextResponse.json(
      {
        ok: false,
        status: 'error',
        message: 'Gagal menghubungi spreadsheet. Catat kode ini manual, lalu coba lagi.',
      },
      { status: 502 }
    );
  }
}
