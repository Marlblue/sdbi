-- Jalankan manual, sekali, di Supabase SQL Editor untuk project yang sudah ada.
--
-- Membuang access_logs. Tabel ini hanya pernah ditulis, tidak pernah dibaca:
-- logAccess() menyisipkan satu baris setiap kali /akses/[token] dibuka, dan
-- tidak ada satu pun query SELECT terhadapnya di seluruh kode. Yang tersisa
-- hanyalah biaya — satu baris per kunjungan, berisi IP address dan user agent
-- pembeli, tanpa aturan retensi dan tanpa ada yang memanfaatkannya.
--
-- Menyimpan data pribadi yang tidak dipakai siapa pun adalah tanggung jawab
-- tanpa imbalan, jadi dibuang bersama pemanggilnya (lihat commit yang sama:
-- logAccess di app/lib/orders.ts dan blok pemanggilnya di
-- app/akses/[token]/page.tsx).
--
-- Kalau suatu saat analitik akses benar-benar dibutuhkan, buat ulang tabelnya
-- saat itu — dengan kolom yang sesuai pertanyaan yang mau dijawab, dan dengan
-- kebijakan retensi sejak awal.

drop table if exists access_logs;
