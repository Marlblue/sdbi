import { Resend } from 'resend';
// Ekstensi .ts, alasan yang sama seperti di fonnte.ts: berkas ini bisa ikut
// tertarik ke dalam `pnpm test` lewat modul yang mengimpornya.
import { escapeHtml, SUPPORT_WHATSAPP_URL } from './support.ts';
import { siteBaseAtauBawaan } from './siteUrl.ts';

const SITE_URL = siteBaseAtauBawaan();
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'SDBI E-Course <onboarding@resend.dev>';

export async function sendCourseAccessEmail({
  to,
  courseTitle,
  accessToken,
  isEbook,
}: {
  to: string;
  courseTitle: string;
  accessToken: string;
  isEbook?: boolean;
}): Promise<void> {
  // Dilempar, bukan cuma dicatat ke log. Email ini satu-satunya salinan tautan
  // akses yang dipegang pembeli, dan pemanggilnya (lengkapiPengiriman) hanya
  // bisa mencatatnya ke failed_grants dan mengulangnya lewat cron kalau
  // kegagalannya sampai ke sana.
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY belum diset: email akses tidak terkirim.');
  }

  const accessUrl = `${SITE_URL}/akses/${accessToken}`;
  const resend = new Resend(apiKey);
  const noun = isEbook ? 'ebook' : 'kelas';
  // Judul kelas datang dari katalog di kode, bukan dari pembeli, jadi ini bukan
  // menambal lubang yang sedang menganga. Yang dijaga aturannya: kalau setiap
  // nilai yang disisipkan ke HTML email dibungkus tanpa kecuali, tidak ada yang
  // perlu menelusuri asal-usul tiap variabel untuk memastikan berkas ini aman.
  // Judul yang memuat "&" juga jadi tetap terbaca utuh di inbox.
  const judul = escapeHtml(courseTitle);

  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Akses ${isEbook ? 'Ebook' : 'Kelas'} Anda: ${courseTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1f2937;">
        <h2 style="color:#0A1E3F;">Pembayaran Dikonfirmasi</h2>
        <p>Terima kasih telah membeli ${noun} <strong>${judul}</strong> di Sekolah Digital Bisnis Indonesia (SDBI).</p>
        <p>Klik tombol di bawah untuk mengakses materi ${noun} Anda:</p>
        <p style="text-align:center; margin: 32px 0;">
          <a href="${accessUrl}" style="background:#F5821F; color:#fff; text-decoration:none; padding:14px 28px; border-radius:8px; font-weight:bold; display:inline-block;">
            Akses ${isEbook ? 'Ebook' : 'Kelas'} Sekarang
          </a>
        </p>
        <p style="font-size:12px; color:#6B7280;">Jika tombol tidak berfungsi, salin tautan berikut ke browser Anda:<br />${accessUrl}</p>
        <hr style="border:none; border-top:1px solid #eee; margin:24px 0;" />
        <p style="font-size:13px; color:#6B7280;">Ada kendala mengakses ${noun}? Hubungi kami via WhatsApp: <a href="${SUPPORT_WHATSAPP_URL}">${SUPPORT_WHATSAPP_URL}</a></p>
      </div>
    `,
  });

  // SDK Resend mengembalikan galat alih-alih melemparnya, termasuk saat
  // jaringan putus, jadi pemeriksaan ini satu-satunya tempat kegagalannya
  // bisa ketahuan.
  if (error) {
    throw new Error(`Resend menolak email akses: ${error.message}`);
  }
}

const LABEL_AKSI = {
  grant: { kecil: 'memberi akses Drive', judul: 'Memberi Akses Google Drive' },
  revoke: { kecil: 'mencabut akses Drive', judul: 'Mencabut Akses Google Drive' },
  email: { kecil: 'mengirim email akses', judul: 'Mengirim Email Akses' },
} as const;

/**
 * Best-effort admin alert when a Drive grant/revoke call fails. The
 * authoritative record is always the `failed_grants` table (see
 * app/lib/orders.ts): this email is just a faster heads-up and is silently
 * skipped if ADMIN_NOTIFICATION_EMAIL isn't configured.
 */
export async function sendDriveGrantFailureAlert({
  orderId,
  customerEmail,
  courseTitle,
  action,
  errorMessage,
}: {
  orderId: string;
  customerEmail: string;
  courseTitle: string;
  action: 'grant' | 'revoke' | 'email';
  errorMessage: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!apiKey || !adminEmail) return;

  const label = LABEL_AKSI[action];
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: adminEmail,
    subject: `[Aksi Manual Diperlukan] Gagal ${label.kecil}: ${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1f2937;">
        <h2 style="color:#0A1E3F;">Gagal ${label.judul}</h2>
        <!-- customerEmail comes from the checkout form and errorMessage from a
             third-party SDK, so neither is ours to trust. EMAIL_PATTERN permits
             "<" (it only rules out spaces and "@"), which is enough to inject
             markup into this admin inbox. -->
        <p>Order: <strong>${escapeHtml(orderId)}</strong></p>
        <p>Kelas: <strong>${escapeHtml(courseTitle)}</strong></p>
        <p>Email pembeli: <strong>${escapeHtml(customerEmail)}</strong></p>
        <p>Error: <code>${escapeHtml(errorMessage)}</code></p>
        <p style="font-size:13px; color:#6B7280;">Detail tercatat di tabel <code>failed_grants</code> pada Supabase untuk diproses manual.</p>
      </div>
    `,
  });

  if (error) {
    console.error('Gagal mengirim email alert admin via Resend:', error);
  }
}

/**
 * Salinan cadangan lead yang gagal masuk sheet dan gagal dikabarkan lewat
 * WhatsApp. Lihat kabarLead.ts.
 *
 * Dilempar, bukan dilewati diam-diam seperti alert Drive di atas: pemanggilnya
 * perlu tahu email ini tidak terkirim supaya isi lead-nya masih bisa ditulis ke
 * log sebagai upaya terakhir.
 */
export async function sendLeadFallbackEmail(pesan: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!apiKey || !adminEmail) {
    throw new Error('RESEND_API_KEY atau ADMIN_NOTIFICATION_EMAIL belum diset: email cadangan lead tidak terkirim.');
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: adminEmail,
    subject: '[Aksi Manual Diperlukan] Lead belum masuk spreadsheet',
    // Isinya dari formulir publik, jadi di-escape. <pre> mempertahankan susunan
    // baris pesan WhatsApp aslinya, termasuk penyebab kegagalan sheet di bawahnya.
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1f2937;">
        <h2 style="color:#0A1E3F;">Lead belum masuk spreadsheet</h2>
        <p>Penulisan ke spreadsheet dan notifikasi WhatsApp sama-sama gagal. Email ini satu-satunya salinan. Salin datanya ke sheet secara manual.</p>
        <pre style="white-space:pre-wrap; background:#f3f4f6; padding:12px; border-radius:8px;">${escapeHtml(pesan)}</pre>
      </div>
    `,
  });
  if (error) throw new Error(`Resend menolak email cadangan lead: ${error.message}`);
}

