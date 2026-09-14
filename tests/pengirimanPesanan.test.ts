import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  lengkapiPengiriman,
  SLUG_TIDAK_DIKENAL,
  type DepsPengiriman,
  type LaporanKegagalan,
  type OrderUntukPengiriman,
} from '../app/lib/pengirimanPesanan.ts';

/**
 * Jalur setelah uang diterima. Yang diuji di sini bukan "apakah email terkirim",
 * melainkan hal yang dulu hilang tanpa jejak: langkah yang terputus harus tetap
 * bisa diulang, dan kegagalan harus tercatat tepat sekali.
 */

function order(overrides: Partial<OrderUntukPengiriman> = {}): OrderUntukPengiriman {
  return {
    orderId: 'ECOURSE-x-1',
    slug: 'kelas-a',
    courseTitle: 'Kelas A',
    customerEmail: 'pembeli@example.com',
    accessToken: 'token-rahasia',
    accessEmailSentAt: null,
    driveGrantedAt: null,
    ...overrides,
  };
}

function deps(overrides: Partial<DepsPengiriman> = {}) {
  const panggilan: string[] = [];
  const laporan: LaporanKegagalan[] = [];
  const terbuka = new Set<string>();
  const d: DepsPengiriman = {
    cariKelas: (slug) => (slug === 'kelas-a' ? { driveFileId: 'folder-a', isEbook: false } : undefined),
    beriAksesDrive: async (folder, email) => {
      panggilan.push(`drive:${folder}:${email}`);
      return 'izin-1';
    },
    tandaiDriveDiberikan: async (id, izin) => {
      panggilan.push(`tanda-drive:${id}:${izin}`);
    },
    kirimEmailAkses: async ({ to }) => {
      panggilan.push(`email:${to}`);
    },
    tandaiEmailTerkirim: async (id) => {
      panggilan.push(`tanda-email:${id}`);
    },
    kegagalanTerbuka: async (id, aksi) => terbuka.has(`${id}:${aksi}`),
    catatKegagalan: async (l) => {
      laporan.push(l);
      terbuka.add(`${l.orderId}:${l.action}`);
    },
    kabariAdmin: async () => {
      panggilan.push('alert');
    },
    ...overrides,
  };
  return { d, panggilan, laporan, terbuka };
}

