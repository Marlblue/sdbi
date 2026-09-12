-- Jalankan manual, sekali, di Supabase SQL Editor untuk project yang sudah ada.
--
-- Membuang orders_access_token_idx. Kolom `access_token` sudah dideklarasikan
-- `unique`, dan Postgres membuat index sendiri untuk menegakkan constraint itu,
-- jadi index kedua di atas kolom yang sama tidak pernah terpilih oleh perencana
-- tapi tetap dibayar: ia ikut dipelihara pada setiap insert dan update `orders`,
-- dan menempati ruangnya sendiri.
--
-- Pencarian yang memakainya tidak kehilangan apa pun. getOrderByAccessToken()
-- di app/lib/orders.ts menanyakan `where access_token = $1`, dan index milik
-- constraint unique melayani bentuk itu persis sama.

drop index if exists orders_access_token_idx;
