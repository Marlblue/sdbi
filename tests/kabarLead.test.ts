import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { kabariLead, type DepsKabarLead } from '../app/lib/kabarLead.ts';

function buatDeps(gagal: { wa?: boolean; waTerbatas?: boolean; email?: boolean } = {}) {
  const panggilan: string[] = [];
  const deps: DepsKabarLead = {
    kirimWaTerbatas: async () => {
      panggilan.push('wa-terbatas');
      if (gagal.waTerbatas) throw new Error('fonnte');
    },
    kirimWa: async () => {
      panggilan.push('wa');
      if (gagal.wa) throw new Error('fonnte');
    },
    kirimEmail: async () => {
      panggilan.push('email');
      if (gagal.email) throw new Error('resend');
    },
    log: () => {},
  };
  return { deps, panggilan };
}

describe('kabariLead', () => {
  it('sheet tertulis: cukup WhatsApp berbatas, tanpa email, walau WhatsApp gagal', async () => {
    const { deps, panggilan } = buatDeps({ waTerbatas: true });
    assert.equal(await kabariLead('pesan', null, deps), 'wa-terbatas');
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(panggilan, ['wa-terbatas']);
  });

  it('sheet gagal: WhatsApp dikirim tanpa batas global', async () => {
    const { deps, panggilan } = buatDeps();
    assert.equal(await kabariLead('pesan', 'Apps Script membalas 500', deps), 'wa');
    assert.deepEqual(panggilan, ['wa']);
  });

  it('sheet dan WhatsApp gagal: jatuh ke email', async () => {
    const { deps, panggilan } = buatDeps({ wa: true });
    assert.equal(await kabariLead('pesan', 'Apps Script membalas 500', deps), 'email');
    assert.deepEqual(panggilan, ['wa', 'email']);
  });

  it('semua kanal gagal: dilaporkan hilang supaya pengirim mengulang, tanpa melempar', async () => {
    const { deps } = buatDeps({ wa: true, email: true });
    assert.equal(await kabariLead('pesan', 'Apps Script membalas 500', deps), 'hilang');
  });
});
