/**
 * Konversi pembelian e-course dikirim dari SERVER ke GA4 (Measurement Protocol)
 * dan Meta (Conversions API), tepat sekali, saat uangnya benar-benar diterima.
 *
 * Kenapa dari server. Browser tidak pernah melihat momen lunas untuk sebagian
 * besar pembeli: yang memilih VA diarahkan ke /pesanan (sengaja tanpa GTM,
 * lihat pelacak.ts) lalu mentransfer berjam-jam kemudian dari aplikasi bank.
 * Satu-satunya yang tahu adalah webhook Midtrans dan sapuan rekonsiliasi,
 * keduanya bertemu di tandaiLunasLaluKirim(). Dulu tidak ada event pembelian
 * sama sekali, jadi optimasi iklan e-course berjalan tanpa data pembelian.
 *
 * Pilihan yang ditolak: event browser di callback onSuccess Snap. Callback itu
 * hanya jalan untuk pembayaran instan, langsung disusul pemuatan ulang halaman
 * yang bisa memotong kiriman tag, dan URL `?status=berhasil` bisa dibuka siapa
 * saja tanpa membeli.
 *
 * Sengaja tidak pernah melempar dan tidak pernah ditunggu jalur uang: konversi
 * yang gagal terkirim adalah angka iklan yang hilang, bukan pembeli yang tidak
 * menerima kelasnya.
 *
 * Pembentuk payload murni dan diuji; pengirimnya menerima env dan fetch sebagai
 * parameter supaya ikut bisa diuji tanpa jaringan.
 */
import crypto from 'node:crypto';
// Ekstensi .ts, alasan yang sama seperti di sheetWebhook.ts.
import { nilaiFbc, type AtribusiOrder } from './atribusi.ts';

/** Ruas order yang dibaca pengiriman konversi. */
export interface OrderKonversi {
  orderId: string;
  slug: string;
  courseTitle: string;
  amount: number;
  customerEmail: string;
  customerPhone: string;
  atribusi: AtribusiOrder | null;
}

/**
 * Versi Graph API. Meta mempensiunkan versi kira-kira dua tahun setelah terbit,
 * dan versi yang pensiun membuat setiap kiriman ditolak. Periksa
 * developers.facebook.com/docs/graph-api/changelog saat memeriksa log.
 */
export const META_GRAPH_VERSION = 'v23.0';

const TIMEOUT_MS = 10 * 1000;

/** SHA-256 heksadesimal, bentuk yang diminta Meta untuk data pribadi. */
export function hashSha256(nilai: string): string {
  return crypto.createHash('sha256').update(nilai).digest('hex');
}

/**
 * Nomor untuk kolom `ph` Meta: hanya digit, dengan kode negara. Checkout hanya
 * menerima nomor Indonesia (0.., 62.., +62..), jadi awalan 0 berarti 62.
 */
export function teleponUntukMeta(telepon: string): string | null {
  const digits = telepon.replace(/\D/g, '');
  if (!digits) return null;
  return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
}

/**
 * client_id cadangan untuk pembeli yang cookie `_ga`-nya tidak tertangkap
 * (pemblokir iklan, order dari sebelum atribusi ada). GA4 tetap mencatat
 * pembeliannya, hanya tanpa sambungan ke sesi kunjungan. Diturunkan dari order
 * id supaya tetap sama kalau kiriman yang sama pernah diulang.
 */
function clientIdCadangan(orderId: string): string {
  const hex = hashSha256(orderId);
  return `${parseInt(hex.slice(0, 8), 16)}.${parseInt(hex.slice(8, 16), 16)}`;
}

/**
 * Body GA4 Measurement Protocol untuk event `purchase`.
 * Tidak memuat email atau nomor apa pun: GA4 melarang data pribadi di sini.
 */
export function payloadGa4Pembelian(order: OrderKonversi) {
  return {
    client_id: order.atribusi?.gaClientId ?? clientIdCadangan(order.orderId),
    events: [
      {
        name: 'purchase',
        params: {
          transaction_id: order.orderId,
          value: order.amount,
          currency: 'IDR',
          items: [
            { item_id: order.slug, item_name: order.courseTitle, price: order.amount, quantity: 1 },
          ],
        },
      },
    ],
  };
}

/**
 * Body Meta Conversions API untuk event `Purchase`.
 *
 * `event_id` memakai order id: kalau suatu saat Pixel di browser juga
 * mengirim Purchase, ia harus memakai order id yang sama supaya Meta
 * menghitungnya sekali. `action_source` hanya "website" kalau user agent
 * pembelinya ada, karena Meta menolak event website tanpa user agent.
 */
