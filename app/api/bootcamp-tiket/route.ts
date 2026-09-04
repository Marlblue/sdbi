import { NextRequest, NextResponse } from 'next/server';
import {
  getRegistrants,
  getRegistrantsFresh,
  issueTicketCodes,
  markTicketSent,
  type Registrant,
} from '../../lib/bootcampSheet';
import { buildTicketMessage } from '../../lib/bootcampTicketMessage';
import { normalizeWhatsappNumber, sendFonnteTo } from '../../lib/fonnte';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import { matchesSecret } from '../../lib/secretCompare';

/**
 * Panel penerbitan & pengiriman e-tiket, dipakai dari /admin/tiket-bootcamp.
 *
 * Pembayaran bootcamp diverifikasi manusia di spreadsheet, jadi tidak ada
 * webhook yang bisa memicu penerbitan tiket seperti pada e-course. Endpoint ini
 * yang menggantikannya: admin menandai lunas di sheet, lalu menekan tombol di
 * sini. Semua aksinya idempoten: kode yang sudah terbit tidak diacak ulang,
 * dan tiket yang sudah terkirim tidak dikirim dua kali.
 */

/**
 * Batas permintaan, dihitung sebelum kunci diperiksa.
 *
 * Tanpa ini kunci admin bisa ditebak tanpa batas, dan yang dijaga kunci itu
 * adalah tombol yang mem-blast WhatsApp ke seluruh peserta. Layar check-in
 * sudah memasang batas terluar yang sama persis untuk alasan ini; panel tiket
 * dan sertifikat sebelumnya tidak.
 *
 * Longgar karena panel ini menyegarkan dirinya sendiri tiap 4 detik (15 per
 * menit per tab) dan semua panitia keluar lewat satu IP WiFi yang sama, jadi
 * angkanya harus memuat belasan tab sekaligus. Buat penebak kunci, 240 percobaan
 * per menit tetap tidak ke mana-mana.
 */
const RATE_LIMIT = 240;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

/** Jeda antar pesan supaya Fonnte tidak menganggap blast ini spam. */
const SEND_DELAY_MS = 800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
}

/** QR-nya dikirim sebagai gambar, jadi peserta tetap punya tiketnya saat sinyal hotel mati. */
function qrImageUrl(code: string): string {
  return `${siteBase()}/api/tiket-qr/${code}`;
}

/**
 * Apakah NEXT_PUBLIC_SITE_URL bisa dijangkau server Fonnte.
 *
 * Fonnte mengunduh sendiri URL gambar dari servernya, jadi alamat yang cuma
 * hidup di jaringan kita (localhost saat `pnpm dev`, atau IP LAN) ditolak
 * dengan "url must public url", dan penolakan itu MEMBATALKAN SELURUH PESAN,
 * bukan hanya lampirannya. Lebih baik gambarnya sengaja tidak dikirim daripada
 * tiketnya tidak sampai sama sekali.
 */
