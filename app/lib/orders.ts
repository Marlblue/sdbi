import { getSupabaseAdmin } from './supabase';
import { filterPendingKedaluwarsa } from './orderExpiry';
import type { AksiKegagalan } from './pengirimanPesanan';

export { SLUG_TIDAK_DIKENAL } from './pengirimanPesanan';

export type OrderStatus = 'pending' | 'paid' | 'failed';

export interface Order {
  orderId: string;
  slug: string;
  courseTitle: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: OrderStatus;
  accessToken: string | null;
  accessExpiresAt: string | null;
  driveAccessRevoked: boolean;
  createdAt: string;
  paidAt: string | null;
  snapRedirectUrl: string | null;
  paymentExpiresAt: string | null;
  pendingNotifiedAt: string | null;
  accessEmailSentAt: string | null;
  driveGrantedAt: string | null;
  drivePermissionId: string | null;
  refundedAt: string | null;
}

interface OrderRow {
  order_id: string;
  slug: string;
  course_title: string;
  amount: number;
  customer_name: string | null;
  customer_email: string;
  customer_phone: string | null;
  status: OrderStatus;
  access_token: string | null;
  access_expires_at: string | null;
  drive_access_revoked: boolean;
  created_at: string;
  paid_at: string | null;
  snap_redirect_url: string | null;
  payment_expires_at: string | null;
  pending_notified_at: string | null;
  access_email_sent_at: string | null;
  drive_granted_at: string | null;
  drive_permission_id: string | null;
  refunded_at: string | null;
}

function fromRow(row: OrderRow): Order {
  return {
    orderId: row.order_id,
    slug: row.slug,
    courseTitle: row.course_title,
    amount: row.amount,
    customerName: row.customer_name ?? '',
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone ?? '',
    status: row.status,
    accessToken: row.access_token,
    accessExpiresAt: row.access_expires_at,
    driveAccessRevoked: row.drive_access_revoked,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    snapRedirectUrl: row.snap_redirect_url ?? null,
    paymentExpiresAt: row.payment_expires_at ?? null,
    pendingNotifiedAt: row.pending_notified_at ?? null,
    accessEmailSentAt: row.access_email_sent_at ?? null,
    driveGrantedAt: row.drive_granted_at ?? null,
    drivePermissionId: row.drive_permission_id ?? null,
    refundedAt: row.refunded_at ?? null,
  };
}

export async function createOrder(input: {
  orderId: string;
  slug: string;
  courseTitle: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('orders').insert({
    order_id: input.orderId,
    slug: input.slug,
    course_title: input.courseTitle,
    amount: input.amount,
    customer_name: input.customerName,
    customer_email: input.customerEmail,
    customer_phone: input.customerPhone,
    status: 'pending',
  });
  if (error) throw new Error(`Gagal menyimpan order: ${error.message}`);
}

/**
 * Mengubah status order, tapi tidak pernah meninggalkan 'paid'.
 *
 * `.neq` menahan balapan yang tidak tertangkap pemeriksaan di webhook: notifikasi
 * `settlement` dan `expire` diproses bersamaan, dan `expire` membaca baris sebelum
 * `settlement` menulisnya. Tanpa ini, pembeli yang sudah menerima email akses bisa
 * berubah jadi 'failed' dan melihat "Pembayaran Dibatalkan".
 */
export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('orders')
    .update({ status })
    .eq('order_id', orderId)
    .neq('status', 'paid');
  if (error) throw new Error(`Gagal update status order: ${error.message}`);
}

/**
 * Menandai order lunas, hanya kalau belum. `.neq('status', 'paid')` membuatnya atomik di
 * level baris, jadi dua ulangan Midtrans yang hampir bersamaan tidak sama-sama mengirim
 * email/WhatsApp. true hanya untuk pemanggil yang benar-benar mengubahnya.
 */
