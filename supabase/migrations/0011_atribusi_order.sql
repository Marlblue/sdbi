-- Jalankan manual, sekali, di Supabase SQL Editor untuk project yang sudah ada.
--
-- Beda dengan 0010, urutan jalannya terhadap deploy TIDAK kritis: kolom ini
-- ditulis lewat update terpisah yang boleh gagal (attachAtribusi), jadi kode
-- yang ter-deploy lebih dulu tetap menerima checkout. Selama kolomnya belum
-- ada, order baru hanya kehilangan atribusinya dan konversi server terkirim
-- tanpa data pencocokan.

-- Atribusi kampanye pembeli: parameter UTM dan click id dari klik iklan
-- terakhir, cookie GA4/Meta Pixel, serta IP dan user agent saat checkout.
-- Dipakai konversi server (konversiServer.ts) dan untuk menjawab "order ini
-- datang dari kampanye mana". Bentuknya dijaga bersihkanAtribusi() di
-- app/lib/atribusi.ts, bukan oleh skema, karena parameternya bertambah
-- mengikuti platform iklan, bukan mengikuti kode ini.
alter table orders add column if not exists atribusi jsonb;
