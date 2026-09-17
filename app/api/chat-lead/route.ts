import { NextRequest, NextResponse } from 'next/server';
import { atribusiUntukSheet, bersihkanAtribusi } from '../../lib/atribusi';
import { kabariLead } from '../../lib/kabarLead';
import { depsKabarLead } from '../../lib/kabarLeadDeps';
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
    // Kolom-kolom atribusi kampanye. Butuh versi chat-lead-webhook.gs yang
    // mengenalnya; versi lama mengabaikan ruas yang tidak dikenal tanpa galat.
    ...atribusiUntukSheet(bersihkanAtribusi(body.atribusi)),
  });
  if (sheetError) {
    console.error('Chat Lead Sheet Error:', sheetError);
  }

  // Ditunggu HANYA saat sheet-nya gagal: saat itu kabar ini satu-satunya salinan
  // lead, jadi balasan sukses baru boleh berangkat setelah salinannya punya
  // rumah. Di keadaan normal tetap tidak ditunggu, supaya Fonnte yang lambat
  // tidak menahan tombol kirim. kabariLead() tidak pernah melempar.
  const pesan = buildLeadMessage({ nama, phone, email, layanan, sumber, page }, sheetError);
  const kabar = kabariLead(pesan, sheetError, depsKabarLead);
  if (sheetError) await kabar;

  // Pengirim tetap dibalas sukses walau sheet-nya gagal: salinannya sudah
  // dipegang WhatsApp atau email admin, dan error di sini cuma memancing dia
  // mengirim ulang.
  return NextResponse.json({ ok: true });
}
