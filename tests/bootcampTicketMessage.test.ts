import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BOOTCAMP_EVENT } from '../app/lib/bootcampEvent.ts';
import { buildTicketMessage } from '../app/lib/bootcampTicketMessage.ts';

const NAMA = 'Reza Ardiansyah Afandi';
const KODE = 'SDBI-A2B3C4D5';

describe('buildTicketMessage', () => {
  it('fills in every placeholder', () => {
    const message = buildTicketMessage(NAMA, KODE);

    assert.ok(message.includes(NAMA), 'nama peserta tidak muncul');
    assert.ok(message.includes(KODE), 'kode tiket tidak muncul');
    assert.ok(message.includes(`/tiket/${KODE}`), 'tautan e-tiket tidak muncul');

    // Template ini disalin dari draf tulisan tangan yang memakai kurung siku
    // sebagai penanda isian. Satu saja yang lolos, puluhan peserta menerima
    // pesan bertuliskan "[Nama Peserta]".
    assert.doesNotMatch(message, /\[[^\]]+\]/, 'masih ada penanda [ ... ] yang belum terisi');
  });

  /**
   * Jam pernah berbeda antara pesan WA (08.00) dan halaman tiket (09.00), dan
   * peserta yang membaca keduanya tidak punya cara tahu mana yang benar. Test
   * ini menahan pesan itu tetap terikat ke BOOTCAMP_EVENT, bukan ke angka yang
   * diketik ulang di dalam template.
   */
  it('quotes the event details from BOOTCAMP_EVENT, never its own copy', () => {
    const message = buildTicketMessage(NAMA, KODE);

    for (const [label, value] of [
      ['waktu', BOOTCAMP_EVENT.time],
      ['tanggal', BOOTCAMP_EVENT.date],
      ['lokasi', BOOTCAMP_EVENT.location],
      ['alamat', BOOTCAMP_EVENT.address],
      ['maps', BOOTCAMP_EVENT.mapsUrl],
      ['judul', BOOTCAMP_EVENT.title],
    ] as const) {
      assert.ok(message.includes(value), `${label} tidak sesuai BOOTCAMP_EVENT: "${value}"`);
    }
  });

  // Kirim Tes memakai tiket peserta asli supaya tautannya hidup, jadi pesannya
  // menyebut nama orang lain. Tanpa penanda, penerimanya wajar meneruskannya ke
  // orang yang namanya tercantum.
  it('marks a preview send so it cannot be mistaken for a real ticket', () => {
    const preview = buildTicketMessage(NAMA, KODE, true);
    const asli = buildTicketMessage(NAMA, KODE);

    assert.match(preview, /INI PESAN UJI COBA/);
    assert.ok(preview.endsWith(asli), 'pesan uji coba harus isi asli + penanda di depannya');
    assert.doesNotMatch(asli, /UJI COBA/, 'pesan sungguhan tidak boleh berpenanda uji coba');
  });
});
