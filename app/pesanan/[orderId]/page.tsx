import type { Metadata } from 'next';
import Link from 'next/link';
import Footer from '../../components/Footer';
import { getOrderById } from '../../lib/orders';
import { halamanDibatasi } from '../../lib/pageRateLimit';
import { aksesDiakhiriRefund, isPaymentExpired, tombolAksesBolehTampil } from '../../lib/orderExpiry';
import { maskEmail, whatsappHref } from '../../lib/support';

export const dynamic = 'force-dynamic';

// order_id tidak terlalu acak, dan halaman ini menampilkan email pembeli (disamarkan),
// jadi dijauhkan dari indeks pencarian seperti /akses.
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

const WHATSAPP_SUPPORT_HREF = whatsappHref(
  'Halo, saya butuh bantuan terkait pesanan e-course saya.'
);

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

  // Dihitung sebelum Supabase disentuh: itulah gunanya. Lihat pageRateLimit.ts.
  if (await halamanDibatasi('pesanan')) {
    return (
      <>
        <main className="bg-white min-h-[70vh]">
          <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-40 pb-24 text-center">
            <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">
              Terlalu Banyak Permintaan
            </h1>
            <p className="text-[#6B7280] mb-8">
              Halaman ini dibuka terlalu sering dari jaringan Anda. Tunggu beberapa menit, lalu
              muat ulang. Pesanan Anda tidak terpengaruh.
            </p>
            <Link
              href={WHATSAPP_SUPPORT_HREF}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-[#0A1E3F] text-white font-bold rounded-xl px-6 py-3"
            >
              Hubungi Admin via WhatsApp
            </Link>
          </div>
        </main>
      </>
    );
  }

  let order = null;
  // Sama seperti /akses: gagal membaca bukan berarti nomor pesanannya tidak ada.
  let lookupFailed = false;
  try {
    order = await getOrderById(orderId);
  } catch (err) {
    console.error('Gagal mengambil data pesanan:', err);
    lookupFailed = true;
  }

  // Jendela bayar bisa sudah tutup saat pembeli kembali; tautan lanjutkannya mati walau
  // barisnya masih "pending".
  const expired = order ? isPaymentExpired(order) : false;
  const canResume = Boolean(order?.status === 'pending' && order.snapRedirectUrl && !expired);
  const deadline = formatDeadline(order?.paymentExpiresAt ?? null);
  const direfund = order ? aksesDiakhiriRefund(order) : false;
  // Lihat JENDELA_TOMBOL_AKSES_MS: nomor pesanan beredar jauh lebih luas
  // daripada token akses, jadi tombolnya tidak tampil selamanya.
  const tampilkanTombolAkses = order ? !direfund && tombolAksesBolehTampil(order) : false;

  return (
    <>
      <main className="bg-white min-h-[70vh]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-40 pb-24">
          {lookupFailed ? (
            <div className="text-center">
              <h1 className="text-2xl md:text-3xl font-bold text-[#0A1E3F] mb-4">
                Pesanan Belum Bisa Ditampilkan
              </h1>
              <p className="text-[#6B7280] mb-8">
                Kami sedang tidak bisa membaca data pesanan. Pesanan dan pembayaran Anda tidak
                terpengaruh. Silakan muat ulang halaman ini beberapa saat lagi.
              </p>
              <Link
                href={WHATSAPP_SUPPORT_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-[#0A1E3F] text-white font-bold rounded-xl px-6 py-3"
              >
                Hubungi Admin via WhatsApp
              </Link>
            </div>
          ) : !order ? (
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
                  ? direfund
                    ? 'Pembayaran Dikembalikan'
                    : 'Pembayaran Berhasil'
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
                    <dt className="text-[#6B7280]">Batas Waktu Pesanan</dt>
                    <dd className="text-[#0A1E3F] text-right">{deadline}</dd>
                  </div>
                )}
              </dl>

              {/* Tenggat di atas milik order. Tiap metode bayar punya yang lebih pendek:
                  kode QRIS dan sesi e-wallet mati jauh sebelumnya. */}
              {order.status === 'pending' && deadline && (
                <p className="text-xs text-[#6B7280] mb-6 -mt-2">
                  Ini batas waktu pesanan secara keseluruhan. Kode QRIS dan sesi e-wallet punya
                  masa berlaku yang jauh lebih pendek. Kalau sudah lewat, buat pesanan baru saja,
                  tidak ada biaya yang tertagih.
                </p>
              )}

              {order.status === 'paid' && direfund ? (
                <div className="text-center">
                  <p className="text-[#6B7280] mb-6">
                    Pembayaran untuk pesanan ini sudah dikembalikan, sehingga akses materinya
                    berakhir. Hubungi kami kalau menurut Anda ini keliru.
                  </p>
                  <Link
                    href={WHATSAPP_SUPPORT_HREF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block bg-[#0A1E3F] text-white font-bold rounded-xl px-6 py-3"
                  >
                    Hubungi Admin via WhatsApp
                  </Link>
                </div>
              ) : order.status === 'paid' ? (
                <div className="text-center">
                  <p className="text-[#6B7280] mb-6">
                    Terima kasih. Link akses materi juga sudah kami kirim ke email Anda.
                  </p>
                  {tampilkanTombolAkses && (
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
                    ulang kapan saja, tidak ada biaya yang tertagih.
                  </p>
                  {/* isi=ulang: form checkout boleh memulihkan data yang sudah diketik
                      pembeli untuk order ini. */}
                  <Link
                    href={`/e-course/${order.slug}?isi=ulang`}
                    className="inline-block bg-[#0A1E3F] text-white font-bold rounded-xl px-6 py-3"
                  >
                    Pesan Ulang
                  </Link>
                </div>
              ) : (
                <>
                  <p className="text-[#6B7280] mb-6">
                    {canResume
                      ? 'Pembayaran Anda belum kami terima. Klik tombol di bawah untuk membuka kembali halaman pembayaran dengan metode yang sudah Anda pilih.'
                      : expired
                        ? 'Batas waktu pembayaran untuk pesanan ini sudah lewat. Silakan buat pesanan baru, tidak ada biaya yang tertagih untuk pesanan ini.'
                        : /* No stored resume link: an order made before migration 0004,
                             or one whose redirect_url failed to save. The payment may
                             well still be valid, so don't claim it expired. */
                          'Pembayaran Anda belum kami terima. Kami tidak dapat membuka kembali halaman pembayaran untuk pesanan ini. Jika Anda masih menyimpan detail pembayarannya, pembayaran tetap bisa dilanjutkan. Jika tidak, silakan buat pesanan baru.'}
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
                    {/* Snap mengunci order ke satu metode setelah VA terbit, jadi "ganti
                        metode" berarti order baru; yang ditinggal kedaluwarsa sendiri. */}
                    <Link
                      href={`/e-course/${order.slug}?isi=ulang`}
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
