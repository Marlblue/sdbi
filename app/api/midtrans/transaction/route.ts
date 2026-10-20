import { NextRequest, NextResponse } from 'next/server';
import { getCourseBySlug } from '../../../lib/courses';
import { attachSnapPaymentDetails, createOrder, updateOrderStatus } from '../../../lib/orders';
import { getClientIp, isRateLimited } from '../../../lib/rateLimit';
import { buildOrderId } from '../../../lib/orderId';
import { buildPaymentWindow } from '../../../lib/paymentWindow';
import { siteBaseAtauBawaan } from '../../../lib/siteUrl';
import { isEmail, readField } from '../../../lib/formInput';
import { midtransAuthHeader, SNAP_API_URL } from '../../../lib/midtransApi';

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

// Bawaan Midtrans 24 jam tapi tenggat persisnya tidak pernah dikirim balik, padahal
// /pesanan/[orderId] menampilkannya. Jadi ditetapkan sendiri dan nilai yang sama disimpan.
//
// Sengaja longgar. Ini jendela ORDER, bukan metode bayar. Memendekkannya tidak
// menghemat apa pun (order yang tak dibayar ditandai gagal sendiri, dan Midtrans menagih
// transaksi lunas, bukan pending), tapi merugikan pembeli transfer bank: memilih VA tengah
// malam lalu transfer pagi itu cara wajar membeli kelas Rp449.000.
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

  let body: { slug?: unknown; name?: unknown; email?: unknown; phone?: unknown };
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

  // Harga dan nama diambil di server dari slug, supaya klien tidak bisa mengubah nominalnya.
  const orderId = buildOrderId(course.slug);

  // Ditetapkan sebelum memanggil Snap, supaya tenggat yang disimpan sama dengan yang
  // dihitung Midtrans.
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

    // Tidak wajib berhasil: checkout-nya sudah sukses, dan gagal simpan di sini cuma
    // menghilangkan tautan lanjutkan di /pesanan/[orderId].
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
