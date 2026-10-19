import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { parseBody } from "next-sanity/webhook";
import { getClientIp, isRateLimited } from "../../lib/rateLimit";

/**
 * Longgar: satu publish di Studio memicu satu webhook, dan editor yang merapikan
 * beberapa artikel berturut-turut tetap jauh di bawah ini. Yang ditahan cuma
 * permintaan asing yang menagih pembacaan body tanpa batas.
 */
const RATE_LIMIT = 30;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

// Sanity webhook -> instant cache invalidation, so publishing an article
// shows up on the site immediately instead of waiting for the next deploy.
export async function POST(req: NextRequest) {
  if (isRateLimited(`revalidate:${getClientIp(req)}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return new NextResponse("Too Many Requests", { status: 429 });
  }

  // Ditolak di sini, sebelum parseBody. Tanpa rahasia, parseBody tidak
  // memeriksa tanda tangan sama sekali (isValidSignature-nya null) lalu tetap
  // menunggu tiga detik "konsistensi Content Lake" sebelum pulang, jadi setiap
  // permintaan asing memegang satu koneksi selama itu hanya untuk ditolak.
  const secret = process.env.SANITY_REVALIDATE_SECRET;
  if (!secret) {
    console.error("SANITY_REVALIDATE_SECRET belum di-set; webhook revalidate ditolak.");
    return new NextResponse("Invalid signature", { status: 401 });
  }

  try {
    const { isValidSignature, body } = await parseBody<{ _type?: string }>(req, secret);

    if (!isValidSignature) {
      return new NextResponse("Invalid signature", { status: 401 });
    }
    if (!body?._type) {
      return new NextResponse("Bad Request", { status: 400 });
    }

    // expire 0, bukan "max": dengan "max" pengunjung pertama sesudah publish masih dilayani
    // data lama (stale-while-revalidate): artikel yang baru dipublish atau diedit baru
    // tampil di kunjungan kedua.
    revalidateTag("article", { expire: 0 });
    return NextResponse.json({ revalidated: true, now: Date.now() });
  } catch (err) {
    // Alasannya ke log, bukan ke balasan: yang memanggil endpoint ini adalah
    // webhook Sanity, yang tidak membaca pesannya, sedangkan siapa pun yang
    // memanggilnya tanpa tanda tangan yang sah tidak perlu tahu kenapa gagal.
    console.error("Sanity revalidate webhook gagal:", err);
    return new NextResponse("Revalidate failed", { status: 500 });
  }
}