export async function markOrderPaid(orderId: string, accessToken: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const paidAt = new Date();
  const accessExpiresAt = new Date(paidAt);
  accessExpiresAt.setFullYear(accessExpiresAt.getFullYear() + 1);

  const { data, error } = await supabase
    .from('orders')
    .update({
      status: 'paid',
      paid_at: paidAt.toISOString(),
      access_token: accessToken,
      access_expires_at: accessExpiresAt.toISOString(),
      // Pemanggil yang memenangkan transisi ini langsung mengirim, jadi klaim
      // pengirimannya dipegang sejak di sini. Lihat klaimPengiriman().
      pengiriman_dikunci_sampai: new Date(paidAt.getTime() + KUNCI_PENGIRIMAN_MS).toISOString(),
    })
    .eq('order_id', orderId)
    .neq('status', 'paid')
    .select('order_id');
  if (error) throw new Error(`Gagal menandai order lunas: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

export async function getOrderById(orderId: string): Promise<Order | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from('orders').select('*').eq('order_id', orderId).maybeSingle();
  if (error) throw new Error(`Gagal mengambil order: ${error.message}`);
  return data ? fromRow(data as OrderRow) : null;
}

export async function getOrderByAccessToken(token: string): Promise<Order | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from('orders').select('*').eq('access_token', token).maybeSingle();
  if (error) throw new Error(`Gagal mengambil order: ${error.message}`);
  return data ? fromRow(data as OrderRow) : null;
}

export async function markDriveAccessRevoked(orderId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('orders')
    .update({ drive_access_revoked: true })
    .eq('order_id', orderId);
  if (error) throw new Error(`Gagal menandai akses Drive dicabut: ${error.message}`);
}

/**
 * Order lunas yang masa aksesnya sudah lewat tapi izin Drive-nya belum dicabut.
 *
 * Dibatasi per sapuan, sama seperti getExpiredPendingOrders: satu panggilan
 * Drive per order, dan tanpa batas, tumpukan yang terkumpul (cron yang mati
 * beberapa hari, atau gelombang order setahun lalu) membuat satu permintaan cron
 * melewati batas waktu HTTP-nya. Setiap order ditandai sendiri-sendiri, jadi
 * sisanya aman diambil sapuan besok.
 */
export async function getExpiredPaidOrdersPendingRevoke(limit = 100): Promise<Order[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('status', 'paid')
    .eq('drive_access_revoked', false)
    .not('access_expires_at', 'is', null)
    .lt('access_expires_at', new Date().toISOString())
    .order('access_expires_at', { ascending: true })
    .limit(limit);
  if (error) throw new Error(`Gagal mengambil order yang kedaluwarsa: ${error.message}`);
  return (data ?? []).map((row) => fromRow(row as OrderRow));
}

/**
 * Order pending yang batas waktu bayarnya sudah lewat, terbaru dulu.
 *
 * Ini baru KANDIDAT 'failed'. Sapuan expire-pending menanyakan tiap order ke Midtrans
 * dulu, karena order yang notifikasi settlement-nya tidak pernah sampai terlihat sama
 * persis dengan order yang ditinggal. Lihat putuskanRekonsiliasi().
 *
 * Sapuan ini tetap perlu: Midtrans hanya mengirim notifikasi (termasuk `expire`) untuk
 * transaksi yang ada, dan transaksi baru ada setelah pembeli memilih metode bayar di
 * Snap. Pembeli yang menutup Snap tanpa memilih apa pun meninggalkan order 'pending'
 * selamanya.
 *
 * Dibatasi per sapuan supaya tetap di dalam batas waktu HTTP cron; sisanya diambil jam
 * berikutnya.
 *
 * Terbaru dulu, bukan terlama. Order yang dijawab `biarkan` tetap `pending`,
 * dan sebagian memang tidak akan pernah berubah (nominal yang tidak cocok
 * menunggu manusia, bukan sapuan). Dengan urutan terlama-dulu, order seperti itu
 * menetap di kepala antrean selamanya, dan begitu jumlahnya menyamai `limit`,
 * order kedaluwarsa yang lebih baru tidak pernah lagi ditanyakan. Dengan urutan
 * ini, yang tersangkut justru yang terdorong ke belakang.
 */
export async function getExpiredPendingOrders(now: Date = new Date(), limit = 50): Promise<Order[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('status', 'pending')
    .or(filterPendingKedaluwarsa(now))
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Gagal mengambil order kedaluwarsa: ${error.message}`);
  return (data ?? []).map((row) => fromRow(row as OrderRow));
}

/**
 * Menandai order 'failed', hanya selama masih 'pending'. true kalau panggilan ini yang
 * mengubahnya.
 *
 * `.eq('status', 'pending')` penjaga balapan: notifikasi settlement yang tiba di antara
 * pemeriksaan sapuan dan penulisan ini sudah membuatnya 'paid', dan itu tidak boleh dibatalkan.
 */
