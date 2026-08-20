/**
 * Details of the human a stuck buyer needs to reach, in one place.
 *
 * The number used to be typed out at ~25 call sites, so changing it meant
 * finding every one of them — and any that got missed would quietly send
 * buyers to a dead line.
 */
export const SUPPORT_WHATSAPP_NUMBER = '6285211436032';

/** WhatsApp deep link with the message the buyer will send pre-filled. */
export function whatsappHref(message: string): string {
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/**
 * Shows enough of an email for the buyer to recognise it as theirs, without
 * printing a full address on a page that can be reached by URL alone.
 */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  if (local.length <= 2) return `${local[0] ?? ''}**@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(local.length - 2, 2))}@${domain}`;
}

/**
 * Escapes text before it goes into an HTML email or a <script> block.
 *
 * `</script>` inside a JSON string ends the block as far as the HTML parser is
 * concerned, whatever JSON.stringify thinks — so escaping `<` is what actually
 * closes that hole.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
