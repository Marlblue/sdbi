import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '../../../lib/supabase';
import { isAuthorizedCronRequest } from '../../../lib/cronAuth';
import { folderDriveKelas } from '../../../lib/courseDrive';
import { keysCollide, MIN_CHECKIN_KEY_LENGTH, secretWeakness } from '../../../lib/adminKey';
import { getClientIp, isRateLimited } from '../../../lib/rateLimit';
import { bacaKunciServiceAccount, DRIVE_SCOPES } from '../../../lib/googleAuth';

/**
 * Batas laju, dihitung sebelum CRON_SECRET diperiksa.
 *
 * Endpoint ini satu-satunya yang tidak punya penjaga selain rahasia itu, dan
 * yang dibalasnya adalah peta infrastruktur. Ketat karena tidak ada pemakaian
 * sah yang butuh lebih: ini dipanggil manusia dari terminal saat ada yang
 * dicurigai, bukan oleh cron atau halaman mana pun.
 */
const RATE_LIMIT = 10;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

export const dynamic = 'force-dynamic';

// Preflight check for the server-only config. The deploy pipeline can verify
// NEXT_PUBLIC_* (those are frozen into the build), but everything below lives
// in the host's env panel and is invisible to CI, so a typo or a truncated
// paste only ever surfaced as a generic "Gagal menyimpan data order" at
// checkout, with no way to tell which variable was at fault.
//
// Reports the SHAPE of each value (present, length, format markers) and never
// the value itself, then actually exercises Supabase and Drive so a
// well-formed but wrong credential is caught too. Guarded by CRON_SECRET.
//
// Ikut melaporkan rantai proxy di depan app. Itu bukan env var, tapi masuk
// kelas masalah yang sama persis: cuma terlihat dari dalam server, dan
// salahnya tidak pernah berisik. Lihat proxy().

function shape(
  name: string,
  opts: { jwt?: boolean; prefix?: string; base64Json?: boolean; secret?: boolean | number } = {}
) {
  const raw = process.env[name];
  if (!raw) {
    return { set: false, problems: ['tidak di-set (atau nama variabelnya salah tulis)'] };
  }

  const out: Record<string, unknown> = { set: true, length: raw.length };

  // Dikumpulkan, bukan ditimpa. Versi sebelumnya menugaskan `out.problem` di
  // sembilan tempat berbeda, jadi variabel yang punya dua masalah hanya
  // melaporkan yang kebetulan diperiksa terakhir: nilai yang terpotong DAN
  // berspasi cuma mengaku berspasi, lalu orang membetulkan spasinya dan
  // bertanya-tanya kenapa masih gagal. Alat ini ada persis untuk menyebutkan
  // apa yang salah, jadi ia harus bisa menyebutkan semuanya sekaligus.
  const problems: string[] = [];

  // Rahasia yang bentuknya sempurna tapi isinya tebakan tetap lolos semua
  // pemeriksaan lain di berkas ini. Panjang dan ragam karakternya dilaporkan
  // tanpa pernah menyebut nilainya. Lihat adminKey.ts.
  if (opts.secret) {
    const lemah = secretWeakness(raw, typeof opts.secret === 'number' ? opts.secret : undefined);
    if (lemah) problems.push(`rahasianya lemah: ${lemah}`);
  }

  if (raw !== raw.trim()) problems.push('ada spasi/baris baru di awal atau akhir');

  if (opts.jwt) {
    const parts = raw.split('.').length;
    out.jwtParts = parts;
    if (parts !== 3) {
      problems.push(`JWT harus 3 bagian dipisah titik, ini ${parts}: nilainya terpotong`);
    }
  }
  if (opts.prefix) {
    out.prefix = raw.slice(0, opts.prefix.length);
    if (!raw.startsWith(opts.prefix)) problems.push(`harusnya diawali "${opts.prefix}"`);
  }
  if (opts.base64Json) {
    try {
      const parsed = JSON.parse(Buffer.from(raw, 'base64').toString('utf-8'));
      out.clientEmail = parsed.client_email ?? '(tidak ada field client_email)';
      out.hasPrivateKey = Boolean(parsed.private_key);
      if (!parsed.client_email) problems.push('JSON-nya tidak punya field client_email');
      if (!parsed.private_key) problems.push('JSON-nya tidak punya field private_key');
    } catch {
      problems.push('tidak bisa di-decode base64 menjadi JSON, kemungkinan terpotong');
    }
  }

  if (problems.length > 0) out.problems = problems;
  return out;
}

