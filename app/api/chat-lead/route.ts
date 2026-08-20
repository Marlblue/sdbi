import { NextRequest, NextResponse } from 'next/server';
import { sendFonnteMessage } from '../../lib/fonnte';
import { postToSheetWebhook, sheetWarning } from '../../lib/sheetWebhook';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

function buildLeadMessage(
  {
    nama,
    phone,
    email,
    layanan,
    sumber,
    page,
  }: {
    nama: string;
    phone: string;
    email: string;
    layanan: string;
    sumber: string;
    page: string;
  },
  sheetError: string | null
): string {
  return (
    `*Lead Baru dari Website SDBI*\n\n` +
    `Nama: ${nama}\n` +
    `WhatsApp: ${phone || '-'}\n` +
    `Email: ${email || '-'}\n` +
    `Layanan: ${layanan || '-'}\n` +
    `Sumber: ${sumber || '-'}\n` +
    `Halaman: ${page || '-'}` +
    sheetWarning(sheetError)
  );
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`chat-lead:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.' },
      { status: 429 }
    );
  }

  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;

  if (!webhookUrl) {
    return NextResponse.json(
      { error: 'Integrasi spreadsheet belum dikonfigurasi.' },
      { status: 500 }
    );
  }

  let body: { page?: unknown; nama?: unknown; phone?: unknown; email?: unknown; layanan?: unknown; sumber?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
  }

  const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
  if (!nama) {
    return NextResponse.json({ error: 'Nama tidak boleh kosong.' }, { status: 400 });
  }
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const email = typeof body.email === 'string' ? body.email : '';
  const layanan = typeof body.layanan === 'string' ? body.layanan : '';
  const sumber = typeof body.sumber === 'string' ? body.sumber : '';
  const page = typeof body.page === 'string' ? body.page : '';

  // Sheet dulu, notifikasi belakangan, supaya pesan WhatsApp-nya bisa membawa
  // kabar kalau baris sheet-nya gagal ditulis — kalau tidak, lead yang hilang
  // dari spreadsheet tidak meninggalkan jejak apa pun.
  const sheetError = await postToSheetWebhook(webhookUrl, {
    nama: nama || '-',
    phone: phone || '-',
    page,
    email,
    layanan,
    sumber,
  });
  if (sheetError) {
    console.error('Chat Lead Sheet Error:', sheetError);
  }

  sendFonnteMessage(buildLeadMessage({ nama, phone, email, layanan, sumber, page }, sheetError)).catch(
    (err) => console.error('Fonnte Fetch Error:', err)
  );

  // Pengirim tetap dibalas sukses walau sheet-nya gagal: datanya sudah aman di
  // notifikasi WhatsApp, dan error di sini cuma memancing dia mengirim ulang.
  return NextResponse.json({ ok: true });
}
