/**
 * Sisi browser atribusi kampanye: menyimpan klik iklan dan menyiapkannya untuk
 * dikirim bersama formulir. Aturan murninya ada di atribusi.ts.
 *
 * Disimpan di localStorage, bukan cookie: nilainya hanya dibutuhkan formulir di
 * browser yang sama dan tidak perlu ikut di setiap permintaan ke server. Setiap
 * akses dibungkus try/catch karena jendela privat dan pemblokir penyimpanan
 * melempar, dan atribusi yang hilang tidak boleh merusak formulir.
 */
import {
  atribusiDariUrl,
  atribusiMasihBerlaku,
  bacaCookie,
  bersihkanAtribusi,
  gaClientIdDariCookie,
  type Atribusi,
} from './atribusi';
import { tanpaPelacak } from './pelacak';

const KUNCI_SIMPAN = 'sdbi:atribusi';

/**
 * Dipanggil sekali per pemuatan halaman. Halaman berkredensial dilewati sama
 * sekali: alamat /tiket/<kode> yang dibuka dari blast WhatsApp berparameter
 * utm_source, dan kode itu tidak boleh berakhir sebagai "halaman pendaratan"
 * di sheet lead.
 */
export function tangkapAtribusiHalamanIni(): void {
  try {
    const { pathname, search } = window.location;
    if (tanpaPelacak(pathname, search)) return;
    const baru = atribusiDariUrl(search, pathname, new Date());
    if (baru) window.localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(baru));
  } catch {
    // Penyimpanan diblokir: formulir tetap jalan tanpa atribusi.
  }
}

/**
 * Atribusi yang ikut dikirim formulir: klik kampanye terakhir yang masih
 * berlaku, ditambah cookie GA4 dan Meta Pixel yang dibaca saat itu juga.
 * Cookie dibaca terpisah dari klik karena pengunjung tanpa klik iklan pun
 * punya sesi GA4 yang perlu disambungkan ke konversinya.
 */
export function atribusiUntukDikirim(): Atribusi | null {
  let tersimpan: Atribusi | null = null;
  try {
    const raw = window.localStorage.getItem(KUNCI_SIMPAN);
    const bersih = raw ? bersihkanAtribusi(JSON.parse(raw)) : null;
    tersimpan = bersih && atribusiMasihBerlaku(bersih, new Date()) ? bersih : null;
  } catch {
    tersimpan = null;
  }

  let cookie = '';
  try {
    cookie = document.cookie;
  } catch {
    cookie = '';
  }

  return bersihkanAtribusi({
    ...tersimpan,
    gaClientId: gaClientIdDariCookie(bacaCookie(cookie, '_ga')),
    fbp: bacaCookie(cookie, '_fbp'),
    fbc: bacaCookie(cookie, '_fbc'),
  });
}
