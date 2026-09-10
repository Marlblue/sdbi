import { NextRequest, NextResponse } from 'next/server';
import {
  isCertificateEligible,
  issueCertificates,
  type CertificateBasis,
  type Registrant,
} from '../../lib/bootcampSheet';
import { tanganiPanelBlast, type SendOutcome } from '../../lib/bootcampPanel';
import { buildCertificateMessage } from '../../lib/bootcampCertificateMessage';
import { normalizeWhatsappNumber, sendFonnteTo } from '../../lib/fonnte';
import { isPublicBase, siteBase } from '../../lib/siteUrl';

/**
 * Panel penerbitan & pengiriman e-sertifikat, dipakai dari /admin/sertifikat-bootcamp.
 *
 * Kembaran dari /api/bootcamp-tiket, dan sejak keduanya berbagi kerangka di
 * bootcampPanel.ts yang tersisa di sini cuma dua beda yang memang disengaja:
 *
 * 1. Siapa yang berhak ditentukan panitia lewat `dasar` ('hadir' = ada stempel
 *    check-in, 'lunas' = semua yang bayar), bukan dipatok di kode.
 * 2. Pesannya tidak membawa lampiran. Sertifikatnya sendiri adalah halaman yang
 *    dicetak peserta jadi PDF; mengirim gambarnya lewat Fonnte berarti merender
 *    kertas A4 di server, dan itu pekerjaan yang belum dibutuhkan siapa pun.
 */

/**
 * Isi pesan sertifikat PADA DASARNYA cuma satu tautan, jadi kalau
 * NEXT_PUBLIC_SITE_URL masih alamat lokal, yang diterima peserta adalah pesan
 * yang tidak bisa diapa-apakan. Tidak diblokir: panel ini memang dipakai
 * mencoba dari laptop dulu, tapi harus terbaca jelas di layar admin.
 */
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

export async function POST(request: NextRequest): Promise<NextResponse> {
  return tanganiPanelBlast(request, {
    nama: 'sertifikat',
    jenis: 'sertifikat',
    terbitkan: (body) => issueCertificates(readBasis(body.dasar)),
    aturanAntrean: (body) => ({
      // Punya nomor sertifikat adalah syarat mutlak: itu yang dikirim.
      punyaKode: (entry) => Boolean(entry.kodeSertifikat),
      sudahTerkirim: (entry) => Boolean(entry.sertifikatTerkirim),
      layakMassal: (entry) => isCertificateEligible(entry, readBasis(body.dasar)),
    }),
    kirimSatu: sendCertificate,
  });
}
