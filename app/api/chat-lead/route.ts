import { NextRequest, NextResponse } from 'next/server';
import { kabariAdminLead, sendFonnteMessage } from '../../lib/fonnte';
import { sendLeadFallbackEmail } from '../../lib/email';
import { kabariLead, type DepsKabarLead } from '../../lib/kabarLead';
import { alertOps, kabarLeadBaru } from '../../lib/opsAlert';
import { postToSheetWebhook, sheetWarning } from '../../lib/sheetWebhook';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import {
  EMAIL_MAX_LENGTH,
  kenaJebakan,
  nomorTeleponWajar,
  oneLine,
  readField,
} from '../../lib/formInput';

/** Efek samping sungguhan untuk kabariLead(). Urutannya dijaga test di kabarLead.test.ts. */
const depsKabarLead: DepsKabarLead = {
  kirimWaTerbatas: kabariAdminLead,
  kirimWa: sendFonnteMessage,
  kirimEmail: sendLeadFallbackEmail,
  log: (pesan, err) => console.error(pesan, err ?? ''),
};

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
  // Formulir di browser sudah memeriksa ini, tapi route ini bisa dipanggil
  // langsung, dan lead yang nomornya "123" tidak bisa dihubungi siapa pun.
  if (!nomorTeleponWajar(phone)) {
    return NextResponse.json({ error: 'Nomor HP tidak valid.' }, { status: 400 });
  }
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

  const kabar = await kabariLead(
    buildLeadMessage({ nama, phone, email, layanan, sumber, page }, sheetError),
    sheetError,
    depsKabarLead
  );

  // Selama ada satu salinan yang sampai ke manusia (sheet, WhatsApp, atau email),
  // pengirim dibalas sukses: error di sini cuma memancing dia mengirim ulang data
  // yang sudah aman. Kalau tidak ada sama sekali, justru kiriman ulang itulah
  // satu-satunya jalan datanya selamat.
  if (kabar === 'hilang') {
    // Sheet, WhatsApp, dan email ketiganya gagal, jadi grup tim satu-satunya
    // jalur yang mungkin masih hidup. Isi lead-nya tidak ikut (lihat opsAlert.ts);
    // yang dikabarkan adalah bahwa ketiga jalur itu sedang mati.
    alertOps(
      'lead-hilang',
      'Lead chat GAGAL tersimpan: sheet, WhatsApp Fonnte, dan email cadangan semuanya gagal. ' +
        'Pengisi diminta mengirim ulang. Periksa GOOGLE_SHEET_WEBHOOK_URL, saldo Fonnte, dan Resend.'
    );
    return NextResponse.json(
      { error: 'Data belum berhasil tersimpan. Silakan coba lagi beberapa saat lagi.' },
      { status: 502 }
    );
  }
  kabarLeadBaru('Lead chat & CTA', sheetError);
  return NextResponse.json({ ok: true });
}
