import { NextRequest, NextResponse } from 'next/server';
import { getCourseBySlug, hadiahBootcampTersedia } from '../../lib/courses';
import { folderDriveKelas } from '../../lib/courseDrive';
import { normalizeCertificateCode } from '../../lib/bootcampCertificate';
import { normalizeEmpatDigit } from '../../lib/bootcampKlaim';
import { catatGagal, lupakan, terkunci } from '../../lib/klaimPercobaan';
import { claimGift, getRegistrantByCertificateCode, type Registrant } from '../../lib/bootcampSheet';
import { grantDriveAccess } from '../../lib/googleDrive';
import { sendFonnteMessage } from '../../lib/fonnte';
import { isEmail, oneLine } from '../../lib/formInput';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';

/**
 * Menukarkan satu hadiah bootcamp dengan nomor sertifikat.
 *
 * Penukaran memakai jalur pengiriman yang sama dengan pembeli: akses Drive
 * diberikan per-email lewat grantDriveAccess(), bukan tautan "siapa pun yang
 * punya link". Kelas-kelas ini juga dijual, jadi satu tautan terbuka akan
 * beredar dan menggugurkan produknya.
 *
 * Sheet pendaftar bootcamp tidak punya kolom email sama sekali, jadi email
 * ditanyakan di sini. Itu bukan sekadar keperluan teknis: emailnya sekalian
 * mengisi kolom yang selama ini kosong.
 *
 * Seluruh keputusan sah/tidaknya penukaran ada di claimGift(), bukan di sini:
 * ini baca-lalu-tulis di atas spreadsheet tanpa transaksi, jadi pemeriksaan dan
 * pencatatannya harus duduk di dalam satu antrean yang sama. Route ini tinggal
 * menerjemahkan hasilnya jadi pesan, lalu memberi akses Drive.
 */

const RATE_LIMIT = 8;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Kabar ke nomor admin saat yang menukarkan TIDAK tercatat lunas di sheet.
 *
 * Sengaja tidak menolak penukarannya. Sertifikatnya sudah terbit dan sudah ada
 * di tangan orangnya, sheet-nya tidak lagi dipantau setiap hari seperti saat
 * hari-H, dan sel status itu diisi tangan dengan kalimat bebas. Menolak di sini
 * berarti sesekali menahan hak peserta yang benar-benar membayar, sementara
 * yang bisa membetulkannya tidak sedang melihat. Jadi haknya tetap diberikan
 * dan yang dikirim adalah kabarnya, ke tempat yang memang dibaca manusia.
 *
 * Ini juga satu-satunya yang tersisa dari rantai lama: kode sertifikat pernah
 * bisa terbit untuk baris bertulis "belum lunas", karena isPaidValue membaca
 * kalimat negatif itu sebagai sudah bayar. Penyaringnya sudah diperbaiki, tapi
 * nomor yang terlanjur terbit tetap ada di tangan orangnya.
 */
