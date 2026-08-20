import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '../../../lib/supabase';
import { getCourseBySlug } from '../../../lib/courses';
import { isAuthorizedCronRequest } from '../../../lib/cronAuth';

export const dynamic = 'force-dynamic';

// Preflight check for the server-only config. The deploy pipeline can verify
// NEXT_PUBLIC_* (those are frozen into the build), but everything below lives
// in the host's env panel and is invisible to CI — so a typo or a truncated
// paste only ever surfaced as a generic "Gagal menyimpan data order" at
// checkout, with no way to tell which variable was at fault.
//
// Reports the SHAPE of each value (present, length, format markers) and never
// the value itself, then actually exercises Supabase and Drive so a
// well-formed but wrong credential is caught too. Guarded by CRON_SECRET.

function shape(name: string, opts: { jwt?: boolean; prefix?: string; base64Json?: boolean } = {}) {
  const raw = process.env[name];
  if (!raw) return { set: false, problem: 'tidak di-set (atau nama variabelnya salah tulis)' };

  const out: Record<string, unknown> = { set: true, length: raw.length };

  if (raw !== raw.trim()) out.problem = 'ada spasi/baris baru di awal atau akhir';

  if (opts.jwt) {
    const parts = raw.split('.').length;
    out.jwtParts = parts;
    if (parts !== 3) {
      out.problem = `JWT harus 3 bagian dipisah titik, ini ${parts} — nilainya terpotong`;
    }
  }
  if (opts.prefix) {
    out.prefix = raw.slice(0, opts.prefix.length);
    if (!raw.startsWith(opts.prefix)) out.problem = `harusnya diawali "${opts.prefix}"`;
  }
  if (opts.base64Json) {
    try {
      const parsed = JSON.parse(Buffer.from(raw, 'base64').toString('utf-8'));
      out.clientEmail = parsed.client_email ?? '(tidak ada field client_email)';
      out.hasPrivateKey = Boolean(parsed.private_key);
    } catch {
      out.problem = 'tidak bisa di-decode base64 menjadi JSON — kemungkinan terpotong';
    }
  }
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
async function webhook(name: string) {
  const url = process.env[name];
  if (!url) return { set: false, problem: 'tidak di-set (atau nama variabelnya salah tulis)' };

  const out: Record<string, unknown> = { set: true };
  // Potongan id deployment: cukup untuk membandingkan "server pakai yang mana"
  // dengan URL di Apps Script tanpa menyalin URL panjangnya ke sini.
  const id = url.split('/s/')[1]?.split('/')[0];
  out.deployment = id ? `${id.slice(0, 12)}…${id.slice(-6)}` : '(bukan URL /exec Apps Script?)';

  try {
    const response = await fetch(url, { redirect: 'follow' });
    const body = (await response.text()).slice(0, 300);
    out.status = response.status;
    try {
      out.service = JSON.parse(body);
    } catch {
      // Deployment yang dihapus/diganti akses membalas halaman HTML login.
      out.problem = 'balasannya bukan JSON — deployment dihapus atau aksesnya bukan "Anyone"';
      out.body = body.slice(0, 120);
    }
  } catch (err) {
    out.problem = `tidak bisa dihubungi dari server ini: ${
      (err instanceof Error ? err.message : String(err)).slice(0, 200)
    }`;
  }
  return out;
}

export async function GET(request: NextRequest) {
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
    GOOGLE_SERVICE_ACCOUNT_KEY: shape('GOOGLE_SERVICE_ACCOUNT_KEY', { base64Json: true }),
    ADMIN_NOTIFICATION_EMAIL: shape('ADMIN_NOTIFICATION_EMAIL'),
  };

  const sheets = {
    GOOGLE_SHEET_WEBHOOK_URL: await webhook('GOOGLE_SHEET_WEBHOOK_URL'),
    BOOTCAMP_SHEET_WEBHOOK_URL: await webhook('BOOTCAMP_SHEET_WEBHOOK_URL'),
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
  const course = getCourseBySlug('3-ebook-praktis-bisnis-yoso-lukito');
  try {
    const { google } = await import('googleapis');
    const creds = JSON.parse(
      Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY ?? '', 'base64').toString('utf-8')
    );
    const auth = new google.auth.GoogleAuth({
      credentials: { client_email: creds.client_email, private_key: creds.private_key },
      scopes: ['https://www.googleapis.com/auth/drive'],
    });
    const { data } = await google.drive({ version: 'v3', auth }).files.get({
      fileId: course?.driveFileId ?? '',
      fields: 'name,mimeType,capabilities(canShare)',
      supportsAllDrives: true,
    });
    drive = { ok: true, folder: data.name, canShare: data.capabilities?.canShare };
  } catch (err) {
    drive = { ok: false, error: (err instanceof Error ? err.message : String(err)).slice(0, 300) };
  }

  return NextResponse.json({ config, sheets, supabase, drive });
}
