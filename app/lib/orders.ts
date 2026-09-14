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
 * Moves an order to `status`, but never away from 'paid'.
 *
 * The webhook returns early on an order that already reads 'paid', which covers
 * the ordinary retry. The `.neq` covers the race it cannot: a `settlement` and
 * an `expire` notification processed at the same instant, where the expire
 * handler read the row before the settlement handler wrote it. Without this, a
 * buyer who has already been emailed their access link could be flipped to
 * 'failed' and shown "Pembayaran Dibatalkan" on their own order page.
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
 * Marks an order paid, but only if it isn't already: the `.neq('status', 'paid')`
 * makes this atomic at the DB row level, so two near-simultaneous Midtrans retries
 * can't both flip the order and both trigger the paid-order side effects (email/WhatsApp).
 * Returns true only for the call that actually performed the transition.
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

/** Paid orders whose access window has passed but haven't had Drive access revoked yet. */
export async function getExpiredPaidOrdersPendingRevoke(): Promise<Order[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('status', 'paid')
    .eq('drive_access_revoked', false)
    .not('access_expires_at', 'is', null)
    .lt('access_expires_at', new Date().toISOString());
  if (error) throw new Error(`Gagal mengambil order yang kedaluwarsa: ${error.message}`);
  return (data ?? []).map((row) => fromRow(row as OrderRow));
}

/**
 * Pending orders whose payment window has closed, oldest first.
 *
 * These are only CANDIDATES for 'failed'. The expire-pending sweep asks
 * Midtrans about each one before touching it, because an order whose
 * settlement notification never arrived looks exactly like an abandoned one
 * from here. See putuskanRekonsiliasi().
 *
 * The sweep still has to exist: Midtrans only sends notifications (`expire`
 * included) for a transaction that exists, which it does only once the buyer
 * has picked a payment channel on the Snap page. A buyer who closes that page
 * without picking anything never creates one, so without this sweep the order
 * sits at 'pending' forever.
 *
 * Capped per run so one sweep stays well inside the cron's HTTP timeout even
 * when a backlog has built up; the rest are picked up the next hour.
 */
export async function getExpiredPendingOrders(now: Date = new Date(), limit = 50): Promise<Order[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('status', 'pending')
    .or(filterPendingKedaluwarsa(now))
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) throw new Error(`Gagal mengambil order kedaluwarsa: ${error.message}`);
  return (data ?? []).map((row) => fromRow(row as OrderRow));
}

/**
 * Marks one order 'failed', but only while it is still 'pending'. Returns true
 * if this call made the change.
 *
 * `.eq('status', 'pending')` is the race guard: a settlement notification that
 * lands between the sweep's status check and this write has already moved the
 * row to 'paid', and this must not undo it.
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
 * Paid orders with a delivery step still unrecorded, for the hourly retry sweep.
 *
 * Bounded on both sides. The lower bound (`minAgeMs`) leaves the webhook that
 * is delivering right now alone, so the sweep does not send a second email
 * while the first is still in flight. The upper bound (`maxAgeMs`) keeps a
 * failure nobody has fixed from being retried against Drive every hour
 * forever; by then it sits in failed_grants for a human.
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
    .lt('paid_at', new Date(now.getTime() - minAgeMs).toISOString())
    .gt('paid_at', new Date(now.getTime() - maxAgeMs).toISOString())
    .order('paid_at', { ascending: true })
    .limit(limit);
  if (error) throw new Error(`Gagal mengambil order yang pengirimannya tertunda: ${error.message}`);
  return (data ?? []).map((row) => fromRow(row as OrderRow));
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
 * Emails that still hold an unexpired paid order for `slug`, lowercased.
 *
 * The revoke sweep needs this because a Drive permission belongs to an email
 * on a folder, not to an order. Revoking it for one expired order also removes
 * it from a second, still-valid order by the same buyer for the same course.
 *
 * Compared in JavaScript rather than with `ilike`: PostgREST treats `*` in a
 * like pattern as a wildcard and there is no way to escape it, and `*` is a
 * legal character in an email address.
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

/** Whether an unresolved failed_grants row already exists for this order and action. */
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
 * Stores the Snap hosted-payment URL and its expiry so an unfinished payment
 * can be resumed from /pesanan/[orderId]. Best-effort by design: the order and
 * the Snap token already exist by the time this runs, so a failure here must
 * not fail the checkout: it only costs the buyer the resume link.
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
 * Claims the right to send the "finish your payment" email exactly once.
 *
 * Midtrans re-sends the same `pending` notification on retry, so this mirrors
 * `markOrderPaid`: the `.is('pending_notified_at', null)` makes the claim atomic
 * at the row level, and only the caller that actually performed the transition
 * gets `true` back and goes on to send mail.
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
