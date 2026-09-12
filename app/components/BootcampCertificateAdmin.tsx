'use client';

import { useState } from 'react';
import { GerbangKunciPanel, usePanelBlast } from './usePanelBlast';

/**
 * Panel admin penerbitan e-sertifikat bootcamp.
 *
 * Kembaran dari BootcampTicketAdmin, dan urutan tombolnya mengikuti urutan
 * kerja yang sama: terbitkan nomor dulu, baru blast ke peserta. Blast massal
 * selalu lewat konfirmasi yang menyebut jumlah persisnya, karena pesan WhatsApp
 * yang sudah keluar tidak bisa ditarik kembali.
 *
 * Seluruh mesinnya (gerbang kunci, penyegaran otomatis, pemecahan blast) dipakai
 * bersama lewat usePanelBlast. Yang tidak ada di panel tiket, dan karena itu
 * tetap tinggal di sini: pemilihan DASAR kepesertaan. Siapa yang berhak menerima
 * sertifikat adalah keputusan panitia, bukan keputusan kode ini.
 */

type Dasar = 'hadir' | 'lunas';

export default function BootcampCertificateAdmin() {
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
  } = usePanelBlast({ endpoint: '/api/bootcamp-sertifikat', namaKiriman: 'sertifikat' });
  const [dasar, setDasar] = useState<Dasar>('hadir');

  if (!keyReady) return <GerbangKunciPanel endpoint="/api/bootcamp-sertifikat" />;

  const lunas = registrants.filter((entry) => entry.paid);
  const hadir = registrants.filter((entry) => entry.waktuCheckin);
  const berhak = dasar === 'hadir' ? hadir : lunas;
  const belumBernomor = berhak.filter((entry) => !entry.kodeSertifikat);
  const bersertifikat = registrants.filter((entry) => entry.kodeSertifikat);
  const belumTerkirim = berhak.filter(
    (entry) => entry.kodeSertifikat && !entry.sertifikatTerkirim
  );

  return (
    <div className="space-y-6">
      {/* RINGKASAN */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Pendaftar" value={registrants.length} />
        <Stat label="Lunas" value={lunas.length} />
        <Stat label="Check-in" value={hadir.length} />
        <Stat label="Bersertifikat" value={bersertifikat.length} />
        <Stat label="Belum Dikirim" value={belumTerkirim.length} />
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
          title="Tentukan siapa yang berhak"
          desc="Pilihan ini menentukan siapa yang dapat nomor sertifikat di langkah 2, dan siapa saja yang masuk antrean blast di langkah 3."
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <PilihanDasar
              aktif={dasar === 'hadir'}
              label="Yang hadir"
              desc="Ada stempel check-in di pintu"
              jumlah={hadir.length}
              onClick={() => setDasar('hadir')}
            />
            <PilihanDasar
              aktif={dasar === 'lunas'}
              label="Semua yang lunas"
              desc="Termasuk yang tidak datang"
              jumlah={lunas.length}
              onClick={() => setDasar('lunas')}
            />
          </div>
        </Step>

        <Step
          number={2}
          title="Terbitkan nomor sertifikat"
          desc={`Memberi nomor sertifikat ke ${belumBernomor.length} peserta yang berhak dan belum punya. Aman diulang: nomor yang sudah terbit tidak pernah diacak ulang.`}
        >
          <button
            type="button"
            disabled={busy !== null || belumBernomor.length === 0}
            onClick={async () => {
              const data = await call({ aksi: 'terbitkan', dasar }, 'terbitkan');
              if (data?.ok) {
                setNotice({
                  tone: 'ok',
                  text:
                    data.issued === 0
                      ? 'Semua peserta yang berhak sudah punya nomor sertifikat.'
                      : `${data.issued} nomor sertifikat baru diterbitkan.`,
                });
              }
            }}
            className="bg-[#01072b] text-white font-semibold px-5 py-3 rounded-lg hover:bg-[#01072b]/90 transition-colors disabled:opacity-50"
          >
            {busy === 'terbitkan'
              ? 'Memproses…'
              : belumBernomor.length === 0
                ? 'Semua sudah bernomor'
                : `Terbitkan ${belumBernomor.length} Nomor`}
          </button>
        </Step>

        <Step
          number={3}
          title="Kirim ke peserta"
          desc="Mengirim tautan e-sertifikat lewat WhatsApp ke peserta berhak yang belum pernah menerimanya."
        >
          <button
            type="button"
            disabled={busy !== null || belumTerkirim.length === 0}
            onClick={async () => {
              const konfirmasi = window.confirm(
                `Kirim e-sertifikat ke ${belumTerkirim.length} peserta sekarang?\n\n` +
                  'Pesan WhatsApp yang sudah terkirim tidak bisa ditarik kembali.'
              );
              if (!konfirmasi) return;

              await kirimBertahap(belumTerkirim.map((entry) => entry.rowNumber), { dasar });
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
          <h2 className="text-sm leading-5 font-bold text-[#01072b] mb-3">
            Hasil Pengiriman Terakhir
          </h2>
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
          <table className="w-full text-sm leading-5 min-w-[760px]">
            <thead>
              <tr className="text-left text-[11px] tracking-[0.1em] uppercase text-[#46464e] border-b border-[#E2E8F0]">
                <th className="px-5 py-3 font-semibold">Nama</th>
                <th className="px-3 py-3 font-semibold">WhatsApp</th>
                <th className="px-3 py-3 font-semibold">Check-in</th>
                <th className="px-3 py-3 font-semibold">Nomor Sertifikat</th>
                <th className="px-3 py-3 font-semibold">Terkirim</th>
                <th className="px-5 py-3 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {registrants.map((entry) => (
                <tr key={entry.rowNumber} className="border-b border-[#E2E8F0]/70 last:border-0">
                  <td className="px-5 py-3 font-semibold text-[#01072b]">{entry.nama}</td>
                  <td className="px-3 py-3 text-[#46464e]">{entry.whatsapp}</td>
                  <td className="px-3 py-3">
                    {entry.waktuCheckin ? (
                      <span className="text-[#047857] font-semibold">{entry.waktuCheckin}</span>
                    ) : (
                      <span className="text-[#94A3B8]">
                        {entry.paid ? 'Tidak hadir' : entry.statusPembayaran || '—'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-[#01072b]">
                    {entry.kodeSertifikat ? (
                      <a
                        href={`/sertifikat/${entry.kodeSertifikat}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-4"
                      >
                        {entry.nomorSertifikat || entry.kodeSertifikat}
                      </a>
                    ) : (
                      <span className="text-[#94A3B8]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-[#46464e]">{entry.sertifikatTerkirim || '—'}</td>
                  <td className="px-5 py-3 text-right">
                    {entry.kodeSertifikat && (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={async () => {
                          if (!window.confirm(`Kirim ulang sertifikat ke ${entry.nama}?`)) return;
                          const data = await call(
                            { aksi: 'kirim', dasar, baris: [entry.rowNumber] },
                            `kirim-${entry.rowNumber}`
                          );
                          if (data?.ok) {
                            setNotice({
                              tone: data.gagal ? 'bad' : 'ok',
                              text: data.gagal
                                ? `Gagal mengirim ke ${entry.nama}.`
                                : `Sertifikat dikirim ulang ke ${entry.nama}.`,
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
                  <td colSpan={6} className="px-5 py-10 text-center text-[#46464e]">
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

function PilihanDasar({
  aktif,
  label,
  desc,
  jumlah,
  onClick,
}: {
  aktif: boolean;
  label: string;
  desc: string;
  jumlah: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={`flex-1 text-left rounded-lg border px-4 py-3 transition-colors ${
        aktif
          ? 'border-[#01072b] bg-[#01072b]/5'
          : 'border-[#CBD5E1] hover:border-[#94A3B8] bg-white'
      }`}
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-bold text-[#01072b]">{label}</span>
        <span className="text-sm font-semibold text-[#46464e]">{jumlah} orang</span>
      </span>
      <span className="block text-xs leading-4 text-[#46464e] mt-0.5">{desc}</span>
    </button>
  );
}

/**
 * Penanda bahwa angka di layar masih hidup: begitu panel menyegarkan diri
 * sendiri, tidak ada lagi tindakan memuat ulang yang membuktikan datanya baru.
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