export async function markPendingOrderFailed(orderId: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .update({ status: 'failed' })
    .eq('order_id', orderId)
    .eq('status', 'pending')
    .select('order_id');
  if (error) throw new Error(`Gagal menandai order gagal: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/**
 * Order lunas yang salah satu langkah pengirimannya belum tercatat, untuk sapuan ulang
 * per jam.
 *
 * Dibatasi dua sisi. `minAgeMs` membiarkan webhook yang sedang mengirim, supaya tidak ada
 * email kedua. `maxAgeMs` menghentikan kegagalan yang tidak dibereskan siapa pun dari
 * dicoba ke Drive tiap jam selamanya; saat itu ia sudah ada di failed_grants untuk manusia.
 */
export async function getPaidOrdersPendingDelivery(
  now: Date = new Date(),
  { minAgeMs = 10 * 60 * 1000, maxAgeMs = 7 * 24 * 60 * 60 * 1000, limit = 50 } = {}
): Promise<Order[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('status', 'paid')
    .or('access_email_sent_at.is.null,drive_granted_at.is.null')
    // Akses yang sudah berakhir (refund penuh) tidak dikirim ulang: izin Drive
    // yang diberikan sekarang akan hidup lagi sampai cron revoke berikutnya.
    .gt('access_expires_at', now.toISOString())
    .lt('paid_at', new Date(now.getTime() - minAgeMs).toISOString())
    .gt('paid_at', new Date(now.getTime() - maxAgeMs).toISOString())
    .order('paid_at', { ascending: true })
    .limit(limit);
  if (error) throw new Error(`Gagal mengambil order yang pengirimannya tertunda: ${error.message}`);
  return (data ?? []).map((row) => fromRow(row as OrderRow));
}

/**
 * Lama sebuah klaim pengiriman dipegang. Satu pengiriman adalah satu panggilan
 * Drive dan satu panggilan Resend, jauh di bawah ini; yang lebih lama berarti
 * prosesnya mati, dan klaimnya harus lepas supaya sapuan berikutnya bisa lanjut.
 */
export const KUNCI_PENGIRIMAN_MS = 5 * 60 * 1000;

/**
 * Mengambil hak mengirim (izin Drive + email akses) untuk satu order, atau
 * false kalau pemanggil lain sedang memegangnya.
 *
 * Webhook susulan dan sapuan cron sama-sama bisa melihat langkah yang belum
 * tercatat pada detik yang sama. lengkapiPengiriman() aman diulang, tapi tidak
 * aman DIJALANKAN BERSAMAAN: keduanya mengirim email akses yang sama. Update
 * bersyarat ini atomik di level baris, pola yang sama dengan markOrderPaid.
 */
export async function klaimPengiriman(orderId: string, now: Date = new Date()): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .update({ pengiriman_dikunci_sampai: new Date(now.getTime() + KUNCI_PENGIRIMAN_MS).toISOString() })
    .eq('order_id', orderId)
    .or(`pengiriman_dikunci_sampai.is.null,pengiriman_dikunci_sampai.lt."${now.toISOString()}"`)
    .select('order_id');
  if (error) throw new Error(`Gagal mengklaim pengiriman: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/**
 * Refund atau chargeback PENUH: masa akses diakhiri sekarang, sehingga /akses
 * menampilkan kedaluwarsa, sapuan pengiriman berhenti mengirim ulang, dan cron
 * revoke mencabut izin Drive-nya lewat jalur yang sudah ada.
 *
 * Bersyarat pada akses yang masih berjalan, jadi hanya notifikasi pertama yang
 * mendapat true (dan mengabari admin); ulangan Midtrans mendapat false.
 */
export async function akhiriAksesKarenaRefund(orderId: string, now: Date = new Date()): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const nowIso = now.toISOString();
  const { data, error } = await supabase
    .from('orders')
    .update({ access_expires_at: nowIso, refunded_at: nowIso })
    .eq('order_id', orderId)
    .eq('status', 'paid')
    .gt('access_expires_at', nowIso)
    .select('order_id');
  if (error) throw new Error(`Gagal mengakhiri akses order yang di-refund: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/** Refund atau chargeback SEBAGIAN: dicatat sekali, akses tidak disentuh. */
export async function catatRefundSebagian(orderId: string, now: Date = new Date()): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .update({ refunded_at: now.toISOString() })
    .eq('order_id', orderId)
    .eq('status', 'paid')
    .is('refunded_at', null)
    .select('order_id');
  if (error) throw new Error(`Gagal mencatat refund sebagian: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

export async function markAccessEmailSent(orderId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('orders')
    .update({ access_email_sent_at: new Date().toISOString() })
    .eq('order_id', orderId);
  if (error) throw new Error(`Gagal menandai email akses terkirim: ${error.message}`);
}

export async function markDriveGranted(orderId: string, permissionId: string | null): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('orders')
    .update({ drive_granted_at: new Date().toISOString(), drive_permission_id: permissionId })
    .eq('order_id', orderId);
  if (error) throw new Error(`Gagal menandai akses Drive diberikan: ${error.message}`);
}

/**
 * Email (huruf kecil) yang masih punya order lunas dan aktif untuk `slug`.
 *
 * Dipakai sapuan revoke karena izin Drive melekat pada email di sebuah folder, bukan pada
 * order. Mencabutnya untuk satu order kedaluwarsa ikut mencabut order kedua yang masih
 * berlaku dari pembeli yang sama untuk kelas yang sama.
 *
 * Dibandingkan di JavaScript, bukan dengan `ilike`: PostgREST menganggap `*` wildcard tanpa
 * cara meng-escape-nya, padahal `*` sah di alamat email.
 */
export async function getActivePaidEmailsForSlug(slug: string, now: Date = new Date()): Promise<Set<string>> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .select('customer_email')
    .eq('status', 'paid')
    .eq('slug', slug)
    .gt('access_expires_at', now.toISOString());
  if (error) throw new Error(`Gagal mengambil order aktif: ${error.message}`);
  return new Set(
    (data ?? []).map((row) => String((row as { customer_email: string }).customer_email).trim().toLowerCase())
  );
}

/** Apakah sudah ada baris failed_grants yang belum dibereskan untuk order dan aksi ini. */
export async function hasOpenFailure(orderId: string, action: AksiKegagalan): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from('failed_grants')
    .select('id', { count: 'exact', head: true })
    .eq('order_id', orderId)
    .eq('action', action)
    .eq('resolved', false);
  if (error) throw new Error(`Gagal memeriksa failed_grants: ${error.message}`);
  return (count ?? 0) > 0;
}

