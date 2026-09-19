/**
 * Mengirim event kustom ke Meta Pixel.
 *
 * Pixel dasarnya dipasang lewat GTM, bukan di kode, jadi `fbq` baru ada setelah
 * container GTM termuat (lazyOnload) dan tag All Pages-nya jalan. Karena itu
 * ditunggu dengan pola yang sama seperti kirimEventDataLayer, lalu dibuang
 * setelah batas tunggu. Di halaman yang dikecualikan pelacak.ts GTM tidak
 * pernah dimuat, `fbq` tidak pernah ada, dan event-nya ikut terbuang: memang
 * itu yang diinginkan.
 */

const BATAS_TUNGGU_MS = 30 * 1000;
const JEDA_PERIKSA_MS = 250;

type Fbq = (perintah: 'trackCustom', nama: string, parameter: Record<string, unknown>) => void;

export function kirimEventMetaKustom(nama: string, parameter: Record<string, unknown>): void {
  const mulai = Date.now();
  const coba = () => {
    try {
      const fbq = (window as unknown as { fbq?: Fbq }).fbq;
      if (typeof fbq === 'function') {
        fbq('trackCustom', nama, parameter);
        return;
      }
      if (Date.now() - mulai < BATAS_TUNGGU_MS) setTimeout(coba, JEDA_PERIKSA_MS);
    } catch {
      // Pelacakan tidak boleh menggagalkan alur yang sedang dijalankan pengguna.
    }
  };
  coba();
}