/**
 * Sent once, when Midtrans confirms the buyer picked a channel but hasn't paid
 * yet. This is the durable copy of the resume link: the Snap popup is gone the
 * moment it's closed, and a buyer who checks out from the WhatsApp browser then
 * switches to Chrome has no local state left: the inbox is the only thing that
 * survives that. Skipped silently if Resend isn't configured.
 */
export async function sendPendingPaymentEmail({
  to,
  courseTitle,
  orderId,
  amount,
  expiresAt,
}: {
  to: string;
  courseTitle: string;
  orderId: string;
  amount: number;
  expiresAt: string | null;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('RESEND_API_KEY belum diset: email pembayaran tertunda tidak terkirim.');
    return;
  }

  const orderUrl = `${SITE_URL}/pesanan/${orderId}`;
  const deadline = expiresAt
    ? new Date(expiresAt).toLocaleString('id-ID', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: 'Asia/Jakarta',
      })
    : null;

  // Alasan pembungkusan sama seperti di sendCourseAccessEmail: seragam, supaya
  // tidak ada nilai di berkas ini yang perlu dipercaya diam-diam.
  const judul = escapeHtml(courseTitle);
  const nomorPesanan = escapeHtml(orderId);

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Selesaikan Pembayaran Anda: ${courseTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1f2937;">
        <h2 style="color:#0A1E3F;">Pembayaran Belum Selesai</h2>
        <p>Pesanan Anda untuk <strong>${judul}</strong> sudah kami terima, tetapi pembayarannya belum masuk.</p>
        <p style="margin:24px 0; padding:16px; background:#f9fafb; border-radius:8px; font-size:14px;">
          Nomor Pesanan: <strong>${nomorPesanan}</strong><br />
          Total: <strong>Rp ${amount.toLocaleString('id-ID')}</strong>
          ${deadline ? `<br />Batas waktu: <strong>${deadline} WIB</strong>` : ''}
        </p>
        <p>Klik tombol di bawah untuk melihat instruksi pembayaran, atau memilih metode pembayaran lain:</p>
        <p style="text-align:center; margin: 32px 0;">
          <a href="${orderUrl}" style="background:#F5821F; color:#fff; text-decoration:none; padding:14px 28px; border-radius:8px; font-weight:bold; display:inline-block;">
            Lanjutkan Pembayaran
          </a>
        </p>
        <p style="font-size:12px; color:#6B7280;">Jika tombol tidak berfungsi, salin tautan berikut ke browser Anda:<br />${orderUrl}</p>
        <p style="font-size:12px; color:#6B7280;">Sudah membayar? Abaikan email ini, karena akses materi akan dikirim otomatis setelah pembayaran terkonfirmasi.</p>
        <hr style="border:none; border-top:1px solid #eee; margin:24px 0;" />
        <p style="font-size:13px; color:#6B7280;">Butuh bantuan? Hubungi kami via WhatsApp: <a href="${SUPPORT_WHATSAPP_URL}">${SUPPORT_WHATSAPP_URL}</a></p>
      </div>
    `,
  });

  if (error) {
    console.error('Gagal mengirim email pembayaran tertunda via Resend:', error);
  }
}
