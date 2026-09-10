import { getSupabaseAdmin } from './supabase';
import { stalePendingCutoff } from './orderExpiry';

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
 * Marks every pending order whose payment window has closed as 'failed', and
 * returns the order ids that actually changed.
 *
 * This exists because the webhook alone cannot close these rows. Midtrans only
 * sends notifications (`expire` included) for a transaction that exists, which
 * it does only once the buyer has picked a payment channel on the Snap page. A
 * buyer who closes that page without picking anything never creates one, so no
 * notification is ever coming: without this sweep the order sits at 'pending'
 * forever.
 *
 * A null `payment_expires_at` is handled via `created_at` instead, since with no
 * stored deadline there is nothing to compare against now.
 *
 * `.eq('status', 'pending')` doubles as the race guard: a paid order is never
 * touched. The other direction is safe too, a late settlement notification can
 * still lift an order out of 'failed' into 'paid' via `markOrderPaid`, so a
 * buyer whose money did arrive is not left behind.
 */
export async function markExpiredPendingOrdersFailed(now: Date = new Date()): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const nowIso = now.toISOString();
  const staleIso = stalePendingCutoff(now).toISOString();

  const { data, error } = await supabase
    .from('orders')
    .update({ status: 'failed' })
    .eq('status', 'pending')
    .or(`payment_expires_at.lt."${nowIso}",and(payment_expires_at.is.null,created_at.lt."${staleIso}")`)
    .select('order_id');
  if (error) throw new Error(`Gagal menandai order kedaluwarsa: ${error.message}`);
  return (data ?? []).map((row) => (row as { order_id: string }).order_id);
}

/**
 * Nilai `drive_file_id` untuk kegagalan yang penyebabnya justru tidak adanya
 * folder tujuan: order yang slug-nya sudah tidak ada di katalog courses.ts.
 *
 * Kolomnya not null dan tidak ada ID yang jujur bisa ditulis di sana, jadi yang
 * ditulis adalah keterangannya. Satu konstanta yang dibagi webhook dan cron
 * pencabutan supaya laporan failed_grants bisa disaring dengan satu nilai.
 */
export const SLUG_TIDAK_DIKENAL = '(slug tidak dikenal)';

export async function recordFailedGrant(input: {
  orderId: string;
  customerEmail: string;
  driveFileId: string;
  action: 'grant' | 'revoke';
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
