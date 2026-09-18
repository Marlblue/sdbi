-- Jalankan manual, sekali, di Supabase SQL Editor untuk project yang sudah ada.
-- Aman dijalankan sebelum atau sesudah kodenya ter-deploy: selama tabelnya
-- belum ada, cron tetap jalan (pencatatannya cuma gagal dan tercatat di log),
-- dan /api/cron/kesehatan melaporkan tabelnya belum dibuat.

-- Detak cron: kapan tiap sapuan terakhir selesai jalan. Tanpa ini, cron cPanel
-- yang berhenti (script terhapus, CRON_SECRET diganti di panel tapi tidak di
-- script sehingga setiap panggilan dibalas 401) tidak meninggalkan tanda apa
-- pun: akses Drive yang habis masa tidak pernah dicabut dan pembayaran yang
-- notifikasinya hilang tidak pernah tersusul. Satu baris per cron, ditimpa tiap
-- kali jalan, jadi tabelnya tidak pernah tumbuh.
create table if not exists cron_detak (
  nama text primary key,
  terakhir timestamptz not null
);

alter table cron_detak enable row level security;
