import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { normalizeTicketCode, ticketUrl } from '../../../lib/bootcampTicket';
import { getClientIp, isRateLimited } from '../../../lib/rateLimit';

/**
 * QR tiket sebagai PNG berdiri sendiri, supaya bisa dikirim sebagai GAMBAR di
 * WhatsApp, bukan cuma tautan. Peserta yang sinyalnya mati di lobi hotel masih
 * punya QR-nya tersimpan di galeri chat.
 *
 * Sengaja tidak menyentuh spreadsheet: isinya hanya URL tiket yang sudah ada di
 * tangan peminta, jadi satu pembacaan sheet per permintaan gambar tidak
 * membeli keamanan apa pun, hanya kuota API dan waktu tunggu Fonnte.
 * Keabsahan tiket diputuskan saat QR-nya dipindai, bukan saat digambar.
 */

/**
 * Longgar, karena yang dijaga bukan rahasia: satu peserta wajar memuat ulang
 * QR-nya beberapa kali, dan Fonnte mengambil gambar yang sama untuk tiap blast.
 * Yang ditahan cuma penyalahgunaan sebagai pembakar CPU, karena tiap permintaan
 * merender PNG 720px dari nol dan endpoint ini tidak punya penjaga lain.
 */
const RATE_LIMIT = 60;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ kode: string }> }
) {
  if (isRateLimited(`tiket-qr:${getClientIp(request)}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.' },
      { status: 429 }
    );
  }

  const { kode } = await params;
  const code = normalizeTicketCode(kode);
  if (!code) {
    return NextResponse.json({ error: 'Kode tiket tidak valid.' }, { status: 400 });
  }

  // Dibungkus karena kegagalannya tidak berhenti di sini: Fonnte mengunduh URL
  // ini sendiri, dan 500 tanpa bentuk membuatnya membatalkan SELURUH pesan
  // tiket, bukan cuma lampirannya. Dengan balasan yang jelas, jalur mundur di
  // sendTicket() bisa mengirim ulang tanpa gambar dan peserta tetap dapat
  // tautan tiketnya.
  let png: Buffer;
  try {
    png = await QRCode.toBuffer(ticketUrl(code), {
      type: 'png',
      width: 720,
      margin: 2,
      // Level Q menahan sekitar 25% kerusakan modul: QR ini akan dipindai dari
      // layar HP yang buram, retak, atau menyala terlalu terang di meja registrasi.
      errorCorrectionLevel: 'Q',
      color: { dark: '#01072bff', light: '#ffffffff' },
    });
  } catch (err) {
    console.error(`Gagal merender QR tiket ${code}:`, err);
    return NextResponse.json({ error: 'QR tiket gagal dibuat.' }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      // Kode tiket tidak pernah berubah isinya, jadi aman di-cache lama. `private`
      // menahan CDN/proxy bersama ikut menyimpan gambar milik satu peserta.
      'Cache-Control': 'private, max-age=86400',
      'Content-Disposition': `inline; filename="tiket-${code}.png"`,
    },
  });
}
