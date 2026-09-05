import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { parseBody } from "next-sanity/webhook";

// Sanity webhook -> instant cache invalidation, so publishing an article
// shows up on the site immediately instead of waiting for the next deploy.
export async function POST(req: NextRequest) {
  try {
    const { isValidSignature, body } = await parseBody<{ _type?: string }>(
      req,
      process.env.SANITY_REVALIDATE_SECRET
    );

    if (!isValidSignature) {
      return new NextResponse("Invalid signature", { status: 401 });
    }
    if (!body?._type) {
      return new NextResponse("Bad Request", { status: 400 });
    }

    revalidateTag("article", "max");
    return NextResponse.json({ revalidated: true, now: Date.now() });
  } catch (err) {
    // Alasannya ke log, bukan ke balasan: yang memanggil endpoint ini adalah
    // webhook Sanity, yang tidak membaca pesannya, sedangkan siapa pun yang
    // memanggilnya tanpa tanda tangan yang sah tidak perlu tahu kenapa gagal.
    console.error("Sanity revalidate webhook gagal:", err);
    return new NextResponse("Revalidate failed", { status: 500 });
  }
}
