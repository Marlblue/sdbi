import type { Metadata } from 'next';
import Link from 'next/link';
import StickyHeader from '../../components/StickyHeader';
import Footer from '../../components/Footer';
import { getOrderById } from '../../lib/orders';
import { isPaymentExpired } from '../../lib/orderExpiry';

export const dynamic = 'force-dynamic';

// An order_id is only lightly random, and this page shows a (masked) buyer
// email. Keep it out of search indexes the same way /akses is.
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

const WHATSAPP_SUPPORT_HREF = `https://wa.me/6285211436032?text=${encodeURIComponent(
  'Halo, saya butuh bantuan terkait pesanan e-course saya.'
)}`;

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  if (local.length <= 2) return `${local[0] ?? ''}**@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(local.length - 2, 2))}@${domain}`;
}

function formatDeadline(iso: string | null): string | null {
  if (!iso) return null;
  return `${new Date(iso).toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  })} WIB`;
}

export default async function PesananPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;

  let order = null;
  try {
    order = await getOrderById(orderId);
  } catch (err) {
    console.error('Gagal mengambil data pesanan:', err);
  }

  // The payment window may have closed while the buyer was away, in which case
  // the resume link is dead even though the row still says "pending".
  const expired = order ? isPaymentExpired(order) : false;
  const canResume = Boolean(order?.status === 'pending' && order.snapRedirectUrl && !expired);
  const deadline = formatDeadline(order?.paymentExpiresAt ?? null);

  return (
    <>
      <StickyHeader />
      <main className="bg-white min-h-[70vh]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-40 pb-24">
          {!order ? (
            <div className="text-center">
              <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">
                Pesanan Tidak Ditemukan
              </h1>
              <p className="text-[#6B7280] mb-8">
                Nomor pesanan ini tidak terdaftar. Periksa kembali tautan yang Anda buka, atau
                hubungi kami jika Anda merasa ini keliru.
              </p>
              <Link
                href="/e-course"
                className="inline-block bg-[#0A1E3F] text-white font-bold rounded-xl px-6 py-3"
              >
                Lihat Semua E-Course
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-2">
                {order.status === 'paid'
                  ? 'Pembayaran Berhasil'
                  : order.status === 'failed'
                    ? 'Pembayaran Dibatalkan'
                    : expired
                      ? 'Waktu Pembayaran Habis'
                      : 'Selesaikan Pembayaran'}
              </h1>
              <p className="text-[#6B7280] mb-8">{order.courseTitle}</p>

              <dl className="bg-[#0A1E3F]/5 border border-[#0A1E3F]/10 rounded-2xl px-5 py-4 mb-8 text-sm">
                <div className="flex justify-between gap-4 py-1.5">
                  <dt className="text-[#6B7280]">Nomor Pesanan</dt>
                  <dd className="font-bold text-[#0A1E3F] text-right break-all">{order.orderId}</dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5">
                  <dt className="text-[#6B7280]">Total</dt>
                  <dd className="font-bold text-[#0A1E3F]">
                    Rp {order.amount.toLocaleString('id-ID')}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5">
                  <dt className="text-[#6B7280]">Email</dt>
                  <dd className="text-[#0A1E3F] text-right break-all">
                    {maskEmail(order.customerEmail)}
                  </dd>
                </div>
                {order.status === 'pending' && deadline && (
                  <div className="flex justify-between gap-4 py-1.5">
                    <dt className="text-[#6B7280]">Batas Waktu</dt>
                    <dd className="text-[#0A1E3F] text-right">{deadline}</dd>
                  </div>
                )}
              </dl>

              {order.status === 'paid' ? (
                <div className="text-center">
                  <p className="text-[#6B7280] mb-6">
                    Terima kasih. Link akses materi juga sudah kami kirim ke email Anda.
                  </p>
                  {order.accessToken && (
                    <Link
                      href={`/akses/${order.accessToken}`}
                      className="inline-block bg-[#F5821F] text-white font-bold rounded-xl px-8 py-4"
                    >
                      Buka Materi Sekarang
                    </Link>
                  )}
                </div>
              ) : order.status === 'failed' ? (
                <div className="text-center">
                  <p className="text-[#6B7280] mb-6">
                    Pembayaran untuk pesanan ini dibatalkan atau kedaluwarsa. Anda bisa memesan
                    ulang kapan saja — tidak ada biaya yang tertagih.
                  </p>
                  <Link
                    href={`/e-course/${order.slug}`}
                    className="inline-block bg-[#0A1E3F] text-white font-bold rounded-xl px-6 py-3"
                  >
                    Pesan Ulang
                  </Link>
                </div>
              ) : (
                <>
                  <p className="text-[#6B7280] mb-6">
                    {canResume
                      ? 'Pembayaran Anda belum kami terima. Klik tombol di bawah untuk membuka kembali halaman pembayaran — nomor virtual account yang sudah terbit tetap berlaku sampai batas waktu di atas.'
                      : expired
                        ? 'Batas waktu pembayaran untuk pesanan ini sudah lewat. Silakan buat pesanan baru — tidak ada biaya yang tertagih untuk pesanan ini.'
                        : /* No stored resume link: an order made before migration 0004,
                             or one whose redirect_url failed to save. The payment may
                             well still be valid, so don't claim it expired. */
                          'Pembayaran Anda belum kami terima. Kami tidak dapat membuka kembali halaman pembayaran untuk pesanan ini — jika Anda masih menyimpan nomor virtual account-nya, transfer tetap bisa dilakukan. Jika tidak, silakan buat pesanan baru.'}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    {canResume && (
                      <a
                        href={order.snapRedirectUrl ?? '#'}
                        className="flex-1 text-center bg-[#F5821F] text-white font-bold rounded-xl px-6 py-4"
                      >
                        Lanjutkan Pembayaran
                      </a>
                    )}
                    {/* Snap locks an order to the channel once its VA is issued, so
                        "change method" can only mean a fresh order — the abandoned
                        one expires on its own and the webhook marks it failed. */}
                    <Link
                      href={`/e-course/${order.slug}`}
                      className="flex-1 text-center border-2 border-[#0A1E3F] text-[#0A1E3F] font-bold rounded-xl px-6 py-4"
                    >
                      {canResume ? 'Ganti Metode Pembayaran' : 'Buat Pesanan Baru'}
                    </Link>
                  </div>
                  <p className="text-xs text-[#6B7280] mt-6 text-center">
                    Sudah membayar? Status akan diperbarui otomatis dalam beberapa menit. Muat ulang
                    halaman ini untuk memeriksa.
                  </p>
                </>
              )}

              <p className="text-sm text-[#6B7280] mt-10 text-center">
                Ada kendala?{' '}
                <a href={WHATSAPP_SUPPORT_HREF} className="text-[#F5821F] font-bold">
                  Hubungi kami via WhatsApp
                </a>
              </p>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
