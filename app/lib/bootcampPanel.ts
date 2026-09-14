import { NextRequest, NextResponse } from 'next/server';
import { bacaBaris, pilihAntreanBlast, type AturanAntrean } from './bootcampBlast';
import {
  bukaSesiBlast,
  getRegistrants,
  getRegistrantsFresh,
  type JenisBlast,
  type Registrant,
} from './bootcampSheet';
import { getClientIp, isRateLimited } from './rateLimit';
import { matchesSecret } from './secretCompare';

/**
 * Kerangka panel blast panitia, dipakai /api/bootcamp-tiket dan
 * /api/bootcamp-sertifikat.
 *
 * Kedua route itu sebelumnya kembar yang disalin: gerbang batas laju,
 * pemeriksaan kunci admin, switch aksi, loop kirim berjeda, penstempelan di
 * akhir, dan penyembunyian pesan error, semuanya sejajar baris per baris. Itu
 * bukan keluhan kerapian. Batas laju di layar check-in sudah lama ada dan tidak
 * pernah sampai ke kedua panel ini sampai jauh belakangan, jadi divergensinya
 * sudah pernah terjadi sekali, pada gerbang keamanan.
 *
 * Yang tersisa berbeda di masing-masing route tinggal yang memang beda
 * pekerjaan: apa yang diterbitkan, siapa yang berhak, dan bagaimana satu pesan
 * dikirim.
 */

/**
 * Batas permintaan, dihitung sebelum kunci diperiksa.
 *
 * Tanpa ini kunci admin bisa ditebak tanpa batas, dan yang dijaga kunci itu
 * adalah tombol yang mem-blast WhatsApp ke seluruh peserta.
 *
 * Longgar karena panel menyegarkan dirinya sendiri tiap 4 detik (15 per menit
 * per tab) dan semua panitia keluar lewat satu IP WiFi yang sama, jadi angkanya
 * harus memuat belasan tab sekaligus. Buat penebak kunci, 240 percobaan per
 * menit tetap tidak ke mana-mana.
 */
const RATE_LIMIT = 240;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

/** Jeda antar pesan supaya Fonnte tidak menganggap blast ini spam. */
const SEND_DELAY_MS = 800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface SendOutcome {
  rowNumber: number;
  nama: string;
  target: string;
  ok: boolean;
  error?: string;
  /** Terkirim, tapi tidak persis seperti yang dimaksud, mis. tanpa gambar QR. */
  catatan?: string;
}

export interface OpsiPanel {
  /** Ikut jadi kunci batas laju dan awalan pesan log. */
  nama: string;
  /** Kolom stempel yang ditulis panel ini. */
  jenis: JenisBlast;
  /** Aksi "terbitkan": memberi kode kepada yang berhak dan belum punya. */
  terbitkan(body: Record<string, unknown>): Promise<{ registrants: Registrant[]; issued: number }>;
  /** Siapa yang masuk antrean kirim. Lihat bootcampBlast.ts. */
  aturanAntrean(body: Record<string, unknown>): Omit<AturanAntrean<Registrant>, 'rows' | 'hanyaBelumTerkirim'>;
  /** Mengirim satu pesan. Idempotensi bukan urusannya; itu sudah dijaga antrean. */
  kirimSatu(entry: Registrant): Promise<SendOutcome>;
}

