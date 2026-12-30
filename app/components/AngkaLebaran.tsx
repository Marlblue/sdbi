'use client';

import { useState } from 'react';
import type { UcapanMasa } from '../lib/lebaran';

// Tiap baris tepat lima kolom, sama dengan jumlah gulungannya, supaya semua kolom berputar
// berbarengan seperti mesin skor. Angkanya sama dengan statistik di Hero; kalau di sana
// berubah, di sini ikut diubah.
const ANGKA: { kolom: string[]; ket: string }[] = [
  { kolom: ['1', '0', 'r', 'b', '+'], ket: 'peserta terlatih' },
  { kolom: ['+', '3', '0', '0', '%'], ket: 'kenaikan leads' },
  { kolom: ['5', '0', '0', '+', ''], ket: 'perusahaan & institusi' },
  { kolom: ['', '9', '8', '%', ''], ket: 'kepuasan klien' },
];

function Putaran() {
  return (
    <>
      <span className="al-skor">
        {[0, 1, 2, 3, 4].map((k) => (
          <span key={k} className="al-kolom">
            <span className="al-pita" style={{ animationDelay: `${k * 35}ms` }}>
              {ANGKA.map(({ kolom }, i) => (
                <span key={i} className={kolom[0] && !kolom[4] ? 'al-geser' : undefined}>
                  {kolom[k] === '%' ? <small>%</small> : kolom[k]}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
      <span className="al-ket">
        {ANGKA.map(({ ket }, i) => (
          <span key={ket} style={{ animationDelay: `${120 + i * 690}ms` }}>{ket}</span>
        ))}
      </span>
    </>
  );
}

/**
 * Ucapan Idulfitri selama masanya (app/lib/lebaran.ts): angka kebanggaan SDBI berputar seperti
 * mesin skor, lalu berhenti di satu angka yang bukan prestasi siapa pun, yaitu tahun Hijriahnya.
 *
 * Sengaja tanpa ketupat, bulan sabit, atau lentera: hasilnya bisa jadi milik merek mana pun.
 * Akhiran "0-0, kosong-kosong" juga pernah dicoba dan dibuang karena tidak dipahami.
 *
 * Seluruh geraknya CSS, jadi sudah jalan sebelum hidrasi dan tanpa JavaScript pun berhenti di
 * keadaan akhir yang benar. State-nya cuma untuk mengulang saat angkanya diketuk.
 *
 * `ringkas` untuk /contact-us: pita pendek tanpa putaran, karena pengunjung linkhub datang
 * dari bio untuk mengeklik tautan.
 */
export default function AngkaLebaran({ ucapan: { hijriah, libur }, ringkas = false }: { ucapan: UcapanMasa; ringkas?: boolean }) {
  const [ulang, setUlang] = useState(0);
  return (
    <section aria-label="Ucapan Idulfitri" className={`al ${ringkas ? 'al-ringkas' : ''}`}>
      <style>{GAYA}</style>
      {!ringkas && <span key={`latar-${ulang}`} aria-hidden="true" className="al-latar" />}
      <button type="button" onClick={() => setUlang((n) => n + 1)} aria-label="Putar ulang animasi angka" className="al-tombol">
        <span key={ulang} aria-hidden="true" className="contents">
          {!ringkas && <Putaran />}
          <span className="al-tahun">
            {!ringkas && [-3, -2, -1, 1, 2, 3].map((n) => (
              <span key={n} className="al-gema" style={{ '--n': n, '--pudar': 0.95 - Math.abs(n) * 0.25 } as React.CSSProperties}>
                {hijriah}<b>H</b>
              </span>
            ))}
            <span className="al-hentak">
              {[...String(hijriah)].map((digit, k) => (
                <span key={k} className="al-digit" style={{ '--k': k } as React.CSSProperties}>{digit}</span>
              ))}
              {/* H datang sedikit terlambat dari irama digitnya: jeda itu yang membuatnya jadi puncak. */}
              <b className="al-digit" style={{ '--k': 4.8 } as React.CSSProperties}>H</b>
            </span>
          </span>
        </span>
      </button>
      <div className="al-teks">
        {/* Tahunnya ditulis ulang untuk pembaca layar, karena angka animasinya aria-hidden. */}
        <h2>Selamat Idulfitri<span className="sr-only"> {hijriah} H</span></h2>
        {ringkas && <p>Mohon maaf lahir dan batin.</p>}
        {libur && <p>{libur}</p>}
      </div>
    </section>
  );
}

// Putaran 2,9 detik: tiap angka diam sekitar setengah detik dan pindahnya cuma 0,2 detik. Jeda
// antarkolom sengaja kecil (35ms); dengan 70ms kolom terakhir baru berhenti saat kolom pertama
// sudah pergi lagi, jadi angkanya tidak pernah utuh. Latar oranye meledak saat angka terakhir
// pergi (2,66 detik), digit tahunnya menghantam satu per satu mulai 3 detik, dan gemanya melesat
// tepat saat H mendarat (3,8 detik). Mengubah satu waktu berarti menggeser yang lain.
const GAYA = `
.al {
  --f: min(27vw, 46svh); --g: min(28.5vw, 50svh); --tinggi: 1; --mulai: 2.75s;
  position: relative; isolation: isolate; overflow: hidden;
  display: flex; flex-direction: column;
  min-height: calc(100svh - 100px);
  background: #0A1E3F; color: #0A1E3F;
}
/* Potret: lebarnya sudah habis, jadi angkanya ditinggikan supaya tetap raksasa. */
@media (max-aspect-ratio: 1/1) { .al { --tinggi: 1.4; } }
@media (min-width: 768px) { .al { min-height: calc(100svh - 120px); } }
@media (min-width: 1024px) { .al { min-height: calc(100svh - 132px); } }
.al-latar { position: absolute; inset: 0; z-index: -1; background: #F5821F; animation: alLedak .6s cubic-bezier(.7, 0, .2, 1) 2.66s both; }
@keyframes alLedak { from { clip-path: circle(0% at 50% 42%); } to { clip-path: circle(120% at 50% 42%); } }

.al-tombol { position: relative; flex: 1; display: flex; align-items: center; justify-content: center; width: 100%; overflow: hidden; cursor: pointer; -webkit-tap-highlight-color: transparent; }
/* Cincin ganda: latarnya berganti navy ke oranye, dan satu warna pasti hilang di salah satunya.
   Digambar di ::after karena gema angkanya menutupi bayangan milik tombolnya sendiri. */
.al-tombol:focus-visible { outline: none; }
.al-tombol:focus-visible::after { content: ""; position: absolute; inset: 0; border: 5px solid #0A1E3F; outline: 3px solid #fff; outline-offset: -8px; }
.al-skor { display: flex; font-size: var(--f); font-weight: 800; line-height: 1; letter-spacing: 0; color: #FDB43F; }
/* Cuma dipotong atas bawah: tanda persen lebih lebar dari kolomnya. "hidden" untuk browser lama. */
.al-kolom { display: block; width: .7em; height: 1em; overflow: hidden; overflow: visible clip; }
.al-pita { display: block; animation: alPutar 2.9s both; }
.al-pita > span { display: flex; align-items: center; justify-content: center; height: 1em; }
.al-pita small { font-size: .8em; }
/* Angka empat kolom digeser setengah kolom supaya tetap di tengah, di atas keterangannya. */
.al-geser { transform: translateX(.35em); }
@keyframes alPutar {
  0% { transform: translateY(1em); animation-timing-function: cubic-bezier(.2, 1.2, .3, 1); }
  7%, 26% { transform: translateY(0); animation-timing-function: cubic-bezier(.3, 1.3, .4, 1); }
  33%, 49% { transform: translateY(-1em); animation-timing-function: cubic-bezier(.3, 1.3, .4, 1); }
  56%, 72% { transform: translateY(-2em); animation-timing-function: cubic-bezier(.3, 1.3, .4, 1); }
  79%, 90% { transform: translateY(-3em); animation-timing-function: cubic-bezier(.5, 0, .8, .4); }
  100% { transform: translateY(-4em); }
}
.al-ket { position: absolute; left: 0; right: 0; top: calc(50% + var(--f) * .5); text-align: center; color: #fff; font-weight: 600; font-size: clamp(18px, 2.2vw, 30px); }
.al-ket > span { position: absolute; inset: 0; opacity: 0; animation: alKet .68s linear both; }
@keyframes alKet { 0% { opacity: 0; } 12%, 90% { opacity: 1; } 100% { opacity: 0; } }

.al-tahun { position: absolute; inset: 0; display: grid; place-items: center; font-size: var(--g); font-weight: 800; line-height: 1; letter-spacing: -.02em; white-space: nowrap; }
.al-tahun > span { grid-area: 1 / 1; display: flex; }
/* Sedikit jarak supaya H terbaca sebagai satuan, bukan digit kelima. */
.al-tahun b { font-weight: 800; margin-left: .07em; letter-spacing: 0; }
.al-hentak { animation: alHentak .5s cubic-bezier(.2, .8, .3, 1) calc(var(--mulai) + 1.04s) both; }
@keyframes alHentak { 0%, 100% { transform: none; } 22% { transform: translateY(.05em) scale(1.05, .94); } 60% { transform: translateY(-.015em) scale(.99, 1.02); } }
/* Porosnya di garis dasar huruf, jadi digitnya gepeng ke lantai saat menghantam, bukan ke tengah. */
.al-digit { display: block; transform-origin: 50% 85%; animation: alJatuh .72s calc(var(--mulai) + var(--k) * .16s) both; }
@keyframes alJatuh {
  0% { opacity: 0; transform: translateY(-2.4em) scale(.9, calc(var(--tinggi) * 1.35)); animation-timing-function: cubic-bezier(.5, 0, .9, .6); }
  1% { opacity: 1; }
  38% { transform: translateY(0) scale(.94, calc(var(--tinggi) * 1.2)); animation-timing-function: ease-out; }
  48% { transform: translateY(0) scale(1.12, calc(var(--tinggi) * .68)); animation-timing-function: ease-out; }
  66% { transform: translateY(-.07em) scale(.97, calc(var(--tinggi) * 1.08)); animation-timing-function: ease-in-out; }
  84% { transform: translateY(0) scale(1.02, calc(var(--tinggi) * .96)); }
  100% { opacity: 1; transform: scale(1, var(--tinggi)); }
}
/* Gerakan penutupnya: tahunnya berlipat ke atas dan ke bawah, seperti gulungan yang semua
   barisnya berhenti di angka yang sama. Kuningnya warna angka yang tadi berputar. */
.al-gema { color: #FDB43F; transform-origin: 50% 85%; animation: alGema .9s cubic-bezier(.12, .9, .2, 1) calc(var(--mulai) + 1.06s) both; }
@keyframes alGema {
  from { opacity: 0; transform: scale(1, var(--tinggi)); }
  15% { opacity: 1; }
  to { opacity: var(--pudar); transform: translateY(calc(var(--n) * var(--tinggi) * .8em)) scale(1, var(--tinggi)); }
}

/* Ruang bawah di HP setinggi tombol WhatsApp yang melayang: judulnya selebar layar, jadi pasti
   tertimpa kalau sejajar dengannya. */
.al-teks { width: 100%; padding: 1.25rem 1rem 6.5rem; text-align: center; animation: alNaik .8s cubic-bezier(.16, 1, .3, 1) 3.7s both; }
@keyframes alNaik { from { opacity: 0; transform: translateY(40px); } }
.al-teks h2 { position: relative; font-weight: 800; font-size: min(11.2vw, 5.5rem); line-height: 1; letter-spacing: -.035em; word-spacing: .06em; white-space: nowrap; }
.al-teks p { font-size: 1rem; line-height: 1.55; font-weight: 500; margin-top: .6rem; text-wrap: balance; }
@media (min-width: 768px) {
  .al-teks { padding: 1.75rem 2rem 2.75rem; }
  .al-teks h2 { font-size: min(7vw, 5.75rem); }
  .al-teks p { font-size: 1.0625rem; }
}
/* HP yang direbahkan: ditumpuk tidak muat, teksnya jatuh ke bawah lipatan. Jadi bersebelahan,
   dengan ruang di kanan untuk tombol WhatsApp yang melayang. */
@media (max-height: 520px) and (min-aspect-ratio: 1/1) {
  .al:not(.al-ringkas) { --f: min(14.5vw, 46svh); --g: min(15.5vw, 50svh); flex-direction: row; align-items: stretch; }
  .al:not(.al-ringkas) .al-tombol { flex: 0 0 56%; width: 56%; }
  .al:not(.al-ringkas) .al-teks { align-self: center; padding: 1rem 92px 1rem .5rem; }
  .al:not(.al-ringkas) .al-teks h2 { font-size: 3.6vw; }
  .al:not(.al-ringkas) .al-teks p { font-size: .875rem; line-height: 1.45; }
}

.al-ringkas { --g: min(27vw, 128px); --tinggi: 1; --mulai: .2s; min-height: 0; align-items: center; background: #F5821F; }
.al-ringkas .al-tombol { flex: none; height: calc(var(--g) + 20px); }
.al-ringkas .al-teks { max-width: 480px; padding: 0 1.5rem 1.5rem; animation: none; }
.al-ringkas .al-teks h2 { font-size: min(2rem, 9vw); }
.al-ringkas .al-teks p { font-size: .9375rem; margin-top: .4rem; }
`;
