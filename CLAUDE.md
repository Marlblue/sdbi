# Catatan untuk Claude

Baca [README.md](README.md) dulu untuk peta kode dan alur bisnisnya. Berkas ini hanya
memuat hal yang khusus berlaku saat mengedit repo ini.

## Next.js versi ini bukan yang kamu hafal

Versi ini punya breaking change: API, konvensi, dan struktur berkas bisa berbeda dari data
latihanmu. Baca panduan yang relevan di `node_modules/next/dist/docs/` sebelum menulis kode
Next apa pun. Perhatikan catatan deprecation.

## Gaya kode

- **Komentar menjelaskan _kenapa_, bukan _apa_.** Ini konvensi paling kuat di repo ini:
  hampir setiap keputusan tak-jelas punya komentar yang menerangkan alasan dan alternatif
  yang ditolak. Lihat [`next.config.ts`](next.config.ts), [`proxy.ts`](proxy.ts),
  [`supabase/schema.sql`](supabase/schema.sql). Ikuti kepadatan yang sama, jangan menambah
  komentar yang cuma mengulang kodenya.
- Bahasa Indonesia untuk teks yang dilihat pengguna dan untuk komentar pada kode yang
  disentuh tim non-teknis. Bahasa Inggris masih dipakai di sebagian kode lama; ikuti berkas
  yang sedang diedit, jangan menerjemahkan yang sudah ada.
- Tidak ada `any`. Lint ikut jadi gerbang deploy, jadi jalankan `pnpm lint` sebelum selesai.

## Gaya tulisan

Berlaku untuk semua yang kamu tulis di repo ini: komentar kode, pesan commit, dokumen,
teks yang dilihat pengguna, dan jawaban di terminal.

- **Tanpa emoji dan emotikon.** Termasuk di judul bagian, daftar poin, dan pesan commit.
  Kalau butuh penanda status di keluaran skrip, pakai kata (`OK`, `GAGAL`, `LEWAT`)
  atau tanda ASCII biasa seperti `->`.
- **Jangan pakai tanda pisah panjang (em dash).** Hampir selalu ada tanda baca yang lebih
  tepat, dan memilihnya memaksa kalimatnya jadi lebih jelas:
  - titik dua, kalau bagian berikutnya menjelaskan atau merinci yang sebelumnya
  - koma, kalau cuma sisipan pendek
  - tanda kurung, kalau isinya keterangan sampingan
  - titik, kalau sebenarnya itu memang dua kalimat

Em dash sudah dibersihkan dari seluruh repo. Yang tersisa dan memang dibiarkan: en
dash pada rentang angka (`1–4 Orang`, `Rp10–50 juta`) dan `—` sebagai penanda sel
tabel kosong di panel admin. Keduanya konvensi tipografi, bukan tanda pisah.

## Sebelum menyatakan selesai

```bash
pnpm test && pnpm lint && pnpm typecheck
```

Ketiganya dijalankan ulang di setiap pull request lewat
[`.github/workflows/ci.yml`](.github/workflows/ci.yml), dan `pnpm test` serta `pnpm lint`
juga jadi gerbang di depan build pada [`deploy.yml`](.github/workflows/deploy.yml). Jadi
kegagalan di sini artinya perubahan itu belum siap.

Kalau yang disentuh menyangkut halaman atau data Sanity, jalankan `pnpm build` juga:
sebagian besar rute di-prerender saat build, dan kesalahan query baru muncul di sana.

## Jebakan

- **Repo ini publik (sejak Juli 2026).** Semua yang di-commit terbaca siapa pun, termasuk
  setelah dihapus, begitu juga log Actions dan artifact (artifact repo publik bisa diunduh
  siapa pun yang login GitHub). Data pembeli (nama, email, nomor HP), isi form, alamat
  email pribadi, dan nilai rahasia tidak boleh masuk ke berkas, tes, komentar, log, maupun
  artifact. Ini pernah kejadian: backup Supabase berisi data pembeli tersimpan sebagai
  artifact di sini, 49 di antaranya sempat terbuka sampai 30 November 2026. Backup itu
  sekarang dijalankan dari repo `Marlblue/automation` yang private (lihat README, bagian
  Backup Supabase); jangan kembalikan ke sini. Secret GitHub tetap rahasia, dan pull
  request dari fork tidak mendapat secret.
- **Menambah gambar ke `public/` wajib diikuti `pnpm images:variants`** dan hasilnya
  di-commit. Lupa = gambar dikirim ukuran penuh, tanpa error apa pun.
- **Logika yang memutuskan uang diterima atau tidak** ada di
  [`app/lib/midtransWebhook.ts`](app/lib/midtransWebhook.ts) dan harus tetap murni,
  tanpa impor Next/Supabase/Drive, supaya tetap bisa diuji. Setiap perubahan di sana
  butuh test.
- **Menambah migration Supabase berarti ikut memperbarui `supabase/schema.sql`.** File itu
  harus selalu memuat hasil akhir seluruh migration.
- **Sheet bootcamp dibaca apa adanya sebagai sumber kebenaran.** Jangan menyalinnya ke
  database kedua; jangan mengubah judul kolom tanpa menyesuaikan konstanta header di
  [`app/lib/bootcampSheet.ts`](app/lib/bootcampSheet.ts).
- **`app/lib/localImageVariants.ts` dibuat mesin.** Jangan diedit tangan.
- Katalog dan harga course ada di kode ([`app/lib/courses.ts`](app/lib/courses.ts)), bukan
  CMS. Ini pilihan sadar, bukan kelalaian: mengubah harga memang butuh deploy.
