-- Jalankan ini di Supabase SQL Editor (Project → SQL Editor) sekali per project.
--
-- PENTING: file ini harus memuat hasil akhir dari SELURUH file di
-- supabase/migrations/. Setiap kali menambah migration baru, lipat juga
-- perubahannya ke sini — kalau tidak, project baru yang dibuat dari file ini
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
  pending_notified_at timestamptz
);

create index if not exists orders_access_token_idx on orders (access_token);
create index if not exists orders_expiry_revoke_idx
  on orders (access_expires_at)
  where status = 'paid' and drive_access_revoked = false;

create table if not exists failed_grants (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references orders (order_id),
  customer_email text not null,
  drive_file_id text not null,
  action text not null check (action in ('grant', 'revoke')),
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