export async function tanganiPanelBlast(
  request: NextRequest,
  opsi: OpsiPanel
): Promise<NextResponse> {
  const ip = getClientIp(request);
  if (isRateLimited(`bootcamp-${opsi.nama}:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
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

  // Gerbang kunci di panel memanggil ini tanpa aksi apa pun, hanya untuk
  // memastikan kuncinya benar sebelum disimpan di browser panitia. Dijawab di
  // sini, sebelum menyentuh spreadsheet: yang ditanyakan cuma kunci, dan
  // 'daftar' akan membaca rentang penuh A1:BZ demi satu jawaban ya atau tidak.
  //
  // Mengikuti `periksaKunci` yang sudah lama ada di /api/bootcamp-checkin.
  // Tanpa ini, panel menyimpan apa pun yang diketik, lalu poll berikutnya
  // dijawab 401 dan kunci itu dibuang diam-diam: yang salah ketik kembali ke
  // layar gerbang tanpa satu kata pun soal apa yang terjadi.
  if (body.periksaKunci === true) {
    return NextResponse.json({ ok: true, status: 'kunci-ok' });
  }

  const aksi = typeof body.aksi === 'string' ? body.aksi : '';

  try {
    switch (aksi) {
      case 'daftar': {
        return NextResponse.json({ ok: true, registrants: await getRegistrants() });
      }

      // Poll dari panel yang menyegarkan dirinya sendiri. Bedanya dengan
      // 'daftar': dilayani dari snapshot bersama, jadi berapa pun tab admin yang
      // terbuka besok, spreadsheet tetap dibaca paling sering sekali per
      // beberapa detik. 'daftar' tetap membaca langsung, untuk saat admin
      // menekan Muat Ulang dan memang ingin yang paling mutakhir.
      case 'pantau': {
        return NextResponse.json({ ok: true, registrants: await getRegistrantsFresh() });
      }

      case 'terbitkan': {
        const { registrants, issued } = await opsi.terbitkan(body);
        return NextResponse.json({ ok: true, issued, registrants });
      }

      case 'kirim': {
        // Satu pembacaan sheet untuk memilih antrean DAN menstempel hasilnya.
        // Lihat bukaSesiBlast().
        const sesi = await bukaSesiBlast();
        const antrean = pilihAntreanBlast(sesi.registrants, {
          rows: bacaBaris(body.baris),
          hanyaBelumTerkirim: body.hanyaBelumTerkirim === true,
          ...opsi.aturanAntrean(body),
        });

        const hasil: SendOutcome[] = [];
        // Baris yang stempelnya ditulis sekali di akhir, bukan satu per satu di
        // dalam loop: penulisan per-baris versi lama ikut membaca ulang seluruh
        // sheet, dan pembacaan itulah yang menghabiskan kuota yang dipakai
        // bersama check-in di pintu.
        const terkirimBaris: number[] = [];

        for (const entry of antrean) {
          const outcome = await opsi.kirimSatu(entry);
          hasil.push(outcome);
          if (outcome.ok) terkirimBaris.push(entry.rowNumber);

          if (entry !== antrean[antrean.length - 1]) await wait(SEND_DELAY_MS);
        }

        try {
          const bergeser = new Set(await sesi.tandaiTerkirim(opsi.jenis, terkirimBaris));
          for (const outcome of hasil) {
            if (outcome.ok && bergeser.has(outcome.rowNumber)) {
              outcome.error =
                'Terkirim, tapi tidak dicatat: baris ini di sheet sudah berpindah ke peserta lain sejak dibaca. Muat ulang lalu periksa.';
            }
          }
        } catch (err) {
          // Pesannya sudah sampai ke peserta; yang gagal cuma catatannya. Karena
          // stempel sepotong ini ditulis sekaligus, yang gagal juga sepotong,
          // jadi keterangannya dipasang ke semua yang barusan terkirim supaya
          // admin tahu persis siapa yang bisa terkirim ulang di blast berikutnya.
          console.error(`Gagal menandai ${opsi.nama} terkirim:`, err);
          for (const outcome of hasil) {
            if (outcome.ok) outcome.error = 'Terkirim, tapi gagal dicatat di sheet.';
          }
        }

        return NextResponse.json({
          ok: true,
          terkirim: hasil.filter((item) => item.ok).length,
          gagal: hasil.filter((item) => !item.ok).length,
          hasil,
          registrants: sesi.registrants,
        });
      }

      default:
        return NextResponse.json({ ok: false, error: `Aksi "${aksi}" tidak dikenal.` }, { status: 400 });
    }
  } catch (err) {
    // Detailnya cuma ke log. Pesan error Google API memuat spreadsheet ID dan
    // client_email service account, dan menuliskannya ke balasan membuat satu
    // kunci admin yang bocor sekalian jadi peta infrastruktur.
    console.error(`Panel ${opsi.nama} bootcamp gagal:`, err);
    return NextResponse.json(
      { ok: false, error: 'Terjadi kesalahan di server. Cek log server untuk detailnya.' },
      { status: 500 }
    );
  }
}
