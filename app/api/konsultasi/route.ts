import { NextRequest, NextResponse } from 'next/server';
import { kabariAdminLead, sendFonnteMessage } from '../../lib/fonnte';
import { sendLeadFallbackEmail } from '../../lib/email';
import { kabariLead, type DepsKabarLead } from '../../lib/kabarLead';
import { alertOps, kabarLeadBaru } from '../../lib/opsAlert';
import { postToSheetWebhook, sheetWarning } from '../../lib/sheetWebhook';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import { buatPencatatKiriman } from '../../lib/kirimanUlang';
import { kenaJebakan } from '../../lib/formInput';
import {
  KONSULTASI_COOKIE,
  KONSULTASI_COOKIE_MAX_AGE,
  buildPesanKonsultasi,
  kunciDuplikat,
  periksaKonsultasi,
} from '../../lib/konsultasi';

/** Efek samping sungguhan untuk kabariLead(). Urutannya dijaga test di kabarLead.test.ts. */
const depsKabarLead: DepsKabarLead = {
  kirimWaTerbatas: kabariAdminLead,
  kirimWa: sendFonnteMessage,
  kirimEmail: sendLeadFallbackEmail,
  log: (pesan, err) => console.error(pesan, err ?? ''),
};

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

/** Pencatat sendiri, bukan berbagi dengan formulir lain. Alasannya di kirimanUlang.ts. */
const kiriman = buatPencatatKiriman({ windowMs: 15 * 60 * 1000 });

/**
 * Cookie di sini yang membuka /konsultasi/terima-kasih.
 *
 * Isinya cuma penanda, bukan nama pengirim seperti di jalur bootcamp: halaman
 * terima kasihnya tidak menyapa siapa pun dan tidak mencetak apa pun, jadi
 * tidak ada alasan menitipkan data pribadi ke browser.
 */
function terkirimResponse(): NextResponse {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(KONSULTASI_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/konsultasi/terima-kasih',
    maxAge: KONSULTASI_COOKIE_MAX_AGE,
  });
  return response;
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`konsultasi:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.' },
      { status: 429 }
    );
  }

  const webhookUrl = process.env.KONSULTASI_SHEET_WEBHOOK_URL;
  if (!webhookUrl) {
    return NextResponse.json(
      { error: 'Integrasi spreadsheet konsultasi belum dikonfigurasi.' },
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
    console.warn('Konsultasi: isian jebakan terisi, kiriman diabaikan.');
    return NextResponse.json({ ok: true });
  }

  const hasil = periksaKonsultasi(body);
  if (!hasil.ok) {
    return NextResponse.json({ error: hasil.error }, { status: 400 });
  }
  const data = hasil.data;

  const kunci = kunciDuplikat(data);
  if (kiriman.duplikat(kunci)) {
    console.warn('Konsultasi duplikat, tidak ditulis ulang:', kunci);
    return terkirimResponse();
  }

  // Sheet dulu, notifikasi belakangan, supaya pesan WhatsApp-nya bisa membawa
  // kabar kalau baris sheet-nya gagal ditulis. Kalau tidak, lead yang hilang
  // dari spreadsheet tidak meninggalkan jejak apa pun.
  const sheetError = await postToSheetWebhook(webhookUrl, {
    jenis: data.jenis,
    nama: data.nama,
    whatsapp: data.whatsapp,
    email: data.email,
    organisasi: data.organisasi,
    jabatan: data.jabatan,
    topik: data.topik,
    tantangan: data.tantangan,
    mulai: data.mulai,
  });
  if (sheetError) {
    console.error('Konsultasi Sheet Error:', sheetError);
  }

  const kabar = await kabariLead(
    buildPesanKonsultasi(data, sheetWarning(sheetError)),
    sheetError,
    depsKabarLead
  );

  if (kabar === 'hilang') {
    // Dilupakan dari catatan kiriman ulang: tanpa ini, kiriman ulang yang
    // justru kita minta dianggap duplikat dan dibalas sukses tanpa ditulis.
    kiriman.lupakan(kunci);
    // Sheet, WhatsApp, dan email ketiganya gagal, jadi grup tim satu-satunya
    // jalur yang mungkin masih hidup. Isi lead-nya tidak ikut (lihat opsAlert.ts);
    // yang dikabarkan adalah bahwa ketiga jalur itu sedang mati.
    alertOps(
      'lead-hilang:konsultasi',
      'Permintaan konsultasi GAGAL tersimpan: sheet, WhatsApp Fonnte, dan email cadangan semuanya gagal. ' +
        'Pengisi diminta mengirim ulang. Periksa KONSULTASI_SHEET_WEBHOOK_URL, saldo Fonnte, dan Resend.'
    );
    return NextResponse.json(
      { error: 'Data belum berhasil tersimpan. Silakan coba lagi beberapa saat lagi.' },
      { status: 502 }
    );
  }

  // Selama ada satu salinan yang sampai ke manusia (sheet, WhatsApp, atau
  // email), pengirim dibalas sukses: error di sini cuma memancing dia mengirim
  // ulang data yang sudah aman.
  kabarLeadBaru('Konsultasi', sheetError);
  return terkirimResponse();
}
