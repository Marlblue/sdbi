# Sekolah Digital Bisnis Indonesia

Website [sekolahdigitalbisnis.com](https://sekolahdigitalbisnis.com): profil perusahaan,
blog, penjualan e-course, dan seluruh operasional bootcamp (pendaftaran, tiket, check-in,
sertifikat, klaim hadiah) dalam satu aplikasi Next.js.

Dihosting sendiri di cPanel (Passenger), bukan Vercel. Deploy otomatis setiap push ke `main`.

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 |
| Styling | Tailwind CSS 4 |
| CMS | Sanity (artikel blog). Studio menyatu di `/studio` |
| Database | Supabase (pesanan e-course) |
| Pembayaran | Midtrans Snap |
| Pengiriman produk | Google Drive API (akses per-email) |
| Data bootcamp | Google Sheets API |
| Email / WhatsApp | Resend / Fonnte |

## Mulai

Butuh Node 24 dan pnpm. Keduanya dikunci di `package.json`: pnpm lewat `packageManager`,
Node lewat `engines`.

```bash
pnpm install
cp .env.example .env.local   # lalu isi nilainya
pnpm dev
```

`.env.example` adalah satu-satunya catatan env var apa saja yang dibutuhkan aplikasi.
Setiap menambah env var baru, tambahkan juga di sana.

Untuk sekadar menjalankan halaman statis, cukup isi `NEXT_PUBLIC_SANITY_*` dan
`NEXT_PUBLIC_SITE_URL`. Alur berbayar dan bootcamp baru hidup kalau kunci layanannya ikut diisi.

## Perintah

| Perintah | Kegunaan |
|---|---|
| `pnpm dev` | Server pengembangan |
| `pnpm test` | Uji logika pembayaran, tiket, sertifikat, tanggal (Node test runner) |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `next typegen` (tipe route) lalu `tsc --noEmit`. Bersama `test` dan `lint`, wajib lulus sebelum PR |
| `pnpm images:webp` | Ubah PNG/JPG di `public/` jadi WebP dan perbarui rujukannya di kode. Lihat bagian Gambar |
| `pnpm images:variants` | **Wajib** setelah menambah/mengganti gambar di `public/`. Lihat bagian Gambar |
| `pnpm deploy:build` | Rakit bundel cPanel jadi `deploy.zip` (untuk unggah manual) |
| `pnpm deploy:build:app` | Sama, tapi hanya hasil build (`deploy-app.zip`, kira-kira seperlima ukurannya). Hanya untuk perubahan kode: kalau dependensi atau `public/` berubah, pakai `deploy:build` |
| `pnpm cek:audit` | Audit dependensi yang ikut melayani pengunjung saja, bukan rantai alat Sanity |
| `pnpm cek:tiket` | Periksa kondisi sheet pendaftar bootcamp dari terminal |

## Peta kode

Ada tiga alur yang berdiri sendiri-sendiri.

### 1. Penjualan e-course

```
/e-course/[slug]  ->  Midtrans Snap  ->  webhook  ->  Supabase  ->  akses Google Drive
```

- Katalog course ada di [`app/lib/courses.ts`](app/lib/courses.ts): data di kode, bukan CMS.
  Folder Drive per kelas ada terpisah di [`app/lib/courseDrive.ts`](app/lib/courseDrive.ts),
  karena katalog ikut terbundel ke browser dan ID folder tidak boleh ikut. **Menambah kelas
  berarti mengisi keduanya**; test katalog gagal kalau salah satunya tertinggal.
- [`app/lib/midtransWebhook.ts`](app/lib/midtransWebhook.ts) memuat seluruh logika yang
  memutuskan **apakah uang benar-benar diterima**: verifikasi tanda tangan dan pemetaan
  status transaksi. Sengaja bebas dari Next/Supabase/Drive supaya bisa diuji langsung.
  Urutan penerapannya (kapan dibalas 503, refund, pengiriman susulan) ada di
  [`app/lib/notifikasiMidtrans.ts`](app/lib/notifikasiMidtrans.ts), juga murni dan diuji;
  route handler tinggal menyerahkan efek sampingnya.
- Pembeli masuk ke `/akses/[token]`. Aksesnya berbatas waktu satu tahun.
- Dua cron menyapu sisa order, keduanya dipanggil cPanel dengan header
  `Authorization: Bearer $CRON_SECRET`:
  - `/api/cron/expire-pending` (per jam) menanyakan status setiap order pending
    yang jendela bayarnya lewat ke API Midtrans, lalu menandainya `failed` atau
    justru `paid` kalau notifikasi lunasnya ternyata hilang. Sapuan yang sama
    mengulang email akses dan izin Drive yang belum tercatat terkirim
    (`access_email_sent_at`, `drive_granted_at`). Sapuan ini perlu ada karena
    Midtrans hanya mengirim notifikasi untuk transaksi yang sudah terbentuk:
    pembeli yang menutup halaman Snap sebelum memilih channel tidak pernah
    memicu `expire`.
  - `/api/cron/revoke-expired` (harian) mencabut akses Drive yang habis masa,
    kecuali email yang sama masih punya order aktif atau menukarkan kelas itu
    sebagai hadiah bootcamp.

  Keduanya mencatat detak ke tabel `cron_detak` setiap kali selesai jalan.
  `/api/cron/kesehatan` membaca catatan itu, dan workflow `cek-cron.yml` mengabari
  grup tim kalau salah satunya diam terlalu lama (cron cPanel yang berhenti
  dipanggil tidak meninggalkan jejak lain).
- Webhook Midtrans membalas 503 untuk kegagalan sementara sebelum keputusannya
  tercatat (Supabase tidak terjawab, env kosong), supaya Midtrans mengulang.
  Logika pengirimannya ada di [`app/lib/pengirimanPesanan.ts`](app/lib/pengirimanPesanan.ts),
  murni dan diuji seperti `midtransWebhook.ts`.
- Refund atau chargeback **penuh** memotong masa akses ke saat notifikasinya datang, lalu
  cron revoke harian mencabut izin Drive-nya. Yang **sebagian** hanya dicatat
  (`refunded_at`) dan dikabarkan ke admin lewat WhatsApp; aksesnya diputuskan manual.

### 2. Bootcamp

```
pendaftaran -> Google Sheets -> tiket + QR -> check-in -> sertifikat -> klaim hadiah
```

Sheet panitia adalah **sumber kebenaran**, bukan salinan. Status pembayaran diisi manusia
di sheet itu, jadi tiket, halaman tiket, dan check-in semuanya membacanya apa adanya.
Alasannya ditulis lengkap di kepala [`app/lib/bootcampSheet.ts`](app/lib/bootcampSheet.ts).

Halaman panitia ada di `/admin/*` dan dikunci dengan `BOOTCAMP_ADMIN_KEY` /
`BOOTCAMP_CHECKIN_KEY`. Kedua panel blast (tiket dan sertifikat) berbagi satu
kerangka server ([`app/lib/bootcampPanel.ts`](app/lib/bootcampPanel.ts)) dan satu
mesin layar ([`app/components/usePanelBlast.tsx`](app/components/usePanelBlast.tsx)),
jadi perbaikan pada gerbang kunci atau pemecahan blast tidak bisa lagi mendarat
di satu panel saja.

**Klaim hadiah butuh dua hal, bukan satu.** Nomor sertifikat tercetak di lembar
sertifikat dan ikut ter-encode di QR-nya, dan lembar itu memang dibuat untuk
dibagikan, jadi ia tidak bisa berdiri sendiri sebagai bukti kepemilikan.
Penukaran juga menanyakan empat digit terakhir nomor WhatsApp pendaftar, yaitu
satu-satunya hal yang tidak ikut terbawa saat sertifikatnya difoto. Alasan
lengkapnya di [`app/lib/bootcampKlaim.ts`](app/lib/bootcampKlaim.ts).

### 3. Konten & SEO

Artikel dikelola di Sanity Studio (`/studio`), diambil lewat
[`app/lib/articles.ts`](app/lib/articles.ts). Gambar artikel dilayani CDN Sanity, bukan
`public/`. Sitemap, robots, canonical, dan redirect warisan WordPress ada di
[`app/sitemap.ts`](app/sitemap.ts), [`app/robots.ts`](app/robots.ts), dan
[`next.config.ts`](next.config.ts).

### Paket UMKM Naik Kelas

`/umkm-naik-kelas` menjual empat paket bulanan, dan semua tombolnya membuka WhatsApp tim
(tidak ada checkout). Harga, kuota, isi tabel, dan ketentuannya ada di
[`app/lib/paketUmkm.ts`](app/lib/paketUmkm.ts); total produksi dihitung dari kuota, jadi
cukup ubah kuotanya.

### Struktur folder

```
app/
  api/          route handler (webhook, admin, cron)
  components/   komponen React
  lib/          seluruh logika bisnis
  studio/       Sanity Studio
sanity/         skema & client Sanity
supabase/       schema.sql + migrations
scripts/        build deploy, varian gambar, utilitas sheet
tests/          uji unit untuk app/lib
```

### Tampilan Lebaran

Layar ucapan di atas hero beranda, versi ringkasnya di `/contact-us`, dan ucapan di
marquee tampil sendiri selama tanggal yang tercatat di
[`app/lib/lebaran.ts`](app/lib/lebaran.ts), lalu hilang lagi. Setiap tahun tambahkan satu
baris di sana, termasuk libur kantornya kalau sudah diputuskan.

Di layar itu angka statistik SDBI berputar seperti mesin skor, lalu berhenti di tahun
Hijriahnya (dibaca dari `hijriah` di baris masa itu, jadi tidak perlu diubah di dua tempat).
Semuanya teks dan CSS di [`AngkaLebaran.tsx`](app/components/AngkaLebaran.tsx), tanpa gambar.
Angkanya harus sama dengan statistik di [`Hero.tsx`](app/components/Hero.tsx), dan
`tests/lebaran.test.ts` gagal kalau berbeda.

Untuk melihatnya di luar tanggalnya, isi `TEMA_LEBARAN=nyala` di `.env.local`; `mati`
memadamkannya tanpa deploy.

## Gambar

Loader gambar (`sanity/lib/sanityImageLoader.ts`) tidak melewatkan file `public/` ke
optimizer Next, karena sharp sengaja tidak dijalankan di shared host. Sebagai gantinya varian
ukuran dibuat lebih dulu saat pengembangan:

```bash
pnpm images:variants
```

Perintah ini menulis `public/_img/w<lebar>/...` dan memperbarui manifes
`app/lib/localImageVariants.ts`. **Kalau lupa dijalankan, gambar baru dikirim ke browser
dalam ukuran aslinya**. Tidak ada error, cuma halaman yang berat. Hasilnya ikut di-commit.

Simpan sumber sebagai WebP. Satu-satunya alasan memakai PNG adalah kalau file itu harus
persis identik pixel per pixel (mis. QR pembayaran), dan itu pun lebih baik WebP lossless.

Gambar yang datang sebagai PNG/JPG bisa diubah dengan `pnpm images:webp`, sebelum
`images:variants`. Perhatikan dua hal. Pertama, skrip itu memakai kompresi lossy (kualitas
80) untuk semua file, jadi file yang harus identik pixel per pixel jangan ikut diubah
lewat skrip ini. Kedua, file aslinya tidak dihapus, jadi hapus sendiri sebelum commit.

## Deploy

Push ke `main` menjalankan [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):
`pnpm test` -> `pnpm lint` -> cek konfigurasi build -> build -> rsync ke folder `.incoming` ->
tukar dengan app root -> restart Passenger -> cek situs (rollback otomatis kalau gagal). Test dan lint adalah gerbang: kalau gagal, deploy berhenti sebelum
menyentuh server.

Kalau server tidak terjangkau dari runner GitHub, atau upload-nya gagal sebelum versi
ditukar, [`ulang-deploy.yml`](.github/workflows/ulang-deploy.yml) mengulang deploy sekali di
runner baru. Kegagalan lain (test, lint, build, cek situs) tidak diulang. Kalau yang kedua
juga gagal, jalankan ulang manual lewat **Re-run failed jobs**, asal belum ada deploy yang lebih baru:
mengulang run lama memasang commit lama.

Build dilakukan di CI, bukan di laptop. Shared host berjalan di Linux, jadi bundel yang
dibangun di Windows membawa binary native yang salah.

### Tujuan deploy

Keempat nilai di bawah hidup sebagai GitHub Actions secret, dan secret tidak bisa
dibaca ulang setelah disimpan. Dicatat di sini karena pernah hilang sekali, dan
memulihkannya butuh menggali `known_hosts` sebuah laptop.

| Secret | Nilai |
| --- | --- |
| `CPANEL_SSH_HOST` | `sekolahdigitalbisnis.com`, yang menunjuk 103.147.154.162 |
| `CPANEL_SSH_PORT` | `64000` |
| `CPANEL_SSH_USER` | `sekola39` |
| `CPANEL_SSH_KEY` | kunci ed25519 `github-actions-deploy@sdbi`, sidik jari `SHA256:tAjVROMaUDx5ZRJm158zEofVSGi9pLWoOd8s6DgtZyw` |

`gavia.id.rapidplex.com` (202.155.137.38) BUKAN tujuan deploy repo ini. Itu server
cPanel lain dengan kunci host berbeda, dan ia sempat ikut tercatat di `known_hosts`
laptop sehingga terlihat seperti kandidat yang sah.

`CPANEL_SSH_KNOWN_HOSTS` menyematkan kunci host server. Tanpa itu deploy memanggil
`ssh-keyscan` saat itu juga, dan `StrictHostKeyChecking=yes` cuma memercayai kunci
apa pun yang baru saja diserahkan host itu sendiri. Nilainya tidak perlu disimpan
di mana-mana, cukup dibuat ulang:

```bash
ssh-keyscan -p 64000 sekolahdigitalbisnis.com 103.147.154.162 2>/dev/null | grep -v '^#' | sort
```

Kedua ejaan host ikut disertakan supaya nilainya tetap cocok apa pun yang tertulis
di `CPANEL_SSH_HOST`. Baris `#` wajib dibuang: sebagian build OpenSSH menulisnya ke
stdout, bukan stderr, jadi ia ikut tersalin tanpa terlihat.

Sidik jari yang sah per 22 September 2026, dan tidak berubah sejak Agustus 2025.
Cocokkan sebelum menyematkan ulang, dan hanya ganti kalau perpindahan servernya
memang sudah dikonfirmasi ke DomaiNesia:

```
ED25519  SHA256:W817PVp2KOSZKYJdt55/qJ+juMUdjdKEn4ydTDtoDc8
ECDSA    SHA256:ufjrdaya+4grX+bruHp+tcNursldMpsaT2iQt01RIQA
RSA      SHA256:Z8ZKxo1wPzdrmTA6MjTKtR1ya5oHNbxPuVjh+lDr9pM
```

Deploy yang tiba-tiba gagal dengan `Host key verification failed` berarti alarm ini
bekerja, bukan rusak. Periksa dulu apakah servernya memang pindah.

### Versi lama dan rollback

Versi baru dirakit di `~/sekolahdigitalbisnis.incoming` (salinan hard link dari app root,
jadi `tmp/` dan chunk lama ikut), lalu ditukar dengan `~/sekolahdigitalbisnis` lewat dua
`mv`. Versi yang digantikan disimpan sebagai `~/sekolahdigitalbisnis.previous` sampai deploy
berikutnya.

Kalau langkah sesudah penukaran gagal (biasanya "Verify the live site"), langkah
"Kembalikan versi sebelumnya" menukarnya balik dan me-restart app. Build yang gagal
disimpan sebagai `~/sekolahdigitalbisnis.gagal` untuk diperiksa, dan kabar Telegram
menyebut apakah rollback-nya berhasil. Deploy-nya tetap merah.

Rollback manual, misalnya bug yang baru ketahuan setelah deploy hijau (lewat Terminal
cPanel):

```bash
cd ~
rm -rf sekolahdigitalbisnis.gagal
mv sekolahdigitalbisnis sekolahdigitalbisnis.gagal
mv sekolahdigitalbisnis.previous sekolahdigitalbisnis
rm -rf sekolahdigitalbisnis/.next/cache
touch sekolahdigitalbisnis/tmp/restart.txt
```

Env var produksi diisi di cPanel > Setup Node.js App, bukan di berkas `.env` di app root,
jadi tidak ikut tertukar saat rollback. Rollback mengembalikan kode, bukan konfigurasi.

## Grup tim (bot Telegram)

Satu webhook `OPS_ALERT_WEBHOOK_URL` dipakai semua kabar operasional berikut
([`app/lib/opsAlert.ts`](app/lib/opsAlert.ts)). Isinya tidak pernah memuat nama,
email, atau nomor pembeli: yang butuh detail membuka WhatsApp admin, email admin,
atau Supabase. Alamat email yang terbawa pesan galat SDK disamarkan otomatis.

| Pesan | Asal | Jeda |
|---|---|---|
| Order e-course lunas (kelas, nominal, order ID) | `app/lib/pesananLunas.ts` | tiap order |
| Pengiriman Drive/email gagal | `app/lib/pesananLunas.ts` | sekali per jam per jenis aksi |
| Webhook Midtrans dibalas 503 | `app/api/midtrans/notification` | sekali per jam |
| Cron expire-pending / revoke-expired gagal | `app/api/cron/*` | sekali per jam per cron |
| Lead chat, pendaftaran bootcamp, atau permintaan konsultasi tidak tersimpan di mana pun | `app/api/chat-lead`, `app/api/bootcamp-registration`, `app/api/konsultasi` | sekali per jam per form |
| Deploy berhasil, gagal, tertunda, atau dibatalkan | `.github/workflows/deploy.yml` | tiap deploy |
| Deploy yang tertunda tidak berhasil diulang otomatis | `.github/workflows/ulang-deploy.yml` | tiap kejadian |
| Situs tidak membalas HTTP 200 atau berubah jadi halaman parkir, link atau gambar rusak, domain hampir habis | `Marlblue/website-ops`, `.github/workflows/` | situs tiap 15 menit, sisanya Senin |
| Cron cPanel berhenti jalan (dari tabel `cron_detak`) | `.github/workflows/cek-cron.yml` | dicek 08.10 dan 16.10 WIB |

Memasangnya:

1. Chat @BotFather, `/newbot`, salin tokennya. Undang bot ke grup tim dan kirim
   satu pesan di grup.
2. Buka `https://api.telegram.org/bot<token>/getUpdates`, salin `chat.id` grupnya
   (diawali tanda minus).
3. Isi `https://api.telegram.org/bot<token>/sendMessage?chat_id=<id>` di **dua**
   tempat: panel env cPanel (kabar dari app, lalu restart app) dan GitHub Actions
   secret `OPS_ALERT_WEBHOOK_URL` (kabar deploy). Runner tidak bisa membaca panel
   cPanel, jadi nilainya memang disimpan dua kali.
4. Periksa lewat `/api/diag/config`: `OPS_ALERT_WEBHOOK_URL` harus terisi.
5. Untuk pemeriksaan cron: jalankan `supabase/migrations/0011_detak_cron.sql` di
   Supabase SQL Editor, lalu salin `CRON_SECRET` dari panel env cPanel ke GitHub
   Actions secret dengan nama yang sama. Kalau suatu saat `CRON_SECRET` diganti,
   ganti di tiga tempat: panel cPanel, script cron di home directory, dan secret
   GitHub. Yang terlewat akan dikabarkan sebagai cron bermasalah.

Cek situs, link, dan domain dulu jalan di repo ini dan dipindah ke website-ops pada
1 Desember 2026, supaya semua situs klien dipantau dari satu tempat. Pemantau utama situs
mati adalah UptimeRobot (tiap 5 menit, kabar lewat email); workflow GitHub yang mengabari
grup. Yang tetap di sini cuma `cek-cron.yml`, karena butuh secret `CRON_SECRET`.

`next dev` sengaja tidak mengirim apa pun, walaupun nilainya terisi di `.env.local`.
Kosong berarti fitur ini mati dan yang tersisa jalur lama (WhatsApp, email, log).

## Backup Supabase

Plan Free Supabase tidak punya backup. Workflow `Backup Supabase SDBI` di repo
**Marlblue/automation** (private) menjalankan `scripts/backup-supabase.mjs` dari repo ini
setiap hari jam 03.00 WIB. Skrip itu menyalin tabel `orders`, `failed_grants`,
`afiliasi_klik`, dan `cron_detak` ke JSON, lalu workflow menyimpannya sebagai artifact
selama 90 hari. Kalau gagal, grup Telegram dikabari.

Backup-nya sengaja tidak disimpan di repo ini. Isinya data pribadi pembeli (nama, email,
nomor HP), dan repo ini publik: artifact repo publik bisa diunduh siapa pun yang login
GitHub. Sampai 30 November 2026 workflow-nya masih di sini, dan 49 backup sempat terbuka
sebelum dihapus. Jangan kembalikan backup apa pun yang memuat data pembeli ke repo ini.

Yang dicadangkan cuma data. Skemanya ada di `supabase/schema.sql`. Secret yang dipakai
(di repo automation): `SDBI_SUPABASE_URL` dan `SDBI_SUPABASE_SERVICE_ROLE_KEY`, nilainya
sama dengan `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di sini. Mengganti service role
key berarti memperbarui keduanya.

Memulihkan:

1. Repo automation > Actions > Backup Supabase SDBI > run terakhir sebelum kejadian >
   unduh artifact-nya. `ringkasan.json` menyebut jumlah baris per tabel.
2. Kalau tabelnya ikut hilang, jalankan `supabase/schema.sql` di SQL Editor dulu.
3. Per tabel, di SQL Editor (tempel isi berkas JSON-nya di antara kedua `$json$`):

   ```sql
   insert into orders
   select * from json_populate_recordset(null::orders, $json$<isi orders.json>$json$)
   on conflict (order_id) do nothing;
   ```

   `$json$` dipakai sebagai pengganti tanda kutip supaya nama yang mengandung `'`
   (misalnya Ma'ruf) tidak memotong teksnya. `on conflict do nothing` membuat baris
   yang masih ada tidak tertimpa. Ganti `order_id` dengan primary key tabelnya: `id`
   untuk `failed_grants`, `(slug, tanggal)` untuk `afiliasi_klik`, `nama` untuk
   `cron_detak`.

   Diuji 15 Oktober 2026 di PostgreSQL lokal (PGlite) dengan `supabase/schema.sql` dan
   backup produksi: pemulihan ke tabel kosong mengembalikan semua baris dengan setiap
   kolom identik, menjalankannya dua kali tidak menambah atau menimpa apa pun, dan baris
   yang dihapus satu kembali tanpa menyentuh yang lain.

Backup manual dari laptop: `node scripts/backup-supabase.mjs` (membaca `.env.local`,
hasilnya di `backup-supabase/`, yang sudah di-ignore).

## Backup Sanity

`.github/workflows/sanity-backup.yml` menyalin semua dokumen yang sudah dipublish (artikel
dan metadata gambar) ke `production.ndjson` setiap hari jam 03.30 WIB, disimpan 90 hari.
Berkas gambarnya ikut setiap tanggal 1 dan disimpan 35 hari. Draft di Studio tidak ikut.
Tanpa token, karena dataset-nya publik. Kalau gagal, grup Telegram dikabari.

Memulihkan artikel yang terhapus atau tertimpa:

1. Actions > Sanity backup > run terakhir sebelum kejadian > unduh `sanity-dokumen-*`.
2. Dari root repo ini: `pnpm exec sanity login`, lalu
   `pnpm exec sanity datasets import production.ndjson --project-id xfkkl9xn --dataset production --replace`.
   `--replace` menimpa dokumen dengan `_id` yang sama dan membiarkan yang lain; pakai
   `--missing` untuk cuma mengembalikan yang hilang tanpa menimpa apa pun.

   Diuji 15 Oktober 2026 dengan backup kalih-signature: diimpor ke dataset kosong, lalu
   104 dokumen dibandingkan satu per satu dengan `production`. Tidak ada yang hilang atau
   berbeda isinya, dan gambarnya tetap terbuka. Untuk mencoba ke dataset selain
   `production` (disarankan sebelum menimpa yang asli), tambahkan
   `--allow-assets-in-different-dataset`, karena dokumen gambarnya tercatat milik
   `production`. Dataset uji dibuat dengan `sanity datasets create <nama>` dan dihapus
   lagi dengan `sanity datasets delete <nama> --force`.

Gambar cuma perlu dipulihkan kalau project Sanity-nya sendiri hilang. Berkas di
`sanity-gambar-*` dinamai sama dengan URL CDN di field `url` dokumen
`sanity.imageAsset`, jadi tiap gambar bisa dicocokkan lagi ke artikelnya.

Backup manual dari laptop: `node scripts/backup-sanity.mjs [folder] [--gambar]`.

## Hal yang mudah terlewat

- **`NEXT_PUBLIC_*` dibekukan saat build.** Mengisinya di server tidak berpengaruh apa pun;
  harus lewat GitHub Actions Variables/Secrets.
- **`supabase/schema.sql` harus memuat hasil akhir seluruh migration.** Kalau tertinggal,
  project baru lahir dengan skema lebih tua dan fiturnya mati diam-diam, tanpa crash.
- **Rahasia produksi hidup di panel env cPanel, bukan di `.env`.** Semua
  variabel sisi server (termasuk `GOOGLE_SERVICE_ACCOUNT_KEY`) di-set di Setup Node.js
  App, dan Passenger menyuntikkannya ke proses sebelum Node hidup. `.env` di app root
  memang dikecualikan dari rsync sehingga selamat melewati deploy, tapi isinya tidak
  pernah terbaca: `@next/env` melewati kunci yang sudah ada di `process.env`, jadi nilai
  panel selalu menang. Yang ada di sana sekarang cuma salinan kedua kunci service
  account yang menganggur, dan salinan kedua kunci yang sama adalah jebakan saat
  kuncinya diputar. Pembagian lengkap ketiga tempat penyimpanan ada di kepala
  [`.env.example`](.env.example).
- **Rate limiter bersifat per-instance dan hanya di memori**: cukup untuk meredam spam
  biasa, bukan pengganti store bersama kalau suatu saat butuh tahan gelombang bot.
  Identitas pemanggilnya diambil dari ruas terakhir `x-forwarded-for`, dan itu cuma benar
  kalau di depan app hanya ada satu hop yang menambahkan ruas. **Sudah diperiksa, dan
  asumsinya benar**: dipanggil dari jaringan luar, `/api/diag/config` menjawab `ruas: 1`
  dengan alamat publik, jadi yang dihitung limiter memang pengunjung, bukan proxy.
  Yang membuatnya konklusif ada dua: satu ruas berarti ruas pertama dan terakhir adalah
  nilai yang sama, dan alamat publik (bukan `10.x` atau `172.16-31.x`) berarti yang
  terbaca bukan hop internal. Berlaku selama susunan di depan app tidak berubah:
  memasang CDN atau cache di depannya membuat ruasnya jadi dua dan membalik kesimpulan
  ini tanpa tanda apa pun dari luar, jadi periksa ulang dengan endpoint yang sama.
  Panggil dari LUAR, bukan dari dalam server: permintaan dari host ke domainnya sendiri
  belum tentu melewati pintu depan yang sama, jadi jawabannya bisa meyakinkan dan keliru.
- **Semua penjaga di memori mengandalkan satu proses Node**: rate limiter, antrean
  check-in dan klaim, penghitung tebakan klaim, dan snapshot sheet. `/api/diag/config`
  melaporkan `proses.pid`; kalau beberapa panggilan berturut-turut menjawab pid yang
  berbeda, Passenger menjalankan lebih dari satu proses dan penjaga-penjaga itu
  terbagi per proses. Check-in dan klaim masih punya lapis kedua (baca ulang setelah
  menulis), sisanya tidak.
- **Tag pemasaran (GTM) sengaja tidak dimuat di halaman yang alamatnya kredensial**
  (`/tiket`, `/akses`, `/pesanan`, `/sertifikat`) maupun layar panitia. Daftarnya di
  [`app/lib/pelacak.ts`](app/lib/pelacak.ts). Halaman baru yang membawa kode atau
  token di URL-nya wajib ditambahkan ke sana.
- **Kekuatan kunci tidak dijaga apa pun selain nilainya sendiri.** Semua rahasia
  dibandingkan konstan-waktu, jadi tidak ada yang bisa dikorek lewat waktu
  balasan, tapi kunci yang isinya tebakan tetap lolos setiap pemeriksaan lain.
  `/api/diag/config` melaporkan panjang dan ragam karakter `CRON_SECRET`,
  `BOOTCAMP_ADMIN_KEY`, dan `BOOTCAMP_CHECKIN_KEY` (tidak pernah nilainya), dan
  ikut memberi tahu kalau dua kunci bootcamp ternyata diisi sama.
- **Root `/` di-cache per-host oleh DomaiNesia**, sehingga redirect `next.config.ts` tidak
  pernah kena di sana. Itulah kenapa penanganan `www` duduk di [`proxy.ts`](proxy.ts).
