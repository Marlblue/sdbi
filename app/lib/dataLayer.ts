/**
 * Mendorong satu event ke dataLayer GTM.
 *
 * Aman dipanggil sebelum GTM termuat: Gtm.tsx memuat container dengan
 * `lazyOnload`, dan GTM memproses isi array ini yang sudah ada begitu ia
 * hidup, selama dokumennya masih sama. Karena itu event harus didorong SEBELUM
 * navigasi yang memuat ulang halaman, dan tidak masalah sebelum navigasi
 * sisi klien (router.push), yang tidak membuang array ini.
 *
 * Di halaman yang dikecualikan pelacak.ts, GTM tidak pernah termuat, jadi
 * event yang didorong di sana tidak pergi ke mana pun.
 */
export function kirimEventDataLayer(event: Record<string, unknown> & { event: string }): void {
  try {
    const w = window as unknown as { dataLayer?: unknown[] };
    w.dataLayer = w.dataLayer ?? [];
    w.dataLayer.push(event);
  } catch {
    // Pelacakan tidak boleh menggagalkan alur yang sedang dijalankan pengguna.
  }
}
