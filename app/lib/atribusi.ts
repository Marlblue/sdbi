/**
 * Atribusi kampanye: dari iklan mana seorang pengunjung datang, dibawa sampai
 * ke baris lead di sheet dan ke baris order di Supabase.
 *
 * Kenapa perlu. Sebelum ini tidak ada satu pun parameter kampanye yang ikut
 * tersimpan bersama lead maupun order. GA4 memang mencatat sumber sesinya,
 * tapi catatan itu tidak pernah tersambung ke orang yang mengisi formulir,
 * jadi pertanyaan "lead dari kampanye mana yang jadi pembeli" tidak bisa
 * dijawab, dan gclid yang dibutuhkan untuk mengimpor konversi offline ke
 * Google Ads tidak pernah ada.
 *
 * Murni, tanpa impor apa pun, dan tanpa `window`: dipakai browser (menangkap)
 * dan server (membersihkan kiriman), dan diuji langsung. Bagian yang menyentuh
 * localStorage dan cookie ada di atribusiKlien.ts.
 */

/** Parameter URL yang ditangkap. Selain ini tidak pernah dibaca dari URL. */
export const KUNCI_KAMPANYE = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'gbraid',
  'wbraid',
  'fbclid',
] as const;

export type KunciKampanye = (typeof KUNCI_KAMPANYE)[number];

export type Atribusi = Partial<Record<KunciKampanye, string>> & {
  /** Path halaman pendaratan, tanpa query string. */
  landing?: string;
  /** ISO 8601, saat klik kampanye itu ditangkap. */
  ditangkap?: string;
  /** Client id GA4 dari cookie `_ga`, supaya konversi server tersambung ke sesinya. */
  gaClientId?: string;
  /** Cookie `_fbp` Meta Pixel. */
  fbp?: string;
  /** Cookie `_fbc` Meta Pixel. */
  fbc?: string;
};

/**
 * Atribusi order, ditambah dua ruas yang HANYA boleh diisi server dari
 * permintaannya sendiri. Meta Conversions API memakainya untuk mencocokkan
 * pembeli; menerimanya dari body kiriman berarti membiarkan klien memalsukannya.
 */
export type AtribusiOrder = Atribusi & {
  ip?: string;
  userAgent?: string;
};

/**
 * Masa berlaku atribusi yang disimpan di browser. Sama dengan jendela klik
 * bawaan Google Ads dan Meta: pembelian lebih dari ini setelah klik tidak lagi
 * dihitung sebagai hasil iklan itu oleh keduanya.
 */
export const MASA_BERLAKU_MS = 30 * 24 * 60 * 60 * 1000;

const PANJANG_MAKS = 200;
const PANJANG_MAKS_LANDING = 300;
const PANJANG_MAKS_USER_AGENT = 400;

const KUNCI_TEKS: ReadonlyArray<keyof Atribusi> = [
  ...KUNCI_KAMPANYE,
  'landing',
  'ditangkap',
  'gaClientId',
  'fbp',
  'fbc',
];

/**
 * Atribusi dari satu kunjungan halaman, atau null kalau URL-nya tidak membawa
 * parameter kampanye sama sekali.
 *
 * null itu penting untuk pemanggilnya: kunjungan tanpa parameter (buka ulang
 * dari bookmark, pindah halaman) tidak boleh menimpa klik iklan yang sudah
 * tertangkap. Yang menimpa hanya klik kampanye berikutnya, jadi yang tersimpan
 * selalu klik kampanye TERAKHIR, model yang sama dengan Google Ads dan Meta.
 */
export function atribusiDariUrl(search: string, pathname: string, now: Date): Atribusi | null {
  const params = new URLSearchParams(search);
  const hasil: Atribusi = {};
  for (const kunci of KUNCI_KAMPANYE) {
    const nilai = params.get(kunci)?.trim();
    if (nilai) hasil[kunci] = nilai.slice(0, PANJANG_MAKS);
  }
  if (Object.keys(hasil).length === 0) return null;
  hasil.landing = pathname.slice(0, PANJANG_MAKS_LANDING);
  hasil.ditangkap = now.toISOString();
  return hasil;
}

/** Apakah atribusi tersimpan masih dalam masa berlaku. */
export function atribusiMasihBerlaku(atribusi: Atribusi, now: Date): boolean {
  if (!atribusi.ditangkap) return false;
  const waktu = new Date(atribusi.ditangkap).getTime();
  return Number.isFinite(waktu) && now.getTime() - waktu <= MASA_BERLAKU_MS;
}

