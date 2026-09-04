import { NextRequest, NextResponse } from 'next/server';
import {
  getRegistrants,
  getRegistrantsFresh,
  isCertificateEligible,
  issueCertificates,
  markCertificateSent,
  type CertificateBasis,
  type Registrant,
} from '../../lib/bootcampSheet';
import { buildCertificateMessage } from '../../lib/bootcampCertificateMessage';
import { normalizeWhatsappNumber, sendFonnteTo } from '../../lib/fonnte';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';
import { matchesSecret } from '../../lib/secretCompare';

/**
 * Panel penerbitan & pengiriman e-sertifikat, dipakai dari /admin/sertifikat-bootcamp.
 *
 * Kembaran dari /api/bootcamp-tiket, dengan dua beda yang disengaja:
 *
 * 1. Siapa yang berhak ditentukan panitia lewat `dasar` ('hadir' = ada stempel
 *    check-in, 'lunas' = semua yang bayar), bukan dipatok di kode.
 * 2. Pesannya tidak membawa lampiran. Sertifikatnya sendiri adalah halaman yang
 *    dicetak peserta jadi PDF; mengirim gambarnya lewat Fonnte berarti merender
 *    kertas A4 di server, dan itu pekerjaan yang belum dibutuhkan siapa pun.
 */

/** Batas permintaan sebelum kunci diperiksa. Alasan dan angkanya sama seperti panel tiket. */
const RATE_LIMIT = 240;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

/** Jeda antar pesan supaya Fonnte tidak menganggap blast ini spam. */
const SEND_DELAY_MS = 800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
}

/**
 * Apakah tautan di dalam pesan bisa dibuka dari HP peserta.
 *
 * Isi pesan sertifikat PADA DASARNYA cuma satu tautan, jadi kalau
 * NEXT_PUBLIC_SITE_URL masih alamat lokal, yang diterima peserta adalah pesan
 * yang tidak bisa diapa-apakan. Tidak diblokir: panel ini memang dipakai
 * mencoba dari laptop dulu, tapi harus terbaca jelas di layar admin.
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
  /** Terkirim, tapi tidak persis seperti yang dimaksud, mis. tautannya masih lokal. */
  catatan?: string;
}

async function sendCertificate(entry: Registrant): Promise<SendOutcome> {
  const base = { rowNumber: entry.rowNumber, nama: entry.nama };
  const target = normalizeWhatsappNumber(entry.whatsapp);

  if (!target) {
    return { ...base, target: entry.whatsapp, ok: false, error: 'Nomor WhatsApp tidak valid.' };
  }

  const message = buildCertificateMessage(entry.nama, entry.nomorSertifikat, entry.kodeSertifikat);
  const catatan = isPublicBase(siteBase())
    ? undefined
    : 'Terkirim, tapi tautan sertifikat di dalamnya masih alamat lokal, belum bisa dibuka dari HP peserta.';

  try {
    await sendFonnteTo(target, message);
    return { ...base, target, ok: true, catatan };
  } catch (err) {
    return { ...base, target, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function readBasis(value: unknown): CertificateBasis {
  return value === 'lunas' ? 'lunas' : 'hadir';
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`bootcamp-sertifikat:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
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
  const dasar = readBasis(body.dasar);

  try {
    switch (aksi) {
      case 'daftar': {
        return NextResponse.json({ ok: true, registrants: await getRegistrants() });
      }

      // Poll dari panel yang menyegarkan dirinya sendiri, dilayani dari
      // snapshot bersama yang sama dengan panel tiket dan layar pintu.
      case 'pantau': {
        return NextResponse.json({ ok: true, registrants: await getRegistrantsFresh() });
      }

      case 'terbitkan': {
        const { registrants, issued } = await issueCertificates(dasar);
        return NextResponse.json({ ok: true, issued, registrants });
      }

      case 'kirim': {
        const rows = Array.isArray(body.baris)
          ? body.baris.filter((value): value is number => typeof value === 'number')
          : null;
        // Alasan dan perilakunya sama persis dengan panel tiket: blast massal
        // datang terpecah jadi beberapa permintaan, dan bendera ini yang
        // menjaga potongan-potongan itu tetap melewati peserta yang sudah
        // tercatat menerima sertifikatnya.
        const hanyaBelumTerkirim = body.hanyaBelumTerkirim === true;

        const registrants = await getRegistrants();
        const antrean = registrants.filter((entry) => {
          // Punya nomor sertifikat adalah syarat mutlak: itu yang dikirim.
          if (!entry.kodeSertifikat) return false;
          // Baris yang ditunjuk satu per satu tidak diuji ulang kelayakannya:
          // kode sertifikatnya sendiri sudah bukti panitia pernah memutuskan
          // orang ini berhak, dan dasar di panel bisa saja sudah digeser sejak
          // sertifikat itu terbit.
          if (rows) {
            if (!rows.includes(entry.rowNumber)) return false;
            return hanyaBelumTerkirim ? !entry.sertifikatTerkirim : true;
          }
          // Tanpa daftar baris eksplisit, yang dikirim hanya yang masih berhak
          // menurut dasar terpilih DAN belum pernah menerimanya, sehingga menekan
          // tombol dua kali tidak membanjiri peserta.
          return isCertificateEligible(entry, dasar) && !entry.sertifikatTerkirim;
        });

        const hasil: SendOutcome[] = [];
        for (const entry of antrean) {
          const outcome = await sendCertificate(entry);
          hasil.push(outcome);

          if (outcome.ok) {
            try {
              await markCertificateSent(entry.rowNumber);
            } catch (err) {
              // Pesannya sudah sampai ke peserta; yang gagal cuma catatannya.
              // Dilaporkan apa adanya supaya admin tahu blast berikutnya bisa
              // mengirim ulang ke orang ini.
              console.error('Gagal menandai sertifikat terkirim:', err);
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
    console.error('Panel sertifikat bootcamp gagal:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