export function payloadMetaPembelian(
  order: OrderKonversi,
  opsi: { sekarangMs: number; urlSitus: string; kodeTes?: string }
) {
  const a = order.atribusi ?? {};
  const telepon = teleponUntukMeta(order.customerPhone);
  const fbc = nilaiFbc(a);

  return {
    data: [
      {
        event_name: 'Purchase',
        event_time: Math.floor(opsi.sekarangMs / 1000),
        event_id: order.orderId,
        action_source: a.userAgent ? 'website' : 'other',
        event_source_url: `${opsi.urlSitus}/e-course/${order.slug}`,
        user_data: {
          em: [hashSha256(order.customerEmail.trim().toLowerCase())],
          ...(telepon ? { ph: [hashSha256(telepon)] } : {}),
          ...(a.fbp ? { fbp: a.fbp } : {}),
          ...(fbc ? { fbc } : {}),
          ...(a.ip ? { client_ip_address: a.ip } : {}),
          ...(a.userAgent ? { client_user_agent: a.userAgent } : {}),
        },
        custom_data: {
          currency: 'IDR',
          value: order.amount,
          order_id: order.orderId,
          content_ids: [order.slug],
          content_name: order.courseTitle,
          content_type: 'product',
        },
      },
    ],
    ...(opsi.kodeTes ? { test_event_code: opsi.kodeTes } : {}),
  };
}

/**
 * Env yang dibaca: GA4_MEASUREMENT_ID, GA4_API_SECRET, META_PIXEL_ID,
 * META_CAPI_TOKEN, dan META_TEST_EVENT_CODE. Bertipe peta bebas supaya
 * `process.env` bisa diteruskan apa adanya.
 */
export type EnvKonversi = Readonly<Record<string, string | undefined>>;

export type HasilKirim = 'terkirim' | 'tidak-dikonfigurasi' | 'gagal';

/**
 * Mengirim konversi ke setiap tujuan yang env-nya terisi. Tujuan yang env-nya
 * kosong dilewati tanpa suara, supaya fitur ini bisa dinyalakan satu per satu.
 * Tidak pernah melempar.
 */
export async function kirimKonversiPembelian(
  order: OrderKonversi,
  opsi: {
    env: EnvKonversi;
    urlSitus: string;
    fetchFn?: typeof fetch;
    sekarangMs?: number;
    log?: (pesan: string, err?: unknown) => void;
  }
): Promise<{ ga4: HasilKirim; meta: HasilKirim }> {
  const { env, urlSitus } = opsi;
  const fetchFn = opsi.fetchFn ?? fetch;
  const log = opsi.log ?? ((pesan, err) => console.error(pesan, err ?? ''));

  const kirim = async (tujuan: string, url: string, body: unknown): Promise<HasilKirim> => {
    try {
      const res = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        // Isi balasan Meta menyebut ruas yang ditolak. Dipotong karena ini log.
        const isi = (await res.text().catch(() => '')).slice(0, 300);
        log(`Konversi ${tujuan} untuk order ${order.orderId} ditolak (${res.status}): ${isi}`);
        return 'gagal';
      }
      return 'terkirim';
    } catch (err) {
      log(`Konversi ${tujuan} untuk order ${order.orderId} tidak terkirim:`, err);
      return 'gagal';
    }
  };

  const ga4 =
    env.GA4_MEASUREMENT_ID && env.GA4_API_SECRET
      ? kirim(
          'GA4',
          `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(env.GA4_MEASUREMENT_ID)}&api_secret=${encodeURIComponent(env.GA4_API_SECRET)}`,
          payloadGa4Pembelian(order)
        )
      : Promise.resolve<HasilKirim>('tidak-dikonfigurasi');

  const meta =
    env.META_PIXEL_ID && env.META_CAPI_TOKEN
      ? kirim(
          'Meta',
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(env.META_PIXEL_ID)}/events?access_token=${encodeURIComponent(env.META_CAPI_TOKEN)}`,
          payloadMetaPembelian(order, {
            sekarangMs: opsi.sekarangMs ?? Date.now(),
            urlSitus,
            kodeTes: env.META_TEST_EVENT_CODE,
          })
        )
      : Promise.resolve<HasilKirim>('tidak-dikonfigurasi');

  const [hasilGa4, hasilMeta] = await Promise.all([ga4, meta]);
  return { ga4: hasilGa4, meta: hasilMeta };
}