export async function recordFailedGrant(input: {
  orderId: string;
  customerEmail: string;
  driveFileId: string;
  action: AksiKegagalan;
  errorMessage: string;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('failed_grants').insert({
    order_id: input.orderId,
    customer_email: input.customerEmail,
    drive_file_id: input.driveFileId,
    action: input.action,
    error_message: input.errorMessage,
  });
  if (error) throw new Error(`Gagal mencatat failed_grants: ${error.message}`);
}

/**
 * Menyimpan URL pembayaran Snap dan tenggatnya, supaya pembayaran yang belum selesai bisa
 * dilanjutkan dari /pesanan/[orderId]. Sengaja tidak wajib berhasil: order dan token Snap
 * sudah ada, jadi kegagalan di sini tidak boleh menggagalkan checkout; yang hilang cuma
 * tautan lanjutkannya.
 */
export async function attachSnapPaymentDetails(
  orderId: string,
  input: { redirectUrl: string | null; expiresAt: Date }
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('orders')
    .update({
      snap_redirect_url: input.redirectUrl,
      payment_expires_at: input.expiresAt.toISOString(),
    })
    .eq('order_id', orderId);
  if (error) throw new Error(`Gagal menyimpan detail pembayaran: ${error.message}`);
}

/**
 * Mengambil hak mengirim email "selesaikan pembayaran" tepat sekali.
 *
 * Midtrans mengulang notifikasi `pending` yang sama, jadi polanya sama dengan
 * markOrderPaid: `.is('pending_notified_at', null)` atomik di level baris, dan hanya
 * pemanggil yang mengubahnya yang mendapat true lalu mengirim email.
 */
export async function claimPendingNotification(orderId: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .update({ pending_notified_at: new Date().toISOString() })
    .eq('order_id', orderId)
    .is('pending_notified_at', null)
    .select('order_id');
  if (error) throw new Error(`Gagal menandai notifikasi pending: ${error.message}`);
  return (data?.length ?? 0) > 0;
}
