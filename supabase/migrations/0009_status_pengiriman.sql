-- Jalankan manual, sekali, di Supabase SQL Editor untuk project yang sudah ada.
-- WAJIB dijalankan SEBELUM kode yang memakainya ter-deploy: kode itu membaca
-- kolom yang kosong sebagai "belum dikirim", jadi tanpa backfill di bawah
-- setiap notifikasi ulang Midtrans akan mengirim ulang email akses lama.
--
-- Status `paid` sebelumnya dipakai sekaligus sebagai bukti bahwa email akses
-- dan izin Drive sudah dikirim. Keduanya terjadi SETELAH baris ditandai lunas,
-- jadi proses yang mati di antaranya (restart Passenger, deploy) meninggalkan
-- pembeli lunas tanpa akses, dan notifikasi ulang Midtrans berhenti di
-- pemeriksaan `status = 'paid'` tanpa mengulang apa pun. Dua kolom ini membuat
-- setiap langkah pengiriman bisa diulang sampai benar-benar tercatat selesai.
alter table orders add column if not exists access_email_sent_at timestamptz;
alter table orders add column if not exists drive_granted_at timestamptz;

-- Id izin yang dikembalikan Drive saat grant. Dengan ini pencabutan menghapus
-- izinnya langsung, bukan menelusuri seluruh daftar izin folder yang tumbuh
-- satu baris per pembeli.
alter table orders add column if not exists drive_permission_id text;

-- Order lunas yang sudah ada dianggap sudah terkirim. Kegagalan lamanya sudah
-- tercatat di failed_grants dan diurus manual dari sana; menandainya "belum"
-- justru membuat sapuan cron mengirim ulang email ke semua pembeli lama.
update orders
set access_email_sent_at = coalesce(access_email_sent_at, paid_at),
    drive_granted_at = coalesce(drive_granted_at, paid_at)
where status = 'paid';

-- Sapuan pengiriman tertunda di /api/cron/expire-pending.
create index if not exists orders_pengiriman_tertunda_idx
  on orders (paid_at)
  where status = 'paid' and (access_email_sent_at is null or drive_granted_at is null);

-- Email akses yang gagal terkirim sebelumnya cuma jadi satu baris log, karena
-- SDK Resend mengembalikan galat alih-alih melemparnya. Sekarang dicatat di
-- tabel yang sama dengan kegagalan Drive supaya ada satu tempat untuk diperiksa.
alter table failed_grants drop constraint if exists failed_grants_action_check;
alter table failed_grants
  add constraint failed_grants_action_check check (action in ('grant', 'revoke', 'email'));
