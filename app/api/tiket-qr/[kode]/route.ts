import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { normalizeTicketCode, ticketUrl } from '../../../lib/bootcampTicket';

/**
 * QR tiket sebagai PNG berdiri sendiri, supaya bisa dikirim sebagai GAMBAR di
 * WhatsApp — bukan cuma tautan. Peserta yang sinyalnya mati di lobi hotel masih
 * punya QR-nya tersimpan di galeri chat.
 *
 * Sengaja tidak menyentuh spreadsheet: isinya hanya URL tiket yang sudah ada di
 * tangan peminta, jadi satu pembacaan sheet per permintaan gambar tidak
 * membeli keamanan apa pun — hanya kuota API dan waktu tunggu Fonnte.
 * Keabsahan tiket diputuskan saat QR-nya dipindai, bukan saat digambar.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kode: string }> }
) {
  const { kode } = await params;
  const code = normalizeTicketCode(kode);
  if (!code) {
    return NextResponse.json({ error: 'Kode tiket tidak valid.' }, { status: 400 });
  }

  const png = await QRCode.toBuffer(ticketUrl(code), {
    type: 'png',
    width: 720,
    margin: 2,
    // Level Q menahan sekitar 25% kerusakan modul: QR ini akan dipindai dari
    // layar HP yang buram, retak, atau menyala terlalu terang di meja registrasi.
    errorCorrectionLevel: 'Q',
    color: { dark: '#01072bff', light: '#ffffffff' },
  });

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
