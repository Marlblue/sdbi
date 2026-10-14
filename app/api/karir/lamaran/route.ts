import { NextRequest, NextResponse } from 'next/server';
import { alertOps, kabarLeadBaru } from '../../../lib/opsAlert';
import { postToSheetWebhook } from '../../../lib/sheetWebhook';
import { getClientIp, isRateLimited } from '../../../lib/rateLimit';
import { buatPencatatKiriman } from '../../../lib/kirimanUlang';
import { kenaJebakan, readField } from '../../../lib/formInput';
import { lowonganBySlug, masihDibuka } from '../../../lib/lowongan';
import { kunciDuplikat, periksaLamaran } from '../../../lib/lamaranKarir';

/**
 * Lebih longgar dari formulir konsultasi (5 per 5 menit): satu pelamar yang
 * sungguhan memang wajar mengirim beberapa lamaran berturut-turut untuk posisi
 * yang berbeda dalam satu kunjungan.
 */
const RATE_LIMIT = 8;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

/** Pencatat sendiri, bukan berbagi dengan formulir lain. Alasannya di kirimanUlang.ts. */
const kiriman = buatPencatatKiriman({ windowMs: 15 * 60 * 1000 });

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`karir:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.' },
      { status: 429 }
    );
  }

  const webhookUrl = process.env.KARIR_SHEET_WEBHOOK_URL;
  if (!webhookUrl) {
    return NextResponse.json(
      { error: 'Integrasi spreadsheet lamaran belum dikonfigurasi.' },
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
    console.warn('Lamaran karir: isian jebakan terisi, kiriman diabaikan.');
    return NextResponse.json({ ok: true });
  }

  // Posisinya ditentukan dari slug di sini, bukan dari judul yang dikirim
  // browser. Tanpa ini satu kiriman rakitan bisa menulis posisi karangan ke
  // sheet, dan tim membaca baris yang seolah-olah berasal dari lowongan resmi.
  const slug = readField(body.posisi, 120);
  const posisi = lowonganBySlug(slug);
  if (!posisi || !masihDibuka(posisi)) {
    return NextResponse.json(
      { error: 'Lowongan ini sudah tidak menerima lamaran.' },
      { status: 400 }
    );
  }

  const hasil = periksaLamaran(body);
  if (!hasil.ok) {
    return NextResponse.json({ error: hasil.error }, { status: 400 });
  }
  const data = hasil.data;

  const kunci = kunciDuplikat(posisi.slug, data);
  if (kiriman.duplikat(kunci)) {
    console.warn('Lamaran karir duplikat, tidak ditulis ulang:', kunci);
    return NextResponse.json({ ok: true });
  }

  const sheetError = await postToSheetWebhook(webhookUrl, {
    posisi: posisi.posisi,
    slug: posisi.slug,
    divisi: posisi.divisi,
    tipe: posisi.tipe,
    nama: data.nama,
    email: data.email,
    whatsapp: data.whatsapp,
    domisili: data.domisili,
    tautanCv: data.tautanCv,
    tautanPortofolio: data.tautanPortofolio,
    catatan: data.catatan,
  });

  if (sheetError) {
    console.error('Lamaran Karir Sheet Error:', sheetError);
    // Berbeda dari jalur lead: tidak ada notifikasi WhatsApp atau email
    // cadangan di sini, jadi sheet yang gagal berarti lamarannya benar-benar
    // tidak tersimpan di mana pun. Pelamar harus diminta mengirim ulang, dan
    // catatan duplikatnya dilupakan supaya kiriman ulang itu tidak ditolak.
    kiriman.lupakan(kunci);
    alertOps(
      'lamaran-hilang:karir',
      'Lamaran kerja GAGAL tersimpan ke spreadsheet. Pelamar diminta mengirim ulang. ' +
        `Periksa KARIR_SHEET_WEBHOOK_URL. Penyebab: ${sheetError}`
    );
    return NextResponse.json(
      { error: 'Lamaran belum berhasil tersimpan. Silakan coba lagi beberapa saat lagi.' },
      { status: 502 }
    );
  }

  kabarLeadBaru('Pelamar karir');
  return NextResponse.json({ ok: true });
}
