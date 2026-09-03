import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchesSecret } from '../app/lib/secretCompare.ts';

// Nilai buangan, bukan BOOTCAMP_ADMIN_KEY yang sebenarnya: berkas uji ikut
// masuk repo.
const KUNCI = 'kunci-admin-uji-0123456789';

describe('matchesSecret', () => {
  it('menerima kunci yang persis sama', () => {
    assert.equal(matchesSecret(KUNCI, KUNCI), true);
  });

  it('menolak kunci yang salah walau panjangnya sama', () => {
    assert.equal(matchesSecret('x'.repeat(KUNCI.length), KUNCI), false);
  });

  // Kedua sisi di-hash lebih dulu justru supaya panjang yang berbeda menjawab
  // false, bukan melempar dan membuat route balas 500.
  it('menolak kunci yang lebih pendek tanpa melempar', () => {
    assert.equal(matchesSecret('pendek', KUNCI), false);
  });

  it('menolak kunci yang lebih panjang tanpa melempar', () => {
    assert.equal(matchesSecret(`${KUNCI}tambahan`, KUNCI), false);
  });

  // Panitia mengetik kuncinya tangan, jadi selisih satu karakter di ujung
  // adalah kesalahan yang paling mungkin terjadi, dan harus tetap ditolak.
  it('menolak kunci yang beda satu karakter di akhir', () => {
    assert.equal(matchesSecret(`${KUNCI.slice(0, -1)}Z`, KUNCI), false);
  });

  it('membedakan huruf besar dan kecil', () => {
    assert.equal(matchesSecret(KUNCI.toUpperCase(), KUNCI), false);
  });

  // Ini penjaga yang paling penting di berkas ini. Kunci yang belum diisi di
  // server datang ke sini sebagai string kosong, dan tanpa penjaga ini dua
  // string kosong akan cocok: siapa pun yang mengirim kunci kosong lolos.
  it('menolak kalau salah satu sisi kosong, termasuk saat keduanya kosong', () => {
    assert.equal(matchesSecret('', KUNCI), false);
    assert.equal(matchesSecret(KUNCI, ''), false);
    assert.equal(matchesSecret('', ''), false);
  });
});
