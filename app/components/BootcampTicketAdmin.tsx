'use client';

import { GerbangKunciPanel, usePanelBlast } from './usePanelBlast';

/**
 * Panel admin penerbitan e-tiket bootcamp.
 *
 * Urutan tombolnya sengaja mengikuti urutan kerja yang aman: terbitkan kode dulu,
 * baru blast ke peserta. Blast massal selalu lewat konfirmasi yang menyebut jumlah
 * persisnya, karena pesan WhatsApp yang sudah keluar tidak bisa ditarik kembali.
 *
 * Gerbang kunci, penyegaran otomatis, dan pemecahan blast jadi potongan ada di
 * usePanelBlast, dipakai bersama panel sertifikat. Yang tersisa di berkas ini
 * cuma yang memang khas tiket: kolom tabelnya dan siapa yang dihitung berhak.
 */
export default function BootcampTicketAdmin() {
  const {
    keyReady,
    keluar,
    registrants,
    busy,
    notice,
    setNotice,
    outcomes,
    lastSync,
    syncFailed,
    call,
    kirimBertahap,
  } = usePanelBlast({ endpoint: '/api/bootcamp-tiket', namaKiriman: 'tiket' });

  if (!keyReady) return <GerbangKunciPanel endpoint="/api/bootcamp-tiket" />;

  const lunas = registrants.filter((entry) => entry.paid);
  const berkode = lunas.filter((entry) => entry.kodeTiket);
  const belumTerkirim = berkode.filter((entry) => !entry.tiketTerkirim);
  const hadir = registrants.filter((entry) => entry.waktuCheckin);

  return (
    <div className="space-y-6">
      {/* RINGKASAN */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Pendaftar" value={registrants.length} />
        <Stat label="Lunas" value={lunas.length} />
        <Stat label="Punya Kode" value={berkode.length} />
        <Stat label="Belum Dikirim" value={belumTerkirim.length} />
        <Stat label="Check-in" value={hadir.length} />
      </div>

      {notice && (
        <p
          className={`text-sm leading-5 rounded-lg px-4 py-3 border ${
            notice.tone === 'ok'
              ? 'bg-[#10B981]/10 border-[#10B981]/40 text-[#047857]'
              : 'bg-[#EF4444]/10 border-[#EF4444]/40 text-[#B91C1C]'
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* AKSI */}
      <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-5 md:p-6 space-y-5">
        <Step
          number={1}
          title="Terbitkan kode tiket"
          desc="Memberi kode tiket ke setiap peserta yang di sheet sudah bertanda lunas dan belum punya kode. Aman diulang."
        >
          <button
            type="button"
            disabled={busy !== null}
            onClick={async () => {
              const data = await call({ aksi: 'terbitkan' }, 'terbitkan');
              if (data?.ok) {
                setNotice({
                  tone: 'ok',
                  text:
                    data.issued === 0
                      ? 'Semua peserta lunas sudah punya kode tiket.'
                      : `${data.issued} kode tiket baru diterbitkan.`,
                });
              }
            }}
            className="bg-[#01072b] text-white font-semibold px-5 py-3 rounded-lg hover:bg-[#01072b]/90 transition-colors disabled:opacity-50"
          >
            {busy === 'terbitkan' ? 'Memproses…' : 'Terbitkan Kode'}
          </button>
        </Step>

        <Step
          number={2}
          title="Kirim ke peserta"
          desc="Mengirim e-tiket lewat WhatsApp ke peserta lunas yang belum pernah menerimanya."
        >
          <button
            type="button"
            disabled={busy !== null || belumTerkirim.length === 0}
            onClick={async () => {
              const konfirmasi = window.confirm(
                `Kirim e-tiket ke ${belumTerkirim.length} peserta sekarang?\n\n` +
                  'Pesan WhatsApp yang sudah terkirim tidak bisa ditarik kembali.'
              );
              if (!konfirmasi) return;

              await kirimBertahap(belumTerkirim.map((entry) => entry.rowNumber));
            }}
            className="bg-[#10B981] text-white font-semibold px-5 py-3 rounded-lg hover:bg-[#059669] transition-colors disabled:opacity-50"
          >
            {busy === 'kirim'
              ? 'Mengirim…'
              : belumTerkirim.length === 0
                ? 'Tidak ada yang perlu dikirim'
                : `Kirim ke ${belumTerkirim.length} Peserta`}
          </button>
        </Step>
      </div>

      {/* HASIL PENGIRIMAN TERAKHIR */}
      {outcomes.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm p-5">
          <h2 className="text-sm leading-5 font-bold text-[#01072b] mb-3">Hasil Pengiriman Terakhir</h2>
          <ul className="divide-y divide-[#E2E8F0] text-sm leading-5">
            {outcomes.map((item) => (
              <li key={`${item.rowNumber}-${item.target}`} className="py-2">
                <span className={item.ok ? 'text-[#047857]' : 'text-[#B91C1C]'}>
                  {item.ok ? 'OK' : 'GAGAL'} {item.nama} · {item.target}
                </span>
                {item.error && <span className="block text-xs text-[#B91C1C]">{item.error}</span>}
                {item.catatan && <span className="block text-xs text-[#7f5600]">{item.catatan}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* DAFTAR PESERTA */}
      <div className="bg-white rounded-2xl border border-[#01072b]/15 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-sm leading-5 font-bold text-[#01072b] shrink-0">Peserta</h2>
          <div className="flex items-center gap-3 min-w-0">
            <StatusSegar gagal={syncFailed} jam={lastSync} />
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void call({ aksi: 'daftar' }, 'daftar')}
              className="shrink-0 text-sm leading-5 text-[#46464e] underline underline-offset-4 hover:text-[#01072b] disabled:opacity-50"
            >
              {busy === 'daftar' ? 'Memuat…' : 'Muat ulang'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm leading-5 min-w-[720px]">
            <thead>
              <tr className="text-left text-[11px] tracking-[0.1em] uppercase text-[#46464e] border-b border-[#E2E8F0]">
                <th className="px-5 py-3 font-semibold">Nama</th>
                <th className="px-3 py-3 font-semibold">WhatsApp</th>
                <th className="px-3 py-3 font-semibold">Bayar</th>
                <th className="px-3 py-3 font-semibold">Kode Tiket</th>
                <th className="px-3 py-3 font-semibold">Terkirim</th>
                <th className="px-3 py-3 font-semibold">Check-in</th>
                <th className="px-5 py-3 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {registrants.map((entry) => (
                <tr key={entry.rowNumber} className="border-b border-[#E2E8F0]/70 last:border-0">
                  <td className="px-5 py-3 font-semibold text-[#01072b]">{entry.nama}</td>
                  <td className="px-3 py-3 text-[#46464e]">{entry.whatsapp}</td>
                  <td className="px-3 py-3">
                    <span className={entry.paid ? 'text-[#047857] font-semibold' : 'text-[#94A3B8]'}>
                      {entry.paid ? 'Lunas' : entry.statusPembayaran || '—'}
                    </span>
                  </td>
                  <td className="px-3 py-3 tracking-[0.08em] text-[#01072b]">
                    {entry.kodeTiket ? (
                      <a
                        href={`/tiket/${entry.kodeTiket}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-4"
                      >
                        {entry.kodeTiket}
                      </a>
                    ) : (
                      <span className="text-[#94A3B8]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-[#46464e]">{entry.tiketTerkirim || '—'}</td>
                  <td className="px-3 py-3 text-[#46464e]">{entry.waktuCheckin || '—'}</td>
                  <td className="px-5 py-3 text-right">
                    {entry.paid && entry.kodeTiket && (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={async () => {
                          if (!window.confirm(`Kirim ulang tiket ke ${entry.nama}?`)) return;
                          const data = await call(
                            { aksi: 'kirim', baris: [entry.rowNumber] },
                            `kirim-${entry.rowNumber}`
                          );
                          if (data?.ok) {
                            setNotice({
                              tone: data.gagal ? 'bad' : 'ok',
                              text: data.gagal
                                ? `Gagal mengirim ke ${entry.nama}.`
                                : `Tiket dikirim ulang ke ${entry.nama}.`,
                            });
                          }
                        }}
                        className="text-[#01072b] underline underline-offset-4 disabled:opacity-50 whitespace-nowrap"
                      >
                        {busy === `kirim-${entry.rowNumber}` ? 'Mengirim…' : 'Kirim ulang'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {registrants.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-[#46464e]">
                    {busy === 'daftar' ? 'Memuat data peserta…' : 'Belum ada data peserta.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <button
        type="button"
        onClick={keluar}
        className="text-sm leading-5 text-[#46464e] underline underline-offset-4 hover:text-[#01072b] py-2"
      >
        Keluar
      </button>
    </div>
  );
}

/**
 * Penanda bahwa angka di layar masih hidup.
 *
 * Bukan hiasan: begitu panel menyegarkan diri sendiri, tidak ada lagi tindakan
 * memuat ulang yang membuktikan datanya baru. Kalau penyegaran diam-diam mati
 * (WiFi putus, sesi kedaluwarsa), layar yang beku terlihat persis sama seperti
 * layar yang tidak ada perubahan apa pun, dan itulah yang harus dibedakan di sini.
 */
function StatusSegar({ gagal, jam }: { gagal: boolean; jam: string | null }) {
  if (gagal) {
    return (
      <span className="flex items-center gap-1.5 text-xs leading-4 text-[#B91C1C] min-w-0">
        <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] shrink-0" />
        <span className="truncate">Tidak tersambung{jam ? ` (angka per ${jam})` : ''}</span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-xs leading-4 text-[#46464e] min-w-0">
      <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0 animate-pulse" />
      <span className="truncate">{jam ? `Otomatis · ${jam}` : 'Menyambung…'}</span>
    </span>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-xl border border-[#01072b]/15 px-4 py-3">
      <p className="text-[11px] leading-4 tracking-[0.1em] uppercase text-[#46464e] font-semibold">
        {label}
      </p>
      <p className="text-2xl leading-8 font-bold text-[#01072b] mt-0.5">{value}</p>
    </div>
  );
}

function Step({
  number,
  title,
  desc,
  children,
}: {
  number: number;
  title: string;
  desc: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4 pb-5 border-b border-[#E2E8F0] last:border-0 last:pb-0">
      <span className="shrink-0 w-8 h-8 rounded-full bg-[#01072b] text-white font-bold flex items-center justify-center text-sm">
        {number}
      </span>
      <div className="flex-grow min-w-0">
        <h3 className="font-bold text-[#01072b] mb-1">{title}</h3>
        <p className="text-sm leading-5 text-[#46464e] mb-3">{desc}</p>
        {children}
      </div>
    </div>
  );
}