describe('lengkapiPengiriman', () => {
  it('memberi akses Drive lebih dulu, lalu mengirim email, dan menandai keduanya', async () => {
    const { d, panggilan } = deps();
    const hasil = await lengkapiPengiriman(order(), d);
    assert.deepEqual(hasil, { drive: 'terkirim', email: 'terkirim' });
    assert.deepEqual(panggilan, [
      'drive:folder-a:pembeli@example.com',
      'tanda-drive:ECOURSE-x-1:izin-1',
      'email:pembeli@example.com',
      'tanda-email:ECOURSE-x-1',
    ]);
  });

  it('tidak mengulang langkah yang sudah tercatat selesai', async () => {
    const { d, panggilan } = deps();
    const hasil = await lengkapiPengiriman(
      order({ driveGrantedAt: '2026-09-01T00:00:00Z', accessEmailSentAt: '2026-09-01T00:00:00Z' }),
      d
    );
    assert.deepEqual(hasil, { drive: 'sudah', email: 'sudah' });
    assert.deepEqual(panggilan, []);
  });

  /**
   * Kasus yang dulu hilang: proses mati setelah Drive diberikan tapi sebelum
   * email terkirim. Pemanggilan ulang cuma boleh menyelesaikan yang tersisa.
   */
  it('menyelesaikan email saja kalau Drive sudah tercatat', async () => {
    const { d, panggilan } = deps();
    const hasil = await lengkapiPengiriman(order({ driveGrantedAt: '2026-09-01T00:00:00Z' }), d);
    assert.deepEqual(hasil, { drive: 'sudah', email: 'terkirim' });
    assert.deepEqual(panggilan, ['email:pembeli@example.com', 'tanda-email:ECOURSE-x-1']);
  });

  it('tetap mengirim email walau grant Drive gagal, dan mencatat kegagalan grant', async () => {
    const { d, panggilan, laporan } = deps({
      beriAksesDrive: async () => {
        throw new Error('Drive 403');
      },
    });
    const hasil = await lengkapiPengiriman(order(), d);
    assert.deepEqual(hasil, { drive: 'gagal', email: 'terkirim' });
    assert.equal(laporan.length, 1);
    assert.equal(laporan[0].action, 'grant');
    assert.equal(laporan[0].errorMessage, 'Drive 403');
    assert.equal(laporan[0].driveFileId, 'folder-a');
    // Penanda Drive TIDAK ditulis, supaya sapuan berikutnya mencoba lagi.
    assert.ok(!panggilan.some((p) => p.startsWith('tanda-drive')));
    assert.ok(panggilan.includes('tanda-email:ECOURSE-x-1'));
  });

  it('mencatat email yang gagal tanpa menandainya terkirim', async () => {
    const { d, panggilan, laporan } = deps({
      kirimEmailAkses: async () => {
        throw new Error('Resend menolak');
      },
    });
    const hasil = await lengkapiPengiriman(order(), d);
    assert.equal(hasil.email, 'gagal');
    assert.equal(laporan.length, 1);
    assert.equal(laporan[0].action, 'email');
    assert.ok(!panggilan.some((p) => p.startsWith('tanda-email')));
  });

  /**
   * Sapuan cron memanggil ini tiap jam. Kegagalan yang sama tidak boleh
   * menghasilkan satu baris failed_grants dan satu email alert per jam.
   */
  it('tidak mencatat ulang kegagalan yang masih terbuka', async () => {
    const { d, laporan, panggilan } = deps({
      beriAksesDrive: async () => {
        throw new Error('Drive 403');
      },
    });
    await lengkapiPengiriman(order({ accessEmailSentAt: 'x' }), d);
    await lengkapiPengiriman(order({ accessEmailSentAt: 'x' }), d);
    await lengkapiPengiriman(order({ accessEmailSentAt: 'x' }), d);
    assert.equal(laporan.length, 1);
    assert.equal(panggilan.filter((p) => p === 'alert').length, 1);
  });

  it('melaporkan slug yang hilang dari katalog dengan penanda yang bisa disaring', async () => {
    const { d, laporan, panggilan } = deps();
    const hasil = await lengkapiPengiriman(order({ slug: 'kelas-ditarik' }), d);
    assert.equal(hasil.drive, 'gagal');
    assert.equal(laporan[0].driveFileId, SLUG_TIDAK_DIKENAL);
    assert.match(laporan[0].errorMessage, /kelas-ditarik/);
    // Email tetap dikirim: tautan aksesnya masih sah walau folder tidak diketahui.
    assert.equal(hasil.email, 'terkirim');
    assert.ok(!panggilan.some((p) => p.startsWith('drive:')));
  });

  it('tidak melempar walau pencatatan kegagalannya sendiri gagal', async () => {
    const { d } = deps({
      beriAksesDrive: async () => {
        throw new Error('Drive 403');
      },
      kegagalanTerbuka: async () => {
        throw new Error('Supabase mati');
      },
      catatKegagalan: async () => {
        throw new Error('Supabase mati');
      },
      kabariAdmin: async () => {
        throw new Error('Resend mati');
      },
    });
    const hasil = await lengkapiPengiriman(order(), d);
    assert.equal(hasil.drive, 'gagal');
  });

  it('menganggap langkah selesai walau penandanya gagal ditulis', async () => {
    const { d } = deps({
      tandaiDriveDiberikan: async () => {
        throw new Error('Supabase mati');
      },
    });
    const hasil = await lengkapiPengiriman(order(), d);
    assert.equal(hasil.drive, 'terkirim');
  });

  it('tidak mengirim email untuk order lunas tanpa access token', async () => {
    const { d, laporan, panggilan } = deps();
    const hasil = await lengkapiPengiriman(order({ accessToken: null, driveGrantedAt: 'x' }), d);
    assert.equal(hasil.email, 'gagal');
    assert.equal(laporan[0].action, 'email');
    assert.ok(!panggilan.some((p) => p.startsWith('email:')));
  });
});
