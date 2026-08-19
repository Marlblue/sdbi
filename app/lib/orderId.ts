// Midtrans rejects transaction_details.order_id longer than 50 chars, and some
// slugs (mis. tiktok-content-creator-mastery) melebihi batas itu, jadi slug-nya
// dipotong agar muat.
export const ORDER_ID_MAX_LENGTH = 50;
export const ORDER_ID_PREFIX = 'ECOURSE-';

export function buildOrderId(slug: string): string {
  const suffix = `-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const slugRoom = ORDER_ID_MAX_LENGTH - ORDER_ID_PREFIX.length - suffix.length;
  return `${ORDER_ID_PREFIX}${slug.slice(0, slugRoom)}${suffix}`;
}
