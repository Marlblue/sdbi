interface Bucket {
  count: number;
  resetAt: number;
}

// Best-effort, per-serverless-instance limiter, good enough to blunt casual
// spam/scripting, not a substitute for a shared store (Redis/Upstash) if this
// site ever needs to survive a real bot wave across many instances.
const buckets = new Map<string, Bucket>();
const MAX_TRACKED_KEYS = 5000;

/**
 * IP pemanggil menurut proxy di depan aplikasi.
 *
 * Diambil dari ruas TERAKHIR `x-forwarded-for`, bukan yang pertama. Klien boleh
 * mengirim header ini sendiri, dan proxy yang menambahkan IP asli di belakang
 * nilai kiriman itu (perilaku yang lazim) menyisakan ruas pertama sebagai teks
 * yang seluruhnya ditulis pemanggil. Selama yang dibaca ruas pertama, setiap
 * limiter di app ini bisa dilewati cukup dengan mengirim
 * `X-Forwarded-For: <acak>` yang berbeda di tiap permintaan.
 *
 * Ruas terakhir adalah yang ditambahkan hop terdekat, yaitu satu-satunya ruas
 * yang bukan tulisan pemanggil. Ini juga tetap benar kalau proxy-nya ternyata
 * menimpa seluruh header: hanya ada satu ruas, jadi yang pertama dan yang
 * terakhir adalah nilai yang sama.
 *
 * Menerima apa pun yang punya `headers`, bukan `NextRequest`, karena cuma itu
 * yang dibacanya. NextRequest tetap muat, dan berkasnya jadi bebas impor Next
 * sehingga aturan pemilihan ruas di atas bisa diuji langsung.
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

  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [k, bucket] of buckets) {
      if (now > bucket.resetAt) buckets.delete(k);
    }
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
