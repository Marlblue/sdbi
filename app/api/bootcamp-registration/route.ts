import { NextRequest, NextResponse } from 'next/server';
import { kabariAdminLead, sendFonnteMessage } from '../../lib/fonnte';
import { sendLeadFallbackEmail } from '../../lib/email';
import { kabariLead, type DepsKabarLead } from '../../lib/kabarLead';
import { alertOps } from '../../lib/opsAlert';
import { postToSheetWebhook, sheetWarning } from '../../lib/sheetWebhook';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import { BOOTCAMP_EVENT, BOOTCAMP_REGISTERED_COOKIE } from '../../lib/bootcampEvent';
import { kenaJebakan, oneLine, readField } from '../../lib/formInput';

/** Efek samping sungguhan untuk kabariLead(). Urutannya dijaga test di kabarLead.test.ts. */
const depsKabarLead: DepsKabarLead = {
  kirimWaTerbatas: kabariAdminLead,
  kirimWa: sendFonnteMessage,
  kirimEmail: sendLeadFallbackEmail,
  log: (pesan, err) => console.error(pesan, err ?? ''),
};

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

/**
 * Pendaftaran identik (nama + nomor WA sama) dalam jendela ini dianggap kiriman
 * ulang, bukan pendaftar baru: klik dobel, refresh, atau balik ke form karena
 * halaman konfirmasi terasa lambat. Sebelumnya tiap kiriman ulang jadi satu
 * baris sheet dan satu notifikasi Fonnte lagi.
 *
 * Pendaftar tetap dibalas sukses supaya alurnya tidak putus. Yang dilewati
 * hanya penulisan sheet dan notifikasinya. Sama seperti rate limit, catatannya
 * per-instance; cukup untuk satu proses Node di cPanel.
 */
const DUPLICATE_WINDOW_MS = 15 * 60 * 1000;
const recentSubmissions = new Map<string, number>();

/**
 * Batas isi peta. Kunci datang dari kiriman publik, dan batas laju per IP
 * habis dilewati dengan berganti alamat: tanpa batas ini, kiriman beragam yang
 * datang terus-menerus menumbuhkan peta tanpa ujung sepanjang jendela.
 */
const MAX_TRACKED_SUBMISSIONS = 2000;

function isDuplicateSubmission(key: string): boolean {
  const now = Date.now();

  // Peta diurutkan menurut waktu kiriman terakhir (setiap kunci dihapus lalu
  // disisipkan ulang di bawah), jadi yang kedaluwarsa selalu berkumpul di depan.
  // Sapuan berhenti di entri pertama yang masih berlaku, bukan membaca seluruh
  // isi peta di setiap permintaan seperti versi sebelumnya.
  for (const [k, at] of recentSubmissions) {
    if (now - at <= DUPLICATE_WINDOW_MS && recentSubmissions.size < MAX_TRACKED_SUBMISSIONS) break;
    recentSubmissions.delete(k);
  }

  const last = recentSubmissions.get(key);
  recentSubmissions.delete(key);
  recentSubmissions.set(key, now);
  return last !== undefined && now - last <= DUPLICATE_WINDOW_MS;
}

/**
 * Cookie di sini yang membuka akses ke /bootcamp/konfirmasi, sekaligus membawa
 * nama yang disapa dan dicetak di invoice halaman itu.
 *
 * Nama dulu dibawa lewat `?nama=` di URL. Halaman konfirmasi memuat GTM (ia
 * titik konversi pendaftaran), dan GA4 serta Meta Pixel mengirim alamat halaman
 * lengkap, jadi nama lengkap setiap pendaftar ikut tersimpan di laporan iklan.
 * Di cookie ber-path sempit, nama itu hanya bolak-balik antara browser
 * pemiliknya dan server ini.
 */