function pesanKlaimBelumLunas(entry: Registrant, judul: string, email: string): string {
  const f = (nilai: string) => oneLine(nilai) || '-';
  return (
    `*Klaim Hadiah dari Peserta Belum Lunas*\n\n` +
    `Nama: ${f(entry.nama)}\n` +
    `WhatsApp: ${f(entry.whatsapp)}\n` +
    `Nomor Sertifikat: ${f(entry.nomorSertifikat)}\n` +
    `Status di sheet: ${f(entry.statusPembayaran)}\n` +
    `Kelas diambil: ${f(judul)}\n` +
    `Email tujuan: ${f(email)}\n\n` +
    `Aksesnya SUDAH diberikan. Periksa barisnya di sheet; kalau memang belum bayar, ` +
    `cabut akses Drive untuk email di atas.`
  );
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`bootcamp-klaim:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return bad('Terlalu banyak percobaan. Coba lagi beberapa menit lagi.', 429);
  }

  let body: { kode?: unknown; email?: unknown; slug?: unknown; wa?: unknown };
  try {
    body = await request.json();
  } catch {
    return bad('Permintaan tidak terbaca.');
  }

  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const course = getCourseBySlug(slug);
  const folder = folderDriveKelas(slug);
  if (!course || !course.bootcampGift || !folder) {
    return bad('Kelas ini tidak termasuk hadiah bootcamp.');
  }

  // Dijawab terpisah dari "bukan hadiah" di atas: peserta yang datang terlambat
  // harus tahu jendelanya sudah tutup, bukan disangka salah kelas. Gerbangnya
  // di sini, bukan cuma di formulir, karena halaman kelas dirender statis dan
  // tetap ada di tab dan cache browser setelah formulirnya hilang.
  if (!hadiahBootcampTersedia(course)) {
    return bad(
      'Masa penukaran hadiah bootcamp sudah ditutup. Hubungi panitia lewat WhatsApp kalau Anda belum sempat menukarkannya.',
      403
    );
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!isEmail(email)) {
    return bad('Masukkan alamat email yang benar.');
  }

  const kode = normalizeCertificateCode(typeof body.kode === 'string' ? body.kode : '');
  if (!kode) {
    return bad('Nomor sertifikat tidak dikenali. Salin ulang dari pesan WhatsApp panitia.');
  }

  const empatDigit = normalizeEmpatDigit(body.wa);
  if (!empatDigit) {
    return bad('Masukkan empat digit terakhir nomor WhatsApp yang Anda daftarkan.');
  }

  // Diperiksa SEBELUM claimGift, bukan sesudah: penukaran membaca seluruh sheet
  // sungguhan, jadi kode yang sedang dihujani tebakan tidak boleh menagih satu
  // pembacaan Sheets per tebakan. Batas laju di atas berkunci IP, dan itu habis
  // dilewati cukup dengan berganti alamat. Lihat klaimPercobaan.ts.
  const pesanDijeda =
    'Terlalu banyak percobaan untuk nomor sertifikat ini. Penukarannya dijeda sementara. ' +
    'Coba lagi nanti, atau hubungi panitia lewat WhatsApp.';
  if (terkunci(kode)) {
    return bad(pesanDijeda, 429);
  }

  let hasil;
  try {
    // Kode yang tidak ada di snapshot dijawab tanpa masuk antrean. claimGift
    // membaca rentang penuh sheet sungguhan, dan kode berformat sah gampang
    // dikarang: tanpa saringan ini setiap kode karangan menagih satu pembacaan
    // dari kuota yang dipakai bersama check-in di pintu. Snapshot boleh basi
    // beberapa detik, dan itu tidak berarti apa-apa di sini: sertifikat sudah
    // terbit berhari-hari sebelum hadiahnya ditukarkan.
    if (!(await getRegistrantByCertificateCode(kode))) {
      return bad('Nomor sertifikat ini tidak ditemukan. Pastikan memakai tautan terbaru dari panitia.');
    }
    hasil = await claimGift({ kode, email, empatDigit, slug: course.slug, dijeda: () => terkunci(kode) });
  } catch (err) {
    // Sheet tak terbaca bukan berarti kodenya salah, dan itu dua pesan yang sangat
    // berbeda buat peserta yang sedang menunggu haknya.
    console.error('Gagal memproses klaim hadiah bootcamp:', err);
    return bad('Data peserta sedang tidak bisa dibaca. Coba lagi beberapa saat lagi.', 503);
  }

  if (hasil.status === 'dijeda') {
    return bad(pesanDijeda, 429);
  }
  if (hasil.status === 'tidak-ditemukan') {
    return bad('Nomor sertifikat ini tidak ditemukan. Pastikan memakai tautan terbaru dari panitia.');
  }
  if (hasil.status === 'wa-tidak-cocok') {
    // HANYA di sini hitungannya naik, bukan di setiap penukaran yang gagal.
    // Ada tiga kelas hadiah, jadi satu peserta yang sah memang memanggil route
    // ini tiga kali dengan kode yang sama, dan email salah ketik atau kelas yang
    // sudah pernah ditukarkan bukan tebakan terhadap siapa pun.
    catatGagal(kode);
    // Sengaja tidak menyebut nomor mana pun, bahkan sebagian. Yang bertanya
    // belum tentu peserta, dan halaman ini bisa dibuka siapa saja.
    return bad(
      'Empat digit terakhir nomor WhatsApp tidak cocok dengan data pendaftaran nomor sertifikat ini. ' +
        'Pakai nomor yang Anda isi saat mendaftar bootcamp.',
      403
    );
  }
  // Lolos dari cabang di atas berarti empat digitnya cocok, jadi yang mengetik
  // memang pemiliknya. Salah ketik sebelumnya tidak boleh ikut terbawa dan
  // memakan jatah penukaran dua kelas hadiah berikutnya.
  lupakan(kode);

  if (hasil.status === 'email-lain') {
    return bad(
      'Nomor sertifikat ini sudah ditukarkan dengan email lain. Kalau ini milik Anda, hubungi panitia lewat WhatsApp.',
      409
    );
  }

  // Hanya pada penukaran yang benar-benar baru: tanpa ini, peserta yang menekan
  // tombolnya dua kali mengirim kabar yang sama dua kali ke nomor admin.
  // Best-effort seperti notifikasi lain di app ini, karena haknya sudah tercatat
  // di sheet dan kegagalan mengabari tidak boleh jadi kegagalan penukaran.
  if (!hasil.registrant.paid && !hasil.sudahPernah) {
    sendFonnteMessage(pesanKlaimBelumLunas(hasil.registrant, course.title, email)).catch((err) =>
      console.error('Gagal mengabari admin soal klaim dari peserta belum lunas:', err)
    );
  }

  // Haknya sudah tercatat di sheet, jadi tinggal mengirimkannya. Tetap dicoba
  // walau `sudahPernah`: baris yang tercatat tapi grant-nya gagal kemarin cuma
  // bisa diperbaiki dari sini.
  try {
    await grantDriveAccess(folder, email);
  } catch (err) {
    // Google menolak pemberian izin yang sudah ada. Peserta yang menekan tombol
    // dua kali sebenarnya sudah punya aksesnya, jadi itu bukan kegagalan yang
    // perlu ditampilkan sebagai kegagalan.
    const pesan = err instanceof Error ? err.message : String(err);
    if (!/already|duplicate|exists/i.test(pesan)) {
      console.error('Gagal memberi akses Drive saat klaim hadiah:', err);
      return bad('Akses gagal diberikan. Coba lagi, atau hubungi panitia lewat WhatsApp.', 502);
    }
  }

  return NextResponse.json({
    ok: true,
    nama: hasil.registrant.nama,
    judul: course.title,
    sudahPernah: hasil.sudahPernah,
  });
}
