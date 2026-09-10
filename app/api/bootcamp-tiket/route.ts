import { NextRequest, NextResponse } from 'next/server';
import { issueTicketCodes, type Registrant } from '../../lib/bootcampSheet';
import { tanganiPanelBlast, type SendOutcome } from '../../lib/bootcampPanel';
import { buildTicketMessage } from '../../lib/bootcampTicketMessage';
import { normalizeWhatsappNumber, sendFonnteTo } from '../../lib/fonnte';
import { isPublicBase, siteBase } from '../../lib/siteUrl';

/**
 * Panel penerbitan & pengiriman e-tiket, dipakai dari /admin/tiket-bootcamp.
 *
 * Pembayaran bootcamp diverifikasi manusia di spreadsheet, jadi tidak ada
 * webhook yang bisa memicu penerbitan tiket seperti pada e-course. Endpoint ini
 * yang menggantikannya: admin menandai lunas di sheet, lalu menekan tombol di
 * sini. Semua aksinya idempoten: kode yang sudah terbit tidak diacak ulang, dan
 * tiket yang sudah terkirim tidak dikirim dua kali.
 *
 * Gerbang kunci, batas laju, dan loop kirimnya ada di bootcampPanel.ts, dipakai
 * bersama panel sertifikat. Yang tersisa di berkas ini cuma yang memang khas
 * tiket: lampiran QR-nya.
 */

/** QR-nya dikirim sebagai gambar, jadi peserta tetap punya tiketnya saat sinyal hotel mati. */
function qrImageUrl(code: string): string {
  return `${siteBase()}/api/tiket-qr/${code}`;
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

export async function POST(request: NextRequest): Promise<NextResponse> {
  return tanganiPanelBlast(request, {
    nama: 'tiket',
    jenis: 'tiket',
    terbitkan: () => issueTicketCodes(),
    aturanAntrean: () => ({
      // Tiket hanya untuk yang tercatat lunas DAN kodenya sudah terbit.
      punyaKode: (entry) => entry.paid && Boolean(entry.kodeTiket),
      sudahTerkirim: (entry) => Boolean(entry.tiketTerkirim),
      // Tidak ada syarat tambahan pada blast massal: syarat lunas di atas sudah
      // memuatnya, dan panel tiket tidak punya dasar yang bisa digeser panitia.
      layakMassal: () => true,
    }),
    kirimSatu: sendTicket,
  });
}
