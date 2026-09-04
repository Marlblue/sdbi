-- Jalankan manual, sekali, di Supabase SQL Editor untuk project yang sudah ada.
--
-- Index untuk sapuan order pending yang jendela bayarnya sudah lewat
-- (app/lib/orders.ts -> markExpiredPendingOrdersFailed, dipanggil cron tiap
-- jam lewat /api/cron/expire-pending).
--
-- Sebelum ini satu-satunya index di `orders` yang menyaring status adalah
-- orders_expiry_revoke_idx, dan itu partial `where status = 'paid'`, jadi
-- justru tidak terpakai oleh sapuan yang mencari 'pending'. Yang tersisa buat
-- Postgres adalah seq scan atas seluruh tabel, tiap jam, selamanya. Sekarang
-- tidak terasa; yang membuatnya layak dipasang sekarang adalah bahwa nanti
-- juga tidak akan terasa, sampai tabelnya cukup besar untuk terasa sekaligus.
--
-- Partial `where status = 'pending'`, bukan index biasa atas kolomnya: order
-- pending adalah bagian yang kecil dan tidak menumpuk (tiap barisnya cepat
-- pindah ke 'paid' atau 'failed'), jadi indexnya ikut tetap kecil sementara
-- ribuan baris 'paid' yang tidak pernah dicari sapuan ini tidak ikut masuk.
--
-- Dua kolomnya karena kondisinya memang dua cabang: `payment_expires_at` untuk
-- order yang punya tenggat dari Midtrans, `created_at` untuk yang tidak pernah
-- sampai ke penerbitan VA sehingga tenggatnya null.
create index if not exists orders_pending_expiry_idx
  on orders (payment_expires_at, created_at)
  where status = 'pending';
