import { NextRequest, NextResponse } from 'next/server';
import { sendFonnteMessage } from '../../lib/fonnte';
import { postToSheetWebhook, sheetWarning } from '../../lib/sheetWebhook';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import { BOOTCAMP_EVENT, BOOTCAMP_REGISTERED_COOKIE } from '../../lib/bootcampEvent';

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

/**
 * Pendaftaran identik (nama + nomor WA sama) dalam jendela ini dianggap kiriman
 * ulang, bukan pendaftar baru: klik dobel, refresh, atau balik ke form karena
 * halaman konfirmasi terasa lambat. Sebelumnya tiap kiriman ulang jadi satu
 * baris sheet dan satu notifikasi Fonnte lagi.
 *
 * Pendaftar tetap dibalas sukses supaya alurnya tidak putus — yang dilewati
 * hanya penulisan sheet dan notifikasinya. Sama seperti rate limit, catatannya
 * per-instance; cukup untuk satu proses Node di cPanel.
 */
const DUPLICATE_WINDOW_MS = 15 * 60 * 1000;
const recentSubmissions = new Map<string, number>();

function isDuplicateSubmission(key: string): boolean {
  const now = Date.now();
  for (const [k, at] of recentSubmissions) {
    if (now - at > DUPLICATE_WINDOW_MS) recentSubmissions.delete(k);
  }

  const last = recentSubmissions.get(key);
  recentSubmissions.set(key, now);
  return last !== undefined && now - last <= DUPLICATE_WINDOW_MS;
}

/** Cookie di sini yang membuka akses ke /bootcamp/konfirmasi. */
function registeredResponse(): NextResponse {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(BOOTCAMP_REGISTERED_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/bootcamp/konfirmasi',
    maxAge: 60 * 30, // 30 menit — cukup untuk baca halaman & cetak invoice, tapi link tidak berlaku selamanya kalau dibagikan.
  });
  return response;
}

interface RegistrationPayload {
  nama: string;
  whatsapp: string;
  jenisKelamin: string;
  namaUsaha: string;
  domisili: string;
  jenisUsaha: string;
  /** Isian bebas, hanya terisi kalau jenisUsaha = "lainnya". */
  jenisUsahaLainnya: string;
  jumlahKaryawan: string;
  lamaUsaha: string;
  omzet: string;
}

function buildRegistrationMessage(data: RegistrationPayload, sheetError: string | null): string {
  return (
    `*Pendaftar Baru — ${BOOTCAMP_EVENT.title}*\n\n` +
    `Nama: ${data.nama}\n` +
    `WhatsApp: ${data.whatsapp}\n` +
    `Jenis Kelamin: ${data.jenisKelamin || '-'}\n` +
    `Nama Usaha: ${data.namaUsaha || '-'}\n` +
    `Domisili: ${data.domisili || '-'}\n` +
    `Jenis Usaha: ${data.jenisUsahaLainnya || data.jenisUsaha || '-'}\n` +
    `Jumlah Karyawan: ${data.jumlahKaryawan || '-'}\n` +
    `Lama Usaha: ${data.lamaUsaha || '-'}\n` +
    `Omzet per Bulan: ${data.omzet || '-'}` +
    sheetWarning(sheetError)
  );
}

export async function POST(request: NextRequest) {
  // Menyembunyikan formulir tidak menutup pendaftaran: halaman yang sudah
  // terbuka di tab seseorang, tersimpan di cache browser, atau di-scrape dari
  // HTML lama tetap bisa mengirim ke sini. Baris yang mendarat setelah tim
  // berhenti memantau sheet adalah orang yang mengira dirinya terdaftar,
  // padahal namanya tidak pernah dilihat siapa pun.
  if (BOOTCAMP_EVENT.registrationClosed) {
    return NextResponse.json(
      { error: 'Pendaftaran bootcamp sudah ditutup karena kuota telah terpenuhi.' },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  if (isRateLimited(`bootcamp-registration:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.' },
      { status: 429 }
    );
  }

  const webhookUrl = process.env.BOOTCAMP_SHEET_WEBHOOK_URL;
  if (!webhookUrl) {
    return NextResponse.json(
      { error: 'Integrasi spreadsheet bootcamp belum dikonfigurasi.' },
      { status: 500 }
    );
  }

  let body: Partial<Record<keyof RegistrationPayload, unknown>>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
  }

  const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
  const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : '';
  if (!nama || !whatsapp) {
    return NextResponse.json({ error: 'Nama dan nomor WhatsApp wajib diisi.' }, { status: 400 });
  }

  const data: RegistrationPayload = {
    nama,
    whatsapp,
    jenisKelamin: typeof body.jenisKelamin === 'string' ? body.jenisKelamin : '',
    namaUsaha: typeof body.namaUsaha === 'string' ? body.namaUsaha.trim() : '',
    domisili: typeof body.domisili === 'string' ? body.domisili.trim() : '',
    jenisUsaha: typeof body.jenisUsaha === 'string' ? body.jenisUsaha : '',
    jenisUsahaLainnya:
      typeof body.jenisUsahaLainnya === 'string' ? body.jenisUsahaLainnya.trim().slice(0, 100) : '',
    jumlahKaryawan: typeof body.jumlahKaryawan === 'string' ? body.jumlahKaryawan : '',
    lamaUsaha: typeof body.lamaUsaha === 'string' ? body.lamaUsaha : '',
    omzet: typeof body.omzet === 'string' ? body.omzet : '',
  };

  const duplicateKey = `${whatsapp.replace(/\D/g, '')}|${nama.toLowerCase()}`;
  if (isDuplicateSubmission(duplicateKey)) {
    console.warn('Bootcamp registration duplikat — tidak ditulis ulang:', duplicateKey);
    return registeredResponse();
  }

  // Sheet dulu, notifikasi belakangan: hasil penulisan sheet ikut dibawa ke
  // pesan WhatsApp-nya. Sebelumnya notifikasi dikirim lebih dulu, jadi kalau
  // penulisan sheet gagal admin tetap menerima pesan yang terlihat normal —
  // persis kejadian "notif WA masuk tapi spreadsheet kosong".
  const sheetError = await postToSheetWebhook(webhookUrl, { ...data });
  if (sheetError) {
    console.error('Bootcamp Sheet Error:', sheetError);
  }

  sendFonnteMessage(buildRegistrationMessage(data, sheetError)).catch((err) =>
    console.error('Fonnte Fetch Error (bootcamp-registration):', err)
  );

  // Pendaftar tetap dibalas sukses walau sheet-nya gagal. Datanya sudah aman di
  // notifikasi WhatsApp, dan menampilkan error di sini cuma memancing dia
  // mengirim ulang formulir yang sama.
  return registeredResponse();
}
