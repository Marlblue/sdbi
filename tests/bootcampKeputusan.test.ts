import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  putuskanCheckIn,
  putuskanKlaim,
  stempelDirebut,
  type BarisKlaim,
} from '../app/lib/bootcampKeputusan.ts';

/**
 * Aturan yang memutuskan siapa boleh menukarkan kelas berbayar dan siapa boleh
 * masuk pintu. Sampai berkas ini ada, keduanya duduk di bootcampSheet.ts di
 * balik `import googleapis` dan tidak terjangkau uji apa pun.
 */

const baris = (ubah: Partial<BarisKlaim> = {}): BarisKlaim => ({
  nomorSertifikat: '001/CERT-AISEO/SDBI/VIII/2026',
  whatsapp: '0812-3456-7890',
  emailKlaim: '',
  hadiahDiklaim: '',
  ...ubah,
});

const input = (ubah: Partial<{ email: string; empatDigit: string; slug: string }> = {}) => ({
  email: 'peserta@gmail.com',
  empatDigit: '7890',
  slug: 'materi-ai-seo-yoso-lukito',
  ...ubah,
});

describe('putuskanKlaim', () => {
  it('meluluskan penukaran pertama dan menyusun isi sel hadiahnya', () => {
    const hasil = putuskanKlaim(baris(), input());
    assert.deepEqual(hasil, {
      status: 'ok',
      sudahPernah: false,
      selHadiah: 'materi-ai-seo-yoso-lukito',
    });
  });

  it('menambahkan slug kedua tanpa membuang yang pertama', () => {
    const hasil = putuskanKlaim(
      baris({ hadiahDiklaim: 'paket-pembuka-strategi-bisnis-yoso-lukito' }),
      input()
    );
    assert.equal(hasil.status, 'ok');
    assert.equal(
      hasil.status === 'ok' && hasil.selHadiah,
      'paket-pembuka-strategi-bisnis-yoso-lukito, materi-ai-seo-yoso-lukito'
    );
  });

  /**
   * Peserta menekan tombolnya dua kali, atau grant Drive-nya gagal kemarin dan
   * dia mengulang. Haknya sudah tercatat, jadi selnya tidak boleh menumbuhkan
   * slug yang sama dua kali.
   */
  it('tidak menggandakan slug yang sudah pernah ditukarkan', () => {
    const hasil = putuskanKlaim(
      baris({ hadiahDiklaim: 'materi-ai-seo-yoso-lukito' }),
      input()
    );
    assert.deepEqual(hasil, {
      status: 'ok',
      sudahPernah: true,
      selHadiah: 'materi-ai-seo-yoso-lukito',
    });
  });

  it('membersihkan spasi dan koma menggantung di sel lama', () => {
    const hasil = putuskanKlaim(
      baris({ hadiahDiklaim: ' paket-pembuka-strategi-bisnis-yoso-lukito ,  , ' }),
      input()
    );
    assert.equal(
      hasil.status === 'ok' && hasil.selHadiah,
      'paket-pembuka-strategi-bisnis-yoso-lukito, materi-ai-seo-yoso-lukito'
    );
  });

  it('menolak baris yang tidak ada', () => {
    assert.deepEqual(putuskanKlaim(undefined, input()), { status: 'tidak-ditemukan' });
  });

  /**
   * Kode sertifikat bisa terbit sebelum nomornya. Yang belum bernomor dijawab
   * sama persis seperti kode yang tidak terdaftar: yang bertanya belum tentu
   * peserta, dan tidak perlu tahu bedanya.
   */
  it('menolak baris yang kodenya ada tapi nomornya belum terbit', () => {
    assert.deepEqual(putuskanKlaim(baris({ nomorSertifikat: '   ' }), input()), {
      status: 'tidak-ditemukan',
    });
  });

  it('menolak empat digit WhatsApp yang tidak cocok', () => {
    assert.deepEqual(putuskanKlaim(baris(), input({ empatDigit: '1111' })), {
      status: 'wa-tidak-cocok',
    });
  });

  /**
   * Inti seluruh berkas ini. Nomor sertifikat tercetak di lembar yang memang
   * dibagikan, jadi empat digit WhatsApp adalah satu-satunya hal yang
   * membedakan pemiliknya dari orang yang memfoto sertifikatnya.
   */
  it('memeriksa empat digit SEBELUM pengikatan email', () => {
    // Kalau urutannya terbalik, orang yang salah menebak digitnya akan dijawab
    // "sudah ditukarkan dengan email lain", dan jawaban itu sendiri memberi tahu
    // bahwa kodenya sah dan sudah terpakai.
    const hasil = putuskanKlaim(
      baris({ emailKlaim: 'orang-lain@gmail.com' }),
      input({ empatDigit: '0000' })
    );
    assert.deepEqual(hasil, { status: 'wa-tidak-cocok' });
  });

  it('menolak email lain pada kode yang sudah terikat', () => {
    assert.deepEqual(
      putuskanKlaim(baris({ emailKlaim: 'orang-lain@gmail.com' }), input()),
      { status: 'email-lain' }
    );
  });

  it('meloloskan pemilik yang sama walau huruf besar-kecilnya berbeda', () => {
    const hasil = putuskanKlaim(
      baris({ emailKlaim: '  Peserta@Gmail.com ' }),
      input({ email: 'peserta@gmail.com' })
    );
    assert.equal(hasil.status, 'ok');
  });

  /**
   * Nomor di sheet ditulis manusia dengan segala bentuk, dan ekornya sama pada
   * semua bentuk itu.
   */
  it('mencocokkan ekor nomor apa pun bentuk tulisannya', () => {
    for (const nomor of ['0812-3456-7890', '+62 812 3456 7890', "'6281234567890"]) {
      assert.equal(
        putuskanKlaim(baris({ whatsapp: nomor }), input()).status,
        'ok',
        `seharusnya cocok: "${nomor}"`
      );
    }
  });
});

