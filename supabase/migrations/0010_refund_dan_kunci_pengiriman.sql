-- Jalankan manual, sekali, di Supabase SQL Editor untuk project yang sudah ada.
-- WAJIB dijalankan SEBELUM kode yang memakainya ter-deploy: webhook dan sapuan
-- cron menulis kedua kolom ini, dan PostgREST menolak seluruh update yang
-- menyebut kolom yang tidak ada.

-- Refund dan chargeback. Sebelumnya notifikasi `refund`/`chargeback` untuk order
-- lunas berhenti di pemeriksaan `status = 'paid'` tanpa mencatat apa pun, jadi
-- pembeli yang uangnya ditarik kembali tetap memegang akses setahun penuh dan
-- tidak ada satu baris pun yang menunjukkannya. Diisi webhook pada notifikasi
-- pembatalan pertama, penuh maupun sebagian.
alter table orders add column if not exists refunded_at timestamptz;

-- Klaim atomik atas pengiriman (izin Drive + email akses) untuk satu order.
-- Webhook susulan dan sapuan cron sama-sama bisa melihat langkah yang belum
-- tercatat selesai pada detik yang sama, dan tanpa klaim ini keduanya mengirim
-- email akses yang sama. Berisi batas waktu, bukan boolean, supaya klaim milik
-- proses yang mati di tengah jalan lepas sendiri.
alter table orders add column if not exists pengiriman_dikunci_sampai timestamptz;

-- Sapuan pengiriman tertunda sekarang juga melewati order yang aksesnya sudah
-- berakhir (refund penuh), jadi index lamanya diganti dengan yang ikut memuat
-- access_expires_at.
drop index if exists orders_pengiriman_tertunda_idx;
create index if not exists orders_pengiriman_tertunda_idx
  on orders (paid_at, access_expires_at)
  where status = 'paid' and (access_email_sent_at is null or drive_granted_at is null);
