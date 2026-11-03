/**
 * Serialisasi JSON-LD untuk <script type="application/ld+json">.
 *
 * JSON.stringify tidak meng-escape "<", jadi judul, ringkasan, atau jawaban FAQ
 * dari Sanity yang memuat "</script>" akan menutup blok script lebih awal dan
 * sisanya dijalankan browser sebagai HTML. Escape "\u003c" tetap "<" yang sama
 * bagi parser JSON (termasuk Google), tapi tidak berarti apa-apa bagi parser HTML.
 * Backslash-nya harus tetap ganda di sumber; tests/jsonLd.test.ts menjaganya.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
