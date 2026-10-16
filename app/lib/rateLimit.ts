interface Bucket {
  count: number;
  resetAt: number;
}

// Limiter di memori satu proses: cukup menahan spam iseng, bukan pengganti penyimpanan
// bersama kalau situs ini suatu saat jalan di banyak instance.
const buckets = new Map<string, Bucket>();
const MAX_TRACKED_KEYS = 5000;

/**
 * Jarak minimum antar sapuan penuh. Dijadwal, bukan dipicu ukuran: begitu Map penuh ia tidak
 * pernah turun lagi, dan menyapu 5000 entri di setiap permintaan justru membebani saat
 * limiternya paling dibutuhkan.
 */
const SWEEP_INTERVAL_MS = 60 * 1000;

/** Epoch ms paling awal sapuan penuh berikutnya boleh jalan. */
let sapuanBerikutnya = 0;

/**
 * IP pemanggil menurut proxy di depan aplikasi: ruas TERAKHIR `x-forwarded-for`, yang
 * ditambahkan proxy sendiri. Ruas pertama bisa ditulis pemanggil, dan membacanya membuat semua
 * limiter bisa dilewati dengan mengirim nilai acak. Diuji di produksi 16 Oktober 2026:
 * mengganti header itu tiap permintaan tetap kena 429.
 *
 * Catatan: hosting nawwaf_friends dan kalih-signature berperilaku lain (header kiriman
 * diteruskan mentah), jadi di sana yang didahulukan X-Real-IP. Kalau hosting ini berubah,
 * uji ulang.
 *
 * Menerima apa pun yang punya `headers` supaya bebas impor Next dan bisa diuji langsung.
 */
export function getClientIp(request: { headers: Headers }): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const hops = forwardedFor
      .split(',')
      .map((hop) => hop.trim())
      .filter(Boolean);
    if (hops.length > 0) return hops[hops.length - 1];
  }
  return request.headers.get('x-real-ip') ?? 'unknown';
}

/** Returns true if `key` has exceeded `limit` requests within `windowMs`. */
export function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();

  // Yang kedaluwarsa dibuang lebih dulu, terjadwal (lihat SWEEP_INTERVAL_MS).
  if (buckets.size >= MAX_TRACKED_KEYS && now >= sapuanBerikutnya) {
    sapuanBerikutnya = now + SWEEP_INTERVAL_MS;
    for (const [k, bucket] of buckets) {
      if (now > bucket.resetAt) buckets.delete(k);
    }
  }

  // Saat ribuan IP baru datang dalam satu jendela, tidak ada yang kedaluwarsa, jadi entri
  // terlama dibuang paksa (Map menjaga urutan sisip) supaya ukurannya tetap terkurung.
  // O(1) per permintaan, jadi aman tanpa jadwal.
  while (buckets.size >= MAX_TRACKED_KEYS) {
    const tertua = buckets.keys().next();
    if (tertua.done) break;
    buckets.delete(tertua.value);
  }

  const bucket = buckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }

  if (bucket.count >= limit) return true;
  bucket.count += 1;
  return false;
}
