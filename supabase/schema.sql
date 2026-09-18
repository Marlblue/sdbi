-- Jalankan ini di Supabase SQL Editor (Project -> SQL Editor) sekali per project.
--
-- PENTING: file ini harus memuat hasil akhir dari SELURUH file di
-- supabase/migrations/. Setiap kali menambah migration baru, lipat juga
-- perubahannya ke sini. Kalau tidak, project baru yang dibuat dari file ini
-- akan lahir dengan skema yang lebih tua dari yang dibutuhkan kode, dan
-- kegagalannya tidak berisik: kolom yang hilang hanya bikin fitur diam-diam
-- mati, bukan bikin app crash.
create table if not exists orders (
  order_id text primary key,
  slug text not null,
  course_title text not null,
  amount integer not null,
  customer_name text,
  customer_email text not null,
  customer_phone text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  access_token text unique,
  access_expires_at timestamptz,
  drive_access_revoked boolean not null default false,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  -- Pemulihan pembayaran (0004_payment_recovery.sql). Halaman Snap milik
  -- Midtrans untuk transaksi yang sama, supaya pembeli bisa kembali ke
  -- pembayaran yang belum selesai lewat /pesanan/[orderId].
  snap_redirect_url text,
  payment_expires_at timestamptz,
  -- Diisi sekali oleh webhook saat VA terbit. Ini juga penjaga idempotensi
  -- email "selesaikan pembayaran": update kondisional `is null` yang menahan
  -- retry notifikasi Midtrans agar tidak mengirim pengingat berkali-kali.
  pending_notified_at timestamptz,
  -- Status pengiriman (0009_status_pengiriman.sql). `paid` hanya berarti uang
  -- diterima; dua kolom ini yang mencatat email akses dan izin Drive benar-benar
  -- sudah sampai, supaya langkah yang terputus bisa diulang webhook atau cron.
  access_email_sent_at timestamptz,
  drive_granted_at timestamptz,
  -- Id izin dari Drive, dipakai pencabutan untuk menghapus langsung.
  drive_permission_id text,
  -- Refund dan kunci pengiriman (0010_refund_dan_kunci_pengiriman.sql).
  -- Diisi webhook pada notifikasi refund/chargeback pertama. Refund penuh juga
  -- memotong access_expires_at ke saat itu, sehingga cron revoke mencabut Drive.
  refunded_at timestamptz,
  -- Klaim atomik atas pengiriman susulan, supaya webhook dan cron tidak
  -- mengirim email akses yang sama. Batas waktu, jadi lepas sendiri.
  pengiriman_dikunci_sampai timestamptz
);

-- Tidak ada index terpisah untuk `access_token`: deklarasi `unique` di atas
-- sudah membuatkan satu, dan itu yang melayani getOrderByAccessToken(). Yang
-- pernah berdiri di sini (orders_access_token_idx) dibuang di 0008 karena cuma
-- menggandakan index yang sama dan ikut dipelihara tiap insert.
create index if not exists orders_expiry_revoke_idx
  on orders (access_expires_at)
  where status = 'paid' and drive_access_revoked = false;
-- Sapuan order pending yang jendela bayarnya lewat (0007). Partial `pending`
-- karena index di atas partial `paid`, jadi tidak satu pun index lain yang bisa
-- dipakai sapuan itu dan Postgres jatuh ke seq scan tiap jam.
create index if not exists orders_pending_expiry_idx
  on orders (payment_expires_at, created_at)
  where status = 'pending';
-- Sapuan pengiriman tertunda (0009, diganti di 0010 supaya ikut memuat
-- access_expires_at: order yang aksesnya sudah berakhir tidak dikirim ulang).
create index if not exists orders_pengiriman_tertunda_idx
  on orders (paid_at, access_expires_at)
  where status = 'paid' and (access_email_sent_at is null or drive_granted_at is null);

create table if not exists failed_grants (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references orders (order_id),
  customer_email text not null,
  drive_file_id text not null,
  -- Nama constraint ditulis eksplisit supaya sama dengan yang dibuat ulang 0009.
  action text not null constraint failed_grants_action_check check (action in ('grant', 'revoke', 'email')),
  error_message text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists failed_grants_order_id_idx on failed_grants (order_id);
create index if not exists failed_grants_unresolved_idx on failed_grants (resolved) where resolved = false;

-- RLS stays enabled with no policies: only the service role key (used
-- server-side in app/lib/supabase.ts) can read/write these tables.
alter table orders enable row level security;
alter table failed_grants enable row level security;

-- Pencacah klik tautan afiliasi (0006_afiliasi_klik.sql). Agregat harian, bukan
-- satu baris per klik: pertanyaannya cuma "berapa klik per hari", jadi tidak ada
-- IP atau user agent yang ikut tersimpan. Ini pelajaran dari access_logs yang
-- dibuang di 0005, yang menyimpan data pribadi per kunjungan tanpa ada yang
-- pernah membacanya. `tanggal` diisi tanggal WIB yang dihitung aplikasi, bukan
-- tanggal server, supaya harinya tidak bergulir jam 07:00 pagi.
create table if not exists afiliasi_klik (
  slug text not null,
  tanggal date not null,
  klik integer not null default 0,
  primary key (slug, tanggal)
);

alter table afiliasi_klik enable row level security;

-- Sengaja bukan `security definer`: RLS di atas yang menahan panggilan rpc dari
-- anon key, supaya pencacahnya tidak bisa digelembungkan dari browser. Atomik
-- lewat `on conflict do update`, karena baca-lalu-tulis dari aplikasi akan
-- saling menimpa persis saat tautannya sedang ramai.
create or replace function catat_klik_afiliasi(p_slug text, p_tanggal date)
returns void
language sql
as $$
  insert into afiliasi_klik (slug, tanggal, klik)
  values (p_slug, p_tanggal, 1)
  on conflict (slug, tanggal) do update set klik = afiliasi_klik.klik + 1;
$$;

-- Detak cron (0011_detak_cron.sql): kapan tiap sapuan terakhir selesai jalan,
-- dibaca /api/cron/kesehatan untuk mengetahui cron cPanel yang berhenti diam-diam.
-- Satu baris per cron, ditimpa tiap kali jalan.
create table if not exists cron_detak (
  nama text primary key,
  terakhir timestamptz not null
);

alter table cron_detak enable row level security;