describe('putuskanCheckIn', () => {
  it('meloloskan peserta lunas yang belum pernah check-in', () => {
    assert.deepEqual(putuskanCheckIn({ paid: true, waktuCheckin: '' }, true), {
      status: 'boleh',
    });
  });

  it('menolak tiket yang tidak terdaftar', () => {
    assert.deepEqual(putuskanCheckIn(undefined, true), { status: 'tidak-ditemukan' });
  });

  /** Kode tiket cuma bisa ada kalau kolomnya ada, jadi ini keadaan mustahil yang tetap dijawab. */
  it('menolak kalau kolom tiketnya belum ada di sheet', () => {
    assert.deepEqual(putuskanCheckIn({ paid: true, waktuCheckin: '' }, false), {
      status: 'tidak-ditemukan',
    });
  });

  it('menolak peserta yang belum tercatat lunas', () => {
    assert.deepEqual(putuskanCheckIn({ paid: false, waktuCheckin: '' }, true), {
      status: 'belum-lunas',
    });
  });

  it('menolak tiket yang sudah dipakai, sambil menyebut waktunya', () => {
    assert.deepEqual(
      putuskanCheckIn({ paid: true, waktuCheckin: '25/08/2026 09.14.03' }, true),
      { status: 'sudah-checkin', at: '25/08/2026 09.14.03' }
    );
  });

  /**
   * Urutannya penting. Peserta belum lunas yang entah bagaimana sudah berstempel
   * harus tetap terbaca sebagai masalah pembayaran, karena itu yang perlu
   * diselesaikan panitia di meja registrasi.
   */
  it('menyebut belum lunas lebih dulu daripada sudah check-in', () => {
    assert.deepEqual(
      putuskanCheckIn({ paid: false, waktuCheckin: '25/08/2026 09.14.03' }, true),
      { status: 'belum-lunas' }
    );
  });

  it('memperlakukan stempel berisi spasi saja sebagai belum check-in', () => {
    assert.deepEqual(putuskanCheckIn({ paid: true, waktuCheckin: '   ' }, true), {
      status: 'boleh',
    });
  });
});

describe('stempelDirebut', () => {
  it('mengaku kalah kalau yang mendarat stempel orang lain', () => {
    assert.equal(stempelDirebut('25/08/2026 09.14.01', '25/08/2026 09.14.03'), true);
  });

  it('mengaku menang kalau yang mendarat stempel sendiri', () => {
    assert.equal(stempelDirebut('25/08/2026 09.14.03', '25/08/2026 09.14.03'), false);
  });

  /**
   * Sheets kadang membalas sel yang baru ditulis sebagai kosong. Menganggap itu
   * kekalahan berarti menolak peserta yang tiketnya barusan sah distempel.
   */
  it('mengaku menang kalau selnya terbaca kosong', () => {
    assert.equal(stempelDirebut('', '25/08/2026 09.14.03'), false);
    assert.equal(stempelDirebut('   ', '25/08/2026 09.14.03'), false);
  });
});
