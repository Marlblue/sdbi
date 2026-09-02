-- Jalankan manual, sekali, di Supabase SQL Editor untuk project yang sudah ada.
--
-- Pencacah klik tautan afiliasi (/clipper-akademi dan penerusnya). Angkanya
-- dipakai untuk membandingkan dengan laporan dasbor program afiliasi: kalau
-- dasbor mereka sepi sementara tabel ini ramai, ada bahan untuk protes. Tanpa
-- hitungan sendiri, tidak ada dasar untuk membantah laporan siapa pun.
--
-- Bentuknya sengaja jadi kebalikan dari access_logs yang dibuang di 0005.
-- Tabel itu menyimpan satu baris per kunjungan berisi IP dan user agent, tanpa
-- ada yang pernah membacanya. Di sini pertanyaannya cuma satu ("berapa klik
-- per hari"), jadi yang disimpan cuma slug, tanggal, dan pencacah: tidak ada
-- data pribadi, jadi tidak ada kewajiban retensi yang menyusul, dan satu baris
-- per tautan per hari tetap kecil walau dibiarkan bertahun-tahun.
--
-- Membacanya cukup lewat SQL Editor, belum perlu halaman admin:
--   select tanggal, klik from afiliasi_klik
--   where slug = 'clipper-akademi' order by tanggal desc limit 30;
create table if not exists afiliasi_klik (
  slug text not null,
  -- Tanggal WIB, dihitung di aplikasi (app/lib/tanggal.ts). Bukan tanggal
  -- server: server bisa jalan di UTC, dan pencacah "harian" yang bergulir jam
  -- 07:00 pagi WIB tidak bisa dicocokkan dengan laporan mana pun.
  tanggal date not null,
  klik integer not null default 0,
  primary key (slug, tanggal)
);

-- RLS menyala tanpa policy, sama seperti orders dan failed_grants: hanya
-- service role key (dipakai server-side di app/lib/supabase.ts) yang bisa
-- menulis. Ini juga yang menjaga fungsi di bawah, yang sengaja BUKAN
-- `security definer`: kalau suatu saat anon key ikut dipakai di browser,
-- panggilan rpc dari sana tetap tertahan RLS dan pencacahnya tidak bisa
-- digelembungkan orang lain.
alter table afiliasi_klik enable row level security;

-- Penambahan harus atomik. Baca-lalu-tulis dari aplikasi akan saling menimpa
-- begitu dua klik datang bersamaan, dan itu justru paling mungkin terjadi tepat
-- saat tautannya sedang ramai. `on conflict do update` menyelesaikannya dalam
-- satu pernyataan, jadi tidak ada jendela balapan sama sekali.
create or replace function catat_klik_afiliasi(p_slug text, p_tanggal date)
returns void
language sql
as $$
  insert into afiliasi_klik (slug, tanggal, klik)
  values (p_slug, p_tanggal, 1)
  on conflict (slug, tanggal) do update set klik = afiliasi_klik.klik + 1;
$$;
