/**
 * Salin seluruh isi tabel Supabase ke berkas JSON, satu berkas per tabel.
 *
 *   node scripts/backup-supabase.mjs [folder-tujuan]   (bawaan: ./backup-supabase)
 *
 * Ada karena plan Free Supabase tidak punya backup sama sekali: baris `orders`
 * yang terhapus atau tertimpa tidak bisa dikembalikan dari dashboard. Dijalankan
 * harian oleh workflow `Backup Supabase SDBI` di repo Marlblue/automation (private,
 * karena hasilnya data pribadi pembeli dan repo ini publik), dan bisa juga dari
 * laptop (membaca .env.local kalau env-nya tidak di-set).
 *
 * Workflow itu mengambil HANYA berkas ini dari main (sparse checkout, tanpa install).
 * Jadi berkas ini tidak boleh dipindah atau diganti nama, dan tidak boleh mengimpor
 * berkas lain di repo atau paket npm: backup-nya akan gagal di sana, bukan di CI sini.
 *
 * Hanya membaca. Lewat PostgREST, bukan pg_dump: cukup dengan URL dan service
 * role key yang memang sudah dipakai aplikasinya, tanpa password database.
 * Akibatnya yang tersimpan cuma DATA, bukan skema: skemanya sudah ada di
 * supabase/schema.sql. Cara memulihkan ada di README, bagian Backup Supabase.
 *
 * Keluar dengan kode bukan nol kalau satu tabel pun gagal dibaca atau jumlah
 * barisnya tidak cocok dengan hitungan server, supaya backup yang bolong tidak
 * terlihat seperti backup yang berhasil.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

/**
 * Tabel yang dicadangkan, dengan kolom urutan yang unik. Urutannya harus stabil:
 * halaman berikutnya diambil dengan offset, dan tanpa urutan yang pasti satu
 * baris bisa terbaca dua kali atau terlewat.
 *
 * Tabel baru di supabase/migrations harus ditambahkan di sini juga.
 */
const TABEL = [
  { nama: 'orders', urut: 'order_id' },
  { nama: 'failed_grants', urut: 'id' },
  { nama: 'afiliasi_klik', urut: 'slug,tanggal' },
  { nama: 'cron_detak', urut: 'nama' },
];

const PER_HALAMAN = 1000;

/** Parser .env seadanya, sama alasannya dengan scripts/cek-sheet-tiket.mjs. */
function bacaEnvLocal() {
  const berkas = path.join(ROOT, '.env.local');
  if (!fs.existsSync(berkas)) return {};
  const hasil = {};
  for (const baris of fs.readFileSync(berkas, 'utf8').split(/\r?\n/)) {
    const m = baris.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) hasil[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return hasil;
}

const envLokal = bacaEnvLocal();
const URL_SUPABASE = (process.env.SUPABASE_URL || envLokal.SUPABASE_URL || '').replace(/\/+$/, '');
const KUNCI = process.env.SUPABASE_SERVICE_ROLE_KEY || envLokal.SUPABASE_SERVICE_ROLE_KEY || '';

if (!URL_SUPABASE || !KUNCI) {
  console.error('SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY kosong.');
  process.exit(1);
}

const tujuan = path.resolve(process.argv[2] || 'backup-supabase');
fs.mkdirSync(tujuan, { recursive: true });

async function ambilTabel({ nama, urut }) {
  const baris = [];
  let total = null;
  for (let offset = 0; total === null || offset < total; offset += PER_HALAMAN) {
    const res = await fetch(
      `${URL_SUPABASE}/rest/v1/${nama}?select=*&order=${urut}&limit=${PER_HALAMAN}&offset=${offset}`,
      {
        headers: {
          apikey: KUNCI,
          Authorization: `Bearer ${KUNCI}`,
          // Hitungan dari server, dipakai untuk membuktikan tidak ada yang terlewat.
          Prefer: 'count=exact',
        },
        signal: AbortSignal.timeout(30_000),
      }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    // Content-Range: 0-999/1234, atau */0 untuk tabel kosong.
    const m = (res.headers.get('content-range') || '').match(/\/(\d+)$/);
    if (!m) throw new Error('header Content-Range tidak memuat jumlah baris');
    total = Number(m[1]);
    const halaman = await res.json();
    baris.push(...halaman);
    if (halaman.length === 0) break;
  }
  if (baris.length !== total) {
    throw new Error(`terbaca ${baris.length} baris, server menghitung ${total}`);
  }
  return baris;
}

const ringkasan = { dibuat: new Date().toISOString(), tabel: {} };
let gagal = false;

for (const tabel of TABEL) {
  try {
    const baris = await ambilTabel(tabel);
    fs.writeFileSync(path.join(tujuan, `${tabel.nama}.json`), JSON.stringify(baris, null, 2) + '\n');
    ringkasan.tabel[tabel.nama] = baris.length;
    console.log(`${tabel.nama}: ${baris.length} baris`);
  } catch (err) {
    gagal = true;
    ringkasan.tabel[tabel.nama] = `GAGAL: ${err.message}`;
    console.error(`${tabel.nama}: GAGAL, ${err.message}`);
  }
}

fs.writeFileSync(path.join(tujuan, 'ringkasan.json'), JSON.stringify(ringkasan, null, 2) + '\n');
process.exit(gagal ? 1 : 0);
