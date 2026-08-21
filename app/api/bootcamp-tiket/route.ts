import { NextRequest, NextResponse } from 'next/server';
import { BOOTCAMP_EVENT } from '../../lib/bootcampEvent';
import {
  getRegistrants,
  issueTicketCodes,
  markTicketSent,
  type Registrant,
} from '../../lib/bootcampSheet';
import { ticketUrl } from '../../lib/bootcampTicket';
import { normalizeWhatsappNumber, sendFonnteTo } from '../../lib/fonnte';
import { matchesSecret } from '../../lib/secretCompare';

/**
 * Panel penerbitan & pengiriman e-tiket, dipakai dari /admin/tiket-bootcamp.
 *
 * Pembayaran bootcamp diverifikasi manusia di spreadsheet, jadi tidak ada
 * webhook yang bisa memicu penerbitan tiket seperti pada e-course. Endpoint ini
 * yang menggantikannya: admin menandai lunas di sheet, lalu menekan tombol di
 * sini. Semua aksinya idempoten — kode yang sudah terbit tidak diacak ulang,
 * dan tiket yang sudah terkirim tidak dikirim dua kali.
 */

/** Jeda antar pesan supaya Fonnte tidak menganggap blast ini spam. */
const SEND_DELAY_MS = 800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * `preview` menandai pesan uji coba.
 *
 * Kirim Tes sengaja memakai tiket peserta ASLI, bukan nama karangan: kode
 * karangan tidak ada di sheet, jadi tautannya mati dan tesnya tidak membuktikan
 * apa pun. Konsekuensinya pesan itu menyebut nama orang lain — dan tanpa
 * penanda ini, penerimanya wajar mengira tiket itu salah kirim, atau justru
 * meneruskannya ke orang yang namanya tercantum.
 */
function buildTicketMessage(nama: string, code: string, preview = false): string {
  return (
    (preview
      ? `⚠️ *INI PESAN UJI COBA* — bukan tiket Anda.\n` +
        `Isinya sengaja memakai data peserta asli agar tampilannya bisa dicek apa adanya. ` +
        `Mohon jangan diteruskan ke siapa pun.\n\n──────────\n\n`
      : '') +
    `Halo ${nama}, terima kasih! 🎉\n\n` +
    `Pembayaran Anda untuk *${BOOTCAMP_EVENT.title}* sudah kami terima dan seat Anda resmi aman.\n\n` +
    `*E-TIKET ANDA*\n` +
    `Kode: ${code}\n` +
    `${ticketUrl(code)}\n\n` +
    `📅 ${BOOTCAMP_EVENT.dayName}, ${BOOTCAMP_EVENT.date}\n` +
    `⏰ ${BOOTCAMP_EVENT.time}\n` +
    `📍 ${BOOTCAMP_EVENT.location}\n` +
    `${BOOTCAMP_EVENT.address}\n\n` +
    `Tunjukkan QR di atas ke panitia saat registrasi. Satu QR hanya berlaku untuk *satu kali check-in*, ` +
    `jadi mohon tidak membagikan tiket ini ke orang lain.\n\n` +
    `Sampai jumpa di lokasi 🙌\n` +
    `Sekolah Digital Bisnis Indonesia`
  );
}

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
 * hidup di jaringan kita — localhost saat `pnpm dev`, atau IP LAN — ditolak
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
  /** Terkirim, tapi tidak persis seperti yang dimaksud — mis. tanpa gambar QR. */
  catatan?: string;
}

async function sendTicket(entry: Registrant, overrideTarget?: string): Promise<SendOutcome> {
  const base = { rowNumber: entry.rowNumber, nama: entry.nama };
  const target = normalizeWhatsappNumber(overrideTarget ?? entry.whatsapp);

  if (!target) {
    return { ...base, target: overrideTarget ?? entry.whatsapp, ok: false, error: 'Nomor WhatsApp tidak valid.' };
  }

  // Nomor tujuan yang bukan milik peserta itu sendiri = ini pengiriman uji coba.
  const message = buildTicketMessage(entry.nama, entry.kodeTiket, Boolean(overrideTarget));
  const media = isPublicBase(siteBase()) ? qrImageUrl(entry.kodeTiket) : undefined;
  const catatanLokal = media
    ? undefined
    : 'Terkirim tanpa gambar QR — NEXT_PUBLIC_SITE_URL masih alamat lokal, jadi tautan tiket di pesan ini juga belum bisa dibuka dari HP.';

  try {
    await sendFonnteTo(target, message, media);
    return { ...base, target, ok: true, catatan: catatanLokal };
  } catch (err) {
    const alasan = err instanceof Error ? err.message : String(err);

    // Gambarnya yang bermasalah (URL belum publik, endpoint QR sedang error),
    // bukan nomornya: kirim ulang tanpa lampiran supaya peserta tetap menerima
    // tautan tiketnya — halaman tiket sudah memuat QR yang sama.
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

      case 'kirim-tes': {
        const nomor = typeof body.nomorTes === 'string' ? body.nomorTes : '';
        if (!normalizeWhatsappNumber(nomor)) {
          return NextResponse.json(
            { ok: false, error: 'Nomor tes tidak valid. Contoh: 08123456789.' },
            { status: 400 }
          );
        }

        const registrants = await getRegistrants();
        const sample = registrants.find((entry) => entry.paid && entry.kodeTiket);
        if (!sample) {
          return NextResponse.json(
            { ok: false, error: 'Belum ada tiket yang bisa dijadikan contoh. Terbitkan kode tiket dulu.' },
            { status: 400 }
          );
        }

        // Sengaja TIDAK menandai "Tiket Terkirim": yang menerima ini Anda, bukan
        // pesertanya, jadi tiket asli milik peserta itu harus tetap terhitung
        // belum dikirim dan ikut terkirim pada blast berikutnya.
        const outcome = await sendTicket(sample, nomor);
        return NextResponse.json({ ok: outcome.ok, hasil: [outcome], registrants });
      }

      case 'kirim': {
        const rows = Array.isArray(body.baris)
          ? body.baris.filter((value): value is number => typeof value === 'number')
          : null;

        const registrants = await getRegistrants();
        const antrean = registrants.filter((entry) => {
          if (!entry.paid || !entry.kodeTiket) return false;
          // Tanpa daftar baris eksplisit, yang dikirim hanya yang belum pernah
          // menerima tiketnya — menekan tombol dua kali tidak membanjiri peserta.
          return rows ? rows.includes(entry.rowNumber) : !entry.tiketTerkirim;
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