function registeredResponse(nama: string): NextResponse {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(BOOTCAMP_REGISTERED_COOKIE, nama, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/bootcamp/konfirmasi',
    maxAge: 60 * 30, // 30 menit: cukup untuk baca halaman & cetak invoice, tapi link tidak berlaku selamanya kalau dibagikan.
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
  // Setiap isian diruntuhkan jadi satu baris dulu. Pesan ini berbentuk blok
  // berbaris tetap yang dibaca panitia sebagai kabar resmi, jadi satu enter di
  // dalam kolom nama sudah cukup untuk memalsukan blok pendaftar kedua.
  const f = (nilai: string, kosong = '-') => oneLine(nilai) || kosong;
  return (
    `*Pendaftar Baru: ${BOOTCAMP_EVENT.title}*\n\n` +
    `Nama: ${f(data.nama, '')}\n` +
    `WhatsApp: ${f(data.whatsapp, '')}\n` +
    `Jenis Kelamin: ${f(data.jenisKelamin)}\n` +
    `Nama Usaha: ${f(data.namaUsaha)}\n` +
    `Domisili: ${f(data.domisili)}\n` +
    `Jenis Usaha: ${oneLine(data.jenisUsahaLainnya) || oneLine(data.jenisUsaha) || '-'}\n` +
    `Jumlah Karyawan: ${f(data.jumlahKaryawan)}\n` +
    `Lama Usaha: ${f(data.lamaUsaha)}\n` +
    `Omzet per Bulan: ${f(data.omzet)}` +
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

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
  }

  // Bot yang mengisi isian tersembunyi dibalas sukses tanpa menulis apa pun.
  if (kenaJebakan(body)) {
    console.warn('Bootcamp registration: isian jebakan terisi, kiriman diabaikan.');
    return NextResponse.json({ ok: true });
  }

  const nama = readField(body.nama);
  const whatsapp = readField(body.whatsapp, 25);
  if (!nama || !whatsapp) {
    return NextResponse.json({ error: 'Nama dan nomor WhatsApp wajib diisi.' }, { status: 400 });
  }

  const data: RegistrationPayload = {
    nama,
    whatsapp,
    jenisKelamin: readField(body.jenisKelamin, 30),
    namaUsaha: readField(body.namaUsaha),
    domisili: readField(body.domisili),
    jenisUsaha: readField(body.jenisUsaha, 60),
    jenisUsahaLainnya: readField(body.jenisUsahaLainnya, 100),
    jumlahKaryawan: readField(body.jumlahKaryawan, 30),
    lamaUsaha: readField(body.lamaUsaha, 30),
    omzet: readField(body.omzet, 30),
  };

  const duplicateKey = `${whatsapp.replace(/\D/g, '')}|${nama.toLowerCase()}`;
  if (isDuplicateSubmission(duplicateKey)) {
    console.warn('Bootcamp registration duplikat, tidak ditulis ulang:', duplicateKey);
    return registeredResponse(nama);
  }

  // Sheet dulu, notifikasi belakangan: hasil penulisan sheet ikut dibawa ke
  // pesan WhatsApp-nya. Sebelumnya notifikasi dikirim lebih dulu, jadi kalau
  // penulisan sheet gagal admin tetap menerima pesan yang terlihat normal:
  // persis kejadian "notif WA masuk tapi spreadsheet kosong".
  const sheetError = await postToSheetWebhook(webhookUrl, { ...data });
  if (sheetError) {
    console.error('Bootcamp Sheet Error:', sheetError);
  }

  // Lewat kabariLead, sama seperti chat lead. Sebelumnya WhatsApp dikirim tanpa
  // ditunggu di semua keadaan, lalu pendaftar dibalas sukses dengan anggapan
  // datanya "aman di WhatsApp". Kalau sheet gagal dan Fonnte juga gagal (saldo
  // habis, tertahan batas global), pendaftar itu mengira dirinya terdaftar
  // padahal namanya tidak pernah sampai ke siapa pun.
  const kabar = await kabariLead(buildRegistrationMessage(data, sheetError), sheetError, depsKabarLead);

  if (kabar === 'hilang') {
    // Dilupakan dari catatan kiriman ulang: tanpa ini, kiriman ulang yang
    // justru kita minta dianggap duplikat dan dibalas sukses tanpa ditulis.
    recentSubmissions.delete(duplicateKey);
    alertOps(
      'lead-hilang:bootcamp',
      'Pendaftaran bootcamp GAGAL tersimpan: sheet, WhatsApp Fonnte, dan email cadangan semuanya gagal. ' +
        'Pendaftar diminta mengirim ulang. Periksa BOOTCAMP_SHEET_WEBHOOK_URL, saldo Fonnte, dan Resend.'
    );
    return NextResponse.json(
      { error: 'Pendaftaran belum berhasil tersimpan. Silakan coba lagi beberapa saat lagi.' },
      { status: 502 }
    );
  }

  // Selama ada satu salinan yang sampai ke manusia, pendaftar dibalas sukses:
  // error di sini cuma memancing dia mengirim ulang data yang sudah aman.
  return registeredResponse(nama);
}