/**
 * Atribusi yang aman disimpan, dari nilai apa pun (body kiriman, localStorage,
 * kolom jsonb), atau null kalau tidak ada isinya.
 *
 * Hanya kunci yang dikenal dan hanya teks, dengan batas panjang. `ip` dan
 * `userAgent` dibuang kecuali `dariServer`, lihat AtribusiOrder.
 */
export function bersihkanAtribusi(input: unknown, opsi: { dariServer?: boolean } = {}): AtribusiOrder | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const sumber = input as Record<string, unknown>;
  const hasil: AtribusiOrder = {};

  for (const kunci of KUNCI_TEKS) {
    const nilai = sumber[kunci];
    if (typeof nilai !== 'string' || !nilai.trim()) continue;
    hasil[kunci] = nilai.trim().slice(0, kunci === 'landing' ? PANJANG_MAKS_LANDING : PANJANG_MAKS);
  }
  if (opsi.dariServer) {
    if (typeof sumber.ip === 'string' && sumber.ip.trim()) hasil.ip = sumber.ip.trim().slice(0, 64);
    if (typeof sumber.userAgent === 'string' && sumber.userAgent.trim()) {
      hasil.userAgent = sumber.userAgent.trim().slice(0, PANJANG_MAKS_USER_AGENT);
    }
  }

  return Object.keys(hasil).length > 0 ? hasil : null;
}

/** Nilai satu cookie dari string `document.cookie` atau header Cookie. */
export function bacaCookie(cookie: string, nama: string): string | undefined {
  for (const bagian of cookie.split(';')) {
    const pemisah = bagian.indexOf('=');
    if (pemisah === -1) continue;
    if (bagian.slice(0, pemisah).trim() === nama) {
      const nilai = bagian.slice(pemisah + 1).trim();
      try {
        return decodeURIComponent(nilai);
      } catch {
        return nilai;
      }
    }
  }
  return undefined;
}

/**
 * Client id GA4 dari nilai cookie `_ga` ("GA1.1.1234567890.1700000000"
 * -> "1234567890.1700000000"), atau undefined kalau bentuknya tidak dikenal.
 * Measurement Protocol meminta bagian setelah dua ruas awalan itu.
 */
export function gaClientIdDariCookie(nilai: string | undefined): string | undefined {
  const cocok = nilai?.match(/^GA\d+\.\d+\.(\d+\.\d+)$/);
  return cocok?.[1];
}

/**
 * Nilai `fbc` untuk Conversions API. Cookie `_fbc` dipakai kalau ada; kalau
 * tidak (Pixel belum sempat jalan saat klik), disusun dari fbclid dengan format
 * resmi Meta: fb.1.<waktu klik dalam ms>.<fbclid>.
 */
export function nilaiFbc(atribusi: Atribusi): string | undefined {
  if (atribusi.fbc) return atribusi.fbc;
  if (!atribusi.fbclid) return undefined;
  const waktu = atribusi.ditangkap ? new Date(atribusi.ditangkap).getTime() : NaN;
  return Number.isFinite(waktu) ? `fb.1.${waktu}.${atribusi.fbclid}` : undefined;
}

/** Ruas yang dikirim ke webhook Apps Script. Namanya dibaca skrip .gs. */
export interface AtribusiSheet {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  clickId: string;
  halamanPendaratan: string;
}

/**
 * Bentuk untuk sheet. Keempat click id dijadikan satu kolom berlabel
 * ("gclid:abc"): satu klik hanya pernah membawa salah satunya, dan labelnya
 * yang memberi tahu ke platform mana konversinya diimpor.
 */
export function atribusiUntukSheet(atribusi: Atribusi | null): AtribusiSheet {
  const a = atribusi ?? {};
  const klik = (['gclid', 'gbraid', 'wbraid', 'fbclid'] as const)
    .filter((kunci) => a[kunci])
    .map((kunci) => `${kunci}:${a[kunci]}`)
    .join(' ');
  return {
    utmSource: a.utm_source ?? '',
    utmMedium: a.utm_medium ?? '',
    utmCampaign: a.utm_campaign ?? '',
    utmContent: a.utm_content ?? '',
    utmTerm: a.utm_term ?? '',
    clickId: klik,
    halamanPendaratan: a.landing ?? '',
  };
}
