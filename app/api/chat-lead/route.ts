import { NextRequest, NextResponse } from 'next/server';
import { kabariAdminLead } from '../../lib/fonnte';
import { postToSheetWebhook, sheetWarning } from '../../lib/sheetWebhook';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import { EMAIL_MAX_LENGTH, kenaJebakan, oneLine, readField } from '../../lib/formInput';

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
  // oneLine() dipasang di titik penempelan, bukan saat membaca body: nilainya
  // masih boleh mengandung baris baru waktu ditulis ke sheet (selnya memang
  // menampung teks berbaris), yang tidak boleh cuma di pesan berbentuk blok ini.
  return (
    `*Lead Baru dari Website SDBI*\n\n` +
    `Nama: ${oneLine(nama)}\n` +
    `WhatsApp: ${oneLine(phone) || '-'}\n` +
    `Email: ${oneLine(email) || '-'}\n` +
    `Layanan: ${oneLine(layanan) || '-'}\n` +
    `Sumber: ${oneLine(sumber) || '-'}\n` +
    `Halaman: ${oneLine(page) || '-'}` +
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

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
  }

  // Bot yang mengisi isian tersembunyi dibalas sukses tanpa menulis apa pun.
  if (kenaJebakan(body)) {
    console.warn('Chat lead: isian jebakan terisi, kiriman diabaikan.');
    return NextResponse.json({ ok: true });
  }

  const nama = readField(body.nama);
  if (!nama) {
    return NextResponse.json({ error: 'Nama tidak boleh kosong.' }, { status: 400 });
  }
  const phone = readField(body.phone, 25);
  const email = readField(body.email, EMAIL_MAX_LENGTH);
  const layanan = readField(body.layanan);
  const sumber = readField(body.sumber);
  // Path halaman, bukan URL utuh, tapi query string yang panjang masih masuk akal.
  const page = readField(body.page, 300);

  // Sheet dulu, notifikasi belakangan, supaya pesan WhatsApp-nya bisa membawa
  // kabar kalau baris sheet-nya gagal ditulis. Kalau tidak, lead yang hilang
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

  kabariAdminLead(buildLeadMessage({ nama, phone, email, layanan, sumber, page }, sheetError)).catch(
    (err) => console.error('Fonnte Fetch Error:', err)
  );

  // Pengirim tetap dibalas sukses walau sheet-nya gagal: datanya sudah aman di
  // notifikasi WhatsApp, dan error di sini cuma memancing dia mengirim ulang.
  return NextResponse.json({ ok: true });
}
