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
 * Jarak minimum antar sapuan penuh isi Map.
 *
 * Sapuannya dijadwal, bukan dipicu ukuran, karena begitu Map menyentuh batas ia
 * TIDAK pernah turun lagi: pembuangan paksa di bawah menyisakan tepat satu slot,
 * yang langsung terisi permintaan yang sedang diproses. Versi sebelumnya menyapu
 * seluruh 5000 entri di SETIAP permintaan berikutnya, jadi remnya berubah jadi
 * beban persis saat paling dibutuhkan: bentuk yang lebih ringan dari masalah
 * yang diceritakan komentar di bawah, cuma lewat pintu lain.
 */
const SWEEP_INTERVAL_MS = 60 * 1000;

/** Epoch ms paling awal sapuan penuh berikutnya boleh jalan. */
let sapuanBerikutnya = 0;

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

  // Membuang yang kedaluwarsa lebih murah daripada membuang yang masih
  // menghitung, jadi ini didahulukan. Dijadwal karena biayanya sebanding dengan
  // isi Map: lihat SWEEP_INTERVAL_MS.
  if (buckets.size >= MAX_TRACKED_KEYS && now >= sapuanBerikutnya) {
    sapuanBerikutnya = now + SWEEP_INTERVAL_MS;
    for (const [k, bucket] of buckets) {
      if (now > bucket.resetAt) buckets.delete(k);
    }
  }

  // Menyapu yang kedaluwarsa saja tidak cukup, dan yang gagal justru kasus yang
  // paling butuh limiter: saat ribuan IP baru datang di dalam satu jendela,
  // TIDAK ADA yang kedaluwarsa, jadi sapuan di atas menghapus nol entri. Entri
  // terlama dibuang paksa supaya ukurannya tetap terkurung; korbannya cuma
  // kehilangan hitungan dan mulai dari nol, dan Map JS mengurutkan sisipan jadi
  // entri pertama memang yang paling lama diam. Ongkosnya O(1) per permintaan,
  // jadi yang ini justru aman dijalankan tanpa jadwal.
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
