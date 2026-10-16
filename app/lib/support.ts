/**
 * Kontak tim untuk pembeli yang butuh bantuan, di satu tempat. Nomornya dulu diketik di
 * sekitar 25 tempat, dan yang terlewat saat diganti mengarahkan pembeli ke nomor mati.
 */
export const SUPPORT_WHATSAPP_NUMBER = '6285211436032';

/** Tautan polos tanpa pesan, supaya tombol Hubungi Kami tidak membawa `?text=` kosong. */
export const SUPPORT_WHATSAPP_URL = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`;

/**
 * Nomor yang sama dalam bentuk tercetak (footer, halaman kontak, kebijakan). Ganti bersama
 * nomor di atas: yang dibaca orang sebelum menelepon adalah yang tercetak.
 */
export const SUPPORT_WHATSAPP_DISPLAY = '+62 852-1143-6032';

/** Tautan WhatsApp dengan pesan yang sudah terisi. */
export function whatsappHref(message: string): string {
  return `${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(message)}`;
}

/**
 * Email yang cukup dikenali pemiliknya, tanpa mencetak alamat lengkap di halaman yang bisa
 * dibuka hanya dengan URL.
 */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  if (local.length <= 2) return `${local[0] ?? ''}**@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(local.length - 2, 2))}@${domain}`;
}

/**
 * Escape teks sebelum masuk email HTML atau blok <script>. `</script>` di dalam string JSON
 * tetap menutup bloknya bagi parser HTML, jadi escape `<` yang benar-benar menutup celah itu.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
