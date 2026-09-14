import { NextRequest, NextResponse } from 'next/server';
import { kabariAdminLead } from '../../lib/fonnte';
import { postToSheetWebhook, sheetWarning } from '../../lib/sheetWebhook';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import { EMAIL_MAX_LENGTH, kenaJebakan, oneLine, readField } from '../../lib/formInput';

/**
 * Formulir konsultasi di /sts-landing-page.
 *
 * Alurnya sengaja sama persis dengan /api/chat-lead: tulis satu baris ke Apps
 * Script, lalu kabari admin lewat WhatsApp. Bedanya cuma tujuan spreadsheet,
 * karena ini merek lain dan lead-nya tidak boleh tercampur dengan lead SDBI.
 */

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

/** Isian bebas yang memang panjang; dibatasi supaya satu kiriman tidak jadi novel di sel sheet. */
const KEBUTUHAN_MAX_LENGTH = 2000;

/** Pilihan yang membuka isian bebas di formulir. */
const LAINNYA = 'Lainnya';

/**
 * "Lainnya" digabung dengan keterangannya di sini, satu kali, bukan di masing-
 * masing tujuan. Sheet, notifikasi WhatsApp, dan email dari Apps Script jadi
 * pasti menyebut hal yang sama, dan Apps Script tidak perlu ikut tahu aturan ini.
 *
 * Bentuknya "Lainnya - Agrikultur", bukan "Agrikultur" saja, supaya kolomnya
 * tetap bisa disaring: yang mengisi sendiri masih terkumpul di bawah satu label.
 */
function gabungLainnya(pilihan: string, keterangan: string): string {
  if (pilihan !== LAINNYA) return pilihan;
  return keterangan ? `${LAINNYA} - ${keterangan}` : LAINNYA;
}

interface Lead {
  nama: string;
  whatsapp: string;
  email: string;
  perusahaan: string;
  ukuran: string;
  industri: string;
  solusi: string;
  kebutuhan: string;
  halaman: string;
}

function buildPesan(lead: Lead, sheetError: string | null): string {
  // oneLine() dipasang di titik penempelan, bukan saat membaca body: nilainya
  // masih boleh berbaris banyak waktu ditulis ke sheet (selnya memang menampung
  // teks berbaris), yang tidak boleh cuma di pesan berbentuk blok seperti ini.
  const f = (nilai: string) => oneLine(nilai) || '-';
  return (
    `*Lead Baru: Sinergi Tuntas Solusi*\n\n` +
    `Nama: ${f(lead.nama)}\n` +
    `WhatsApp: ${f(lead.whatsapp)}\n` +
    `Email: ${f(lead.email)}\n` +
    `Perusahaan: ${f(lead.perusahaan)}\n` +
    `Ukuran: ${f(lead.ukuran)}\n` +
    `Industri: ${f(lead.industri)}\n` +
    `Solusi: ${f(lead.solusi)}\n` +
    `Kebutuhan: ${f(lead.kebutuhan)}\n` +
    `Halaman: ${f(lead.halaman)}` +
    sheetWarning(sheetError)
  );
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`sts-lead:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.' },
      { status: 429 }
    );
  }

  const webhookUrl = process.env.STS_SHEET_WEBHOOK_URL;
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
    console.warn('STS lead: isian jebakan terisi, kiriman diabaikan.');
    return NextResponse.json({ ok: true });
  }

  const lead: Lead = {
    nama: readField(body.nama),
    whatsapp: readField(body.whatsapp, 25),
    email: readField(body.email, EMAIL_MAX_LENGTH),
    perusahaan: readField(body.perusahaan),
    ukuran: readField(body.ukuran),
    industri: gabungLainnya(readField(body.industri), readField(body.industriLainnya)),
    solusi: gabungLainnya(readField(body.solusi), readField(body.solusiLainnya)),
    kebutuhan: readField(body.kebutuhan, KEBUTUHAN_MAX_LENGTH),
    // Path halaman, bukan URL utuh, tapi query string kampanye masih masuk akal.
    halaman: readField(body.halaman, 300),
  };

  // Nama dan kontak adalah satu-satunya hal yang membuat baris ini bisa
  // ditindaklanjuti; sisanya boleh kosong tanpa merugikan siapa pun.
  if (!lead.nama) {
    return NextResponse.json({ error: 'Nama tidak boleh kosong.' }, { status: 400 });
  }
  if (!lead.whatsapp && !lead.email) {
    return NextResponse.json(
      { error: 'Isi nomor WhatsApp atau email supaya kami bisa menghubungi Anda.' },
      { status: 400 }
    );
  }

  // Sheet dulu, notifikasi belakangan, supaya pesan WhatsApp-nya bisa membawa
  // kabar kalau baris sheet-nya gagal ditulis. Kalau tidak, lead yang hilang
  // dari spreadsheet tidak meninggalkan jejak apa pun.
  const sheetError = await postToSheetWebhook(webhookUrl, { ...lead });
  if (sheetError) {
    console.error('STS Lead Sheet Error:', sheetError);
  }

  kabariAdminLead(buildPesan(lead, sheetError)).catch((err) =>
    console.error('STS Lead Fonnte Error:', err)
  );

  // Pengirim tetap dibalas sukses walau sheet-nya gagal: datanya sudah aman di
  // notifikasi WhatsApp, dan error di sini cuma memancing dia mengirim ulang.
  return NextResponse.json({ ok: true });
}