function isPublicBase(base: string): boolean {
  try {
    const { hostname } = new URL(base);
    if (hostname === 'localhost' || hostname === '::1' || hostname.endsWith('.local')) return false;
    if (/^127\./.test(hostname) || /^10\./.test(hostname) || /^192\.168\./.test(hostname)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

interface SendOutcome {
  rowNumber: number;
  nama: string;
  target: string;
  ok: boolean;
  error?: string;
  /** Terkirim, tapi tidak persis seperti yang dimaksud, mis. tanpa gambar QR. */
  catatan?: string;
}

async function sendTicket(entry: Registrant): Promise<SendOutcome> {
  const base = { rowNumber: entry.rowNumber, nama: entry.nama };
  const target = normalizeWhatsappNumber(entry.whatsapp);

  if (!target) {
    return { ...base, target: entry.whatsapp, ok: false, error: 'Nomor WhatsApp tidak valid.' };
  }

  const message = buildTicketMessage(entry.nama, entry.kodeTiket);
  const media = isPublicBase(siteBase()) ? qrImageUrl(entry.kodeTiket) : undefined;
  const catatanLokal = media
    ? undefined
    : 'Terkirim tanpa gambar QR: NEXT_PUBLIC_SITE_URL masih alamat lokal, jadi tautan tiket di pesan ini juga belum bisa dibuka dari HP.';

  try {
    await sendFonnteTo(target, message, media);
    return { ...base, target, ok: true, catatan: catatanLokal };
  } catch (err) {
    const alasan = err instanceof Error ? err.message : String(err);

    // Gambarnya yang bermasalah (URL belum publik, endpoint QR sedang error),
    // bukan nomornya: kirim ulang tanpa lampiran supaya peserta tetap menerima
    // tautan tiketnya, karena halaman tiket sudah memuat QR yang sama.
    if (media) {
      try {
        await sendFonnteTo(target, message);
        return { ...base, target, ok: true, catatan: `Terkirim tanpa gambar QR (${alasan})` };
      } catch {
        // Jatuh ke laporan gagal di bawah dengan alasan aslinya.
      }
    }

    return { ...base, target, ok: false, error: alasan };
  }
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`bootcamp-tiket:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { ok: false, error: 'Terlalu banyak permintaan. Tunggu sebentar.' },
      { status: 429 }
    );
  }

  const expectedKey = process.env.BOOTCAMP_ADMIN_KEY;
  if (!expectedKey) {
    return NextResponse.json(
      { ok: false, error: 'BOOTCAMP_ADMIN_KEY belum dikonfigurasi di server.' },
      { status: 500 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Payload tidak valid.' }, { status: 400 });
  }

  if (!matchesSecret(typeof body.kunci === 'string' ? body.kunci : '', expectedKey)) {
    return NextResponse.json({ ok: false, error: 'Kunci admin salah.' }, { status: 401 });
  }

  const aksi = typeof body.aksi === 'string' ? body.aksi : '';

  try {
    switch (aksi) {
      case 'daftar': {
        return NextResponse.json({ ok: true, registrants: await getRegistrants() });
      }

      case 'terbitkan': {
        const { registrants, issued } = await issueTicketCodes();
        return NextResponse.json({ ok: true, issued, registrants });
      }

      // Poll dari panel yang menyegarkan dirinya sendiri. Bedanya dengan
      // 'daftar': dilayani dari snapshot bersama, jadi berapa pun tab admin
      // yang terbuka besok, spreadsheet tetap dibaca paling sering sekali per
      // beberapa detik. 'daftar' tetap membaca langsung, untuk saat admin
      // menekan Muat Ulang dan memang ingin yang paling mutakhir.
      case 'pantau': {
        return NextResponse.json({ ok: true, registrants: await getRegistrantsFresh() });
      }

      case 'kirim': {
        const rows = Array.isArray(body.baris)
          ? body.baris.filter((value): value is number => typeof value === 'number')
          : null;
        // Dinyalakan panel saat blast massal, yang datang ke sini sebagai
        // beberapa permintaan berisi sepotong antrean (lihat komentar ukuran
        // potongan di BootcampTicketAdmin). Panel yang menentukan siapa saja
        // yang diantre, tapi sheet dibaca ulang di tiap potongan, jadi bendera
        // ini yang memastikan peserta yang keburu tercatat menerima tiketnya
        // dari tab panitia lain tetap dilewati. Tanpanya, memecah blast
        // berarti melepas satu-satunya penjaga kiriman ganda yang masih hidup
        // saat dua panitia menekan tombolnya bersamaan.
        const hanyaBelumTerkirim = body.hanyaBelumTerkirim === true;

        const registrants = await getRegistrants();
        const antrean = registrants.filter((entry) => {
          if (!entry.paid || !entry.kodeTiket) return false;
          // Tanpa daftar baris eksplisit, yang dikirim hanya yang belum pernah
          // menerima tiketnya, sehingga menekan tombol dua kali tidak membanjiri peserta.
          if (!rows) return !entry.tiketTerkirim;
          if (!rows.includes(entry.rowNumber)) return false;
          // Baris yang ditunjuk satu per satu lewat "Kirim ulang" memang
          // dimaksudkan menembus penjagaan itu, jadi penyaringnya ikut bendera.
          return hanyaBelumTerkirim ? !entry.tiketTerkirim : true;
        });

        const hasil: SendOutcome[] = [];
        for (const entry of antrean) {
          const outcome = await sendTicket(entry);
          hasil.push(outcome);

          if (outcome.ok) {
            try {
              await markTicketSent(entry.rowNumber);
            } catch (err) {
              // Pesannya sudah sampai ke peserta; yang gagal cuma catatannya.
              // Dilaporkan apa adanya supaya admin tahu blast berikutnya bisa
              // mengirim ulang ke orang ini.
              console.error('Gagal menandai tiket terkirim:', err);
              outcome.error = 'Terkirim, tapi gagal dicatat di sheet.';
            }
          }

          if (entry !== antrean[antrean.length - 1]) await wait(SEND_DELAY_MS);
        }

        return NextResponse.json({
          ok: true,
          terkirim: hasil.filter((item) => item.ok).length,
          gagal: hasil.filter((item) => !item.ok).length,
          hasil,
          registrants: await getRegistrants(),
        });
      }

      default:
        return NextResponse.json({ ok: false, error: `Aksi "${aksi}" tidak dikenal.` }, { status: 400 });
    }
  } catch (err) {
    console.error('Panel tiket bootcamp gagal:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
