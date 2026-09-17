import { NextRequest, NextResponse } from 'next/server';
import { getCourseBySlug } from '../../../lib/courses';
import { attachAtribusi, attachSnapPaymentDetails, createOrder, updateOrderStatus } from '../../../lib/orders';
import { bersihkanAtribusi } from '../../../lib/atribusi';
import { getClientIp, isRateLimited } from '../../../lib/rateLimit';
import { buildOrderId } from '../../../lib/orderId';
import { buildPaymentWindow } from '../../../lib/paymentWindow';
import { siteBaseAtauBawaan } from '../../../lib/siteUrl';
import { isEmail, readField } from '../../../lib/formInput';
import { midtransAuthHeader, SNAP_API_URL } from '../../../lib/midtransApi';

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

// Midtrans defaults to 24h but never tells us the exact deadline, and we show
// the deadline on /pesanan/[orderId], so set it explicitly and store the same
// value we sent.
//
// Left generous on purpose, after weighing shortening it to an hour.
//
// This is the window on the *order*, not on the channel, and the two costs are
// nowhere near symmetric. Shortening it buys nothing: an unpaid order is a row
// that the webhook marks failed on its own, and Midtrans charges for settled
// transactions, not pending ones. Shortening it *costs* the bank-transfer
// buyer: picking a VA at midnight and transferring in the morning is an
// ordinary way to buy a Rp449.000 course here, and an hour turns that into a
// dead order and a buyer who has to start over.
//
// The thing that actually felt wrong was never this number. It was the clock
// starting before the buyer had anything to pay (fixed: `start_time` below)
// and the page reciting it to QRIS buyers whose code dies within the hour
// (fixed: the caveat on /pesanan/[orderId]).
const PAYMENT_EXPIRY_HOURS = 24;

const SNAP_TIMEOUT_MS = 15 * 1000;

const PHONE_REGEX =/^(\+62|62|0)8[0-9]{7,11}$/;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`midtrans-transaction:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.' },
      { status: 429 }
    );
  }

  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    return NextResponse.json({ error: 'Midtrans belum dikonfigurasi.' }, { status: 500 });
  }

  let body: { slug?: unknown; name?: unknown; email?: unknown; phone?: unknown; atribusi?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
  }

  const slug = typeof body.slug === 'string' ? body.slug : '';
  const course = slug ? getCourseBySlug(slug) : undefined;
  if (!course) {
    return NextResponse.json({ error: 'Kelas tidak ditemukan.' }, { status: 404 });
  }

  // Lewat readField seperti formulir publik lain: tanpa batas panjang, satu
  // kiriman berisi ratusan ribu karakter mendarat utuh di tabel orders, di
  // customer_details Midtrans (yang menolaknya), dan di notifikasi admin.
  const name = readField(body.name);
  if (name.length < 2) {
    return NextResponse.json({ error: 'Nama tidak valid.' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!isEmail(email)) {
    return NextResponse.json({ error: 'Email tidak valid.' }, { status: 400 });
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim().replace(/[\s-]/g, '') : '';
  if (!PHONE_REGEX.test(phone)) {
    return NextResponse.json({ error: 'Nomor WhatsApp tidak valid.' }, { status: 400 });
  }

  // Price/name are looked up server-side from the slug so the client can't tamper with the amount charged.
  const orderId = buildOrderId(course.slug);

  // Fixed before the Snap call so the deadline we store is the one Midtrans
  // measures from, not one re-derived after the round-trip.
  const paymentWindow = buildPaymentWindow(PAYMENT_EXPIRY_HOURS);

  try {
    await createOrder({
      orderId,
      slug: course.slug,
      courseTitle: course.title,
      amount: course.price,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
    });
  } catch (err) {
    console.error('Order Create Error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan data order.' }, { status: 500 });
  }

  // IP dan user agent diambil dari permintaan ini sendiri, bukan dari body:
  // bersihkanAtribusi membuang keduanya dari kiriman klien. Meta memakainya
  // untuk mencocokkan pembeli saat konversi dikirim dari server nanti.
  const atribusi = bersihkanAtribusi(
    {
      ...bersihkanAtribusi(body.atribusi),
      ip,
      userAgent: request.headers.get('user-agent') ?? undefined,
    },
    { dariServer: true }
  );
  if (atribusi) {
    // Ditunggu supaya barisnya sudah punya atribusi sebelum webhook lunas
    // pertama bisa datang, tapi kegagalannya tidak menghentikan checkout.
    await attachAtribusi(orderId, atribusi).catch((err) =>
      console.error('Gagal menyimpan atribusi order:', err)
    );
  }

  try {
    const snapResponse = await fetch(SNAP_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: midtransAuthHeader(serverKey),
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: orderId,
          gross_amount: course.price,
        },
        item_details: [
          {
            id: course.slug,
            price: course.price,
            quantity: 1,
            name: course.title.slice(0, 50),
          },
        ],
        customer_details: {
          first_name: name,
          email,
          phone,
        },
        expiry: {
          start_time: paymentWindow.startTime,
          unit: 'hours',
          duration: PAYMENT_EXPIRY_HOURS,
        },
        callbacks: {
          // Lewat siteBaseAtauBawaan(), bukan domain yang ditulis literal di
          // sini: dengan literal, checkout di sandbox melempar pembeli uji ke
          // halaman pesanan PRODUKSI, yang tentu saja tidak mengenal order itu.
          finish: `${siteBaseAtauBawaan()}/pesanan/${orderId}`,
        },
      }),
      // Pembeli sedang menunggu tombolnya berputar. Kalau Snap sempat membuat
      // transaksi tapi jawabannya tidak sampai, tokennya juga tidak pernah
      // sampai ke pembeli, jadi tidak ada yang bisa dibayar dan order ini
      // aman ditandai gagal di catch di bawah.
      signal: AbortSignal.timeout(SNAP_TIMEOUT_MS),
    });

    const data = await snapResponse.json();

    if (!snapResponse.ok) {
      console.error('Midtrans Error:', snapResponse.status, data);
      await updateOrderStatus(orderId, 'failed').catch((err) =>
        console.error('Order Status Update Error:', err)
      );
      const message = Array.isArray(data?.error_messages)
        ? data.error_messages.join(', ')
        : 'Gagal membuat transaksi pembayaran.';
      return NextResponse.json({ error: message }, { status: 502 });
    }

    // Best-effort: the checkout already succeeded, so a storage failure here
    // must not turn into an error for the buyer: it only costs them the
    // resume link on /pesanan/[orderId].
    await attachSnapPaymentDetails(orderId, {
      redirectUrl: typeof data.redirect_url === 'string' ? data.redirect_url : null,
      expiresAt: paymentWindow.expiresAt,
    }).catch((err) => console.error('Gagal menyimpan detail pembayaran:', err));

    return NextResponse.json({ token: data.token, redirectUrl: data.redirect_url, orderId });
  } catch (err) {
    console.error('Midtrans Fetch Error:', err);
    await updateOrderStatus(orderId, 'failed').catch((updateErr) =>
      console.error('Order Status Update Error:', updateErr)
    );
    return NextResponse.json({ error: 'Tidak dapat terhubung ke layanan pembayaran.' }, { status: 502 });
  }
}