/**
 * Apps Script webhook: URL mana yang benar-benar dipakai server, dan apakah
 * deployment-nya masih hidup. doGet() di kedua script cuma membalas identitas
 * dirinya dan tidak menulis apa pun, jadi aman dipanggil dari sini.
 *
 * Ada karena kegagalan spreadsheet tidak kelihatan dari luar: pendaftaran
 * tetap sukses, notifikasi WhatsApp tetap terkirim, dan URL yang salah atau
 * deployment lama membalas dengan sopan seolah tidak ada masalah.
 */
const WEBHOOK_TIMEOUT_MS = 10 * 1000;

async function webhook(name: string) {
  const url = process.env[name];
  if (!url) return { set: false, problem: 'tidak di-set (atau nama variabelnya salah tulis)' };

  const out: Record<string, unknown> = { set: true };
  // Potongan id deployment: cukup untuk membandingkan "server pakai yang mana"
  // dengan URL di Apps Script tanpa menyalin URL panjangnya ke sini.
  const id = url.split('/s/')[1]?.split('/')[0];
  out.deployment = id ? `${id.slice(0, 12)}…${id.slice(-6)}` : '(bukan URL /exec Apps Script?)';

  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });
    const body = (await response.text()).slice(0, 300);
    out.status = response.status;
    try {
      out.service = JSON.parse(body);
    } catch {
      // Deployment yang dihapus/diganti akses membalas halaman HTML login.
      out.problem = 'balasannya bukan JSON: deployment dihapus atau aksesnya bukan "Anyone"';
      out.body = body.slice(0, 120);
    }
  } catch (err) {
    out.problem = `tidak bisa dihubungi dari server ini: ${
      (err instanceof Error ? err.message : String(err)).slice(0, 200)
    }`;
  }
  return out;
}

/**
 * Rantai `x-forwarded-for` apa adanya, dan ruas mana yang akhirnya dipakai
 * sebagai identitas pemanggil oleh seluruh rate limiter di app ini.
 *
 * getClientIp() mengambil ruas TERAKHIR, dan alasannya benar: ruas pertama
 * boleh ditulis pemanggil sendiri. Tapi pilihan itu hanya tepat selama yang
 * menambahkan ruas cuma satu hop. Kalau di depan Passenger ternyata ada dua
 * (cache LiteSpeed milik host, atau CDN di depannya lagi), ruas terakhir
 * adalah alamat internal yang SAMA untuk setiap permintaan: semua limiter
 * runtuh jadi satu ember bersama, dan satu pengirim spam cukup untuk membuat
 * 429 seluruh pengunjung. Kebalikannya juga tidak kentara: satu ruas berisi
 * alamat publik berarti pilihan ruas terakhir memang sudah benar.
 *
 * Keduanya mustahil dibedakan dari luar, karena yang membedakan cuma header
 * yang tidak pernah sampai ke browser. Yang dilaporkan di sini adalah header
 * milik permintaan ini sendiri, jadi alamat yang muncul adalah alamat orang
 * yang memanggil endpoint ini, bukan data pengunjung lain.
 */
