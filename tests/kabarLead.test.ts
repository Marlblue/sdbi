import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { kabariLead, type DepsKabarLead } from '../app/lib/kabarLead.ts';

/**
 * Urutan jalur cadangan lead. Yang dijaga di sini adalah kasus dari audit:
 * sheet gagal DAN WhatsApp gagal, sementara pengisi formulir tetap dibalas
 * sukses. Di keadaan itu isian lead dulu hilang tanpa jejak.
 */

const PESAN = '*Lead Baru dari Website SDBI*\n\nNama: Budi';
const gagal = async () => {
  throw new Error('gagal');
};

function deps(overrides: Partial<DepsKabarLead> = {}) {
  const panggilan: string[] = [];
  const log: string[] = [];
  const d: DepsKabarLead = {
    kirimWaTerbatas: async () => {
      panggilan.push('wa-terbatas');
    },
    kirimWa: async () => {
      panggilan.push('wa');
    },
    kirimEmail: async () => {
      panggilan.push('email');
    },
    log: (pesan) => {
      log.push(pesan);
    },
    ...overrides,
  };
  return { d, panggilan, log };
}

describe('kabariLead', () => {
  it('memakai jalur berbatas saat sheet sudah tertulis', async () => {
    const { d, panggilan } = deps();
    assert.equal(await kabariLead(PESAN, null, d), 'wa-terbatas');
    assert.deepEqual(panggilan, ['wa-terbatas']);
  });

  it('tidak mengirim email hanya karena WhatsApp gagal saat sheet sudah tertulis', async () => {
    const { d, panggilan } = deps({ kirimWaTerbatas: gagal });
    assert.equal(await kabariLead(PESAN, null, d), 'wa-terbatas');
    assert.deepEqual(panggilan, []);
  });

  // Batas global menahan banjir kiriman; lead yang belum punya salinan bukan banjir.
  it('melewati batas global saat sheet gagal', async () => {
    const { d, panggilan } = deps();
    assert.equal(await kabariLead(PESAN, 'timeout', d), 'wa');
    assert.deepEqual(panggilan, ['wa']);
  });

  it('mengirim email cadangan saat sheet dan WhatsApp sama-sama gagal', async () => {
    const { d, panggilan } = deps({ kirimWa: gagal });
    assert.equal(await kabariLead(PESAN, 'timeout', d), 'email');
    assert.deepEqual(panggilan, ['email']);
  });

  it('menulis isi lead ke log saat semua jalur gagal, tanpa melempar', async () => {
    const { d, log } = deps({ kirimWa: gagal, kirimEmail: gagal });
    assert.equal(await kabariLead(PESAN, 'timeout', d), 'hanya-log');
    assert.ok(log.some((baris) => baris.includes('Nama: Budi')), 'isi lead harus ada di log');
  });
});