function proxy(request: NextRequest) {
  const raw = request.headers.get('x-forwarded-for');
  const hops = (raw ?? '')
    .split(',')
    .map((hop) => hop.trim())
    .filter(Boolean);

  const out: Record<string, unknown> = {
    'x-forwarded-for': raw ?? '(tidak dikirim)',
    'x-real-ip': request.headers.get('x-real-ip') ?? '(tidak dikirim)',
    ruas: hops.length,
    dipakaiRateLimit: getClientIp(request),
  };

  if (hops.length === 0) {
    out.problem =
      'proxy tidak mengirim x-forwarded-for, jadi limiter jatuh ke x-real-ip atau ke "unknown" ' +
      'yang sama untuk semua orang';
  } else if (hops.length > 1) {
    out.problem =
      `ada ${hops.length} ruas, jadi yang dipakai limiter belum tentu pengunjung. Panggil ulang ` +
      'dari jaringan lain: kalau dipakaiRateLimit tidak ikut berubah, itu alamat proxy dan ' +
      'seluruh rate limit di app ini berbagi satu ember';
  }

  return out;
}

export async function GET(request: NextRequest) {
  if (isRateLimited(`diag-config:${getClientIp(request)}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json({ error: 'Terlalu banyak permintaan.' }, { status: 429 });
  }

  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAuthorizedCronRequest(request, cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const config = {
    SUPABASE_URL: shape('SUPABASE_URL', { prefix: 'https://' }),
    SUPABASE_SERVICE_ROLE_KEY: shape('SUPABASE_SERVICE_ROLE_KEY', { jwt: true }),
    MIDTRANS_SERVER_KEY: shape('MIDTRANS_SERVER_KEY', { prefix: 'Mid-server-' }),
    RESEND_API_KEY: shape('RESEND_API_KEY', { prefix: 're_' }),
    // Ketiganya adalah seluruh kendali akses yang dimiliki app ini.
    CRON_SECRET: shape('CRON_SECRET', { secret: true }),
    BOOTCAMP_ADMIN_KEY: shape('BOOTCAMP_ADMIN_KEY', { secret: true }),
    // Batasnya lebih rendah, dan itu memang disengaja: lihat MIN_CHECKIN_KEY_LENGTH.
    BOOTCAMP_CHECKIN_KEY: shape('BOOTCAMP_CHECKIN_KEY', { secret: MIN_CHECKIN_KEY_LENGTH }),
    GOOGLE_SERVICE_ACCOUNT_KEY: shape('GOOGLE_SERVICE_ACCOUNT_KEY', { base64Json: true }),
    ADMIN_NOTIFICATION_EMAIL: shape('ADMIN_NOTIFICATION_EMAIL'),
    // Enam di bawah ini sebelumnya tidak diperiksa sama sekali, dan justru
    // itulah yang menyatukan mereka: kegagalannya paling sunyi.
    //
    // BOOTCAMP_SHEET_ID kosong mematikan seluruh jalur bootcamp. FONNTE_TOKEN
    // kosong membuat blast tiket berhenti, dan FONNTE_TARGET kosong mengirim
    // nama serta nomor tiap calon pembeli ke nomor bawaan yang tertulis di
    // kode. RESEND_FROM_EMAIL kosong memakai pengirim onboarding@resend.dev,
    // yang sampai tapi rawan mendarat di spam, dan email itulah satu-satunya
    // cara pembeli menerima tautan aksesnya. SANITY_REVALIDATE_SECRET kosong
    // membuat artikel baru tidak pernah muncul sampai deploy berikutnya.
    BOOTCAMP_SHEET_ID: shape('BOOTCAMP_SHEET_ID'),
    FONNTE_TOKEN: shape('FONNTE_TOKEN'),
    FONNTE_TARGET: shape('FONNTE_TARGET'),
    RESEND_FROM_EMAIL: shape('RESEND_FROM_EMAIL'),
    SANITY_REVALIDATE_SECRET: shape('SANITY_REVALIDATE_SECRET', { secret: true }),
    // Kosong berarti grup tim tidak menerima kabar apa pun dari app, dan itu
    // tidak terlihat dari mana pun selain dari keheningan grupnya.
    OPS_ALERT_WEBHOOK_URL: shape('OPS_ALERT_WEBHOOK_URL', { prefix: 'https://' }),
    // Kata sandi bersama dengan Script Property SHARED_SECRET di keempat Apps
    // Script. Kosong atau beda berarti semua penulisan ke sheet ditolak
    // "unauthorized". Sisi Apps Script-nya terlihat di `sheets.*.service.secret`.
    FORMS_SHARED_SECRET: shape('FORMS_SHARED_SECRET', { secret: true }),
  };

  // Bersamaan, bukan berurutan: masing-masing sudah dibatasi WEBHOOK_TIMEOUT_MS,
  // jadi deployment yang macet tidak lagi menahan yang lain di belakangnya.
  const [chatLead, bootcamp, konsultasi, karir] = await Promise.all([
    webhook('GOOGLE_SHEET_WEBHOOK_URL'),
    webhook('BOOTCAMP_SHEET_WEBHOOK_URL'),
    webhook('KONSULTASI_SHEET_WEBHOOK_URL'),
    webhook('KARIR_SHEET_WEBHOOK_URL'),
  ]);
  const sheets = {
    GOOGLE_SHEET_WEBHOOK_URL: chatLead,
    BOOTCAMP_SHEET_WEBHOOK_URL: bootcamp,
    KONSULTASI_SHEET_WEBHOOK_URL: konsultasi,
    KARIR_SHEET_WEBHOOK_URL: karir,
  };

  // A value can be perfectly shaped and still be the wrong credential, so hit
  // both services for real. Error text from these SDKs describes the failure,
  // not the secret.
  let supabase: unknown;
  try {
    const { error } = await getSupabaseAdmin().from('orders').select('order_id').limit(1);
    supabase = error ? { ok: false, error: error.message } : { ok: true };
  } catch (err) {
    supabase = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  let drive: unknown;
  try {
    const { google } = await import('googleapis');
    const auth = new google.auth.GoogleAuth({
      credentials: bacaKunciServiceAccount(),
      scopes: DRIVE_SCOPES,
    });
    const { data } = await google.drive({ version: 'v3', auth }).files.get({
      fileId: folderDriveKelas('3-ebook-praktis-bisnis-yoso-lukito') ?? '',
      fields: 'name,mimeType,capabilities(canShare)',
      supportsAllDrives: true,
    });
    drive = { ok: true, folder: data.name, canShare: data.capabilities?.canShare };
  } catch (err) {
    drive = { ok: false, error: (err instanceof Error ? err.message : String(err)).slice(0, 300) };
  }

  // .env.example sudah meminta kedua kunci bootcamp dibedakan, dan sampai
  // sekarang permintaan itu tidak pernah diperiksa siapa pun. Kunci check-in
  // dipegang setiap panitia di ruangan; kunci admin membuka tombol blast.
  const kunciBentrok = keysCollide(
    process.env.BOOTCAMP_ADMIN_KEY,
    process.env.BOOTCAMP_CHECKIN_KEY
  );

  return NextResponse.json({
    config,
    ...(kunciBentrok
      ? {
          problem:
            'BOOTCAMP_ADMIN_KEY sama persis dengan BOOTCAMP_CHECKIN_KEY, jadi setiap panitia ' +
            'yang bisa memindai tiket juga bisa mem-blast WhatsApp ke seluruh peserta',
        }
      : {}),
    proxy: proxy(request),
    // Antrean check-in, penghitung tebakan klaim, snapshot sheet, dan seluruh
    // rate limit hidup di memori satu proses. Kalau pemanggilan berulang ke
    // endpoint ini menjawab pid yang berbeda-beda, Passenger menjalankan lebih
    // dari satu proses dan semua penjaga itu terbagi per proses. Lihat antrean.ts.
    proses: { pid: process.pid, uptimeDetik: Math.round(process.uptime()) },
    sheets,
    supabase,
    drive,
  });
}
