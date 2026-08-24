import Image from 'next/image';
import { Playfair_Display } from 'next/font/google';
import { BOOTCAMP_EVENT } from '../lib/bootcampEvent';

const playfair = Playfair_Display({ weight: ['600', '700'], subsets: ['latin'] });

/**
 * Lembar sertifikatnya sendiri — desain, gaya cetak, dan isinya.
 *
 * Berdiri sebagai komponen sendiri supaya halaman peserta (/sertifikat/<kode>)
 * dan halaman pratinjau panitia (/admin/pratinjau-sertifikat) menggambar
 * lembaran yang BENAR-BENAR sama. Kalau desainnya dijahit langsung di halaman
 * peserta, pratinjau harus menyalinnya — dan salinan itu mulai berbeda pada
 * penyuntingan pertama, sehingga yang ditinjau panitia bukan lagi yang diterima
 * peserta.
 *
 * Gaya cetaknya ikut di sini, bukan di halaman: aturan @page dan bingkai
 * berwarna adalah bagian dari sertifikat, bukan bagian dari halaman yang
 * kebetulan memuatnya.
 */

/**
 * Yang bertanda tangan di kertas.
 *
 * `ttd` diisi path PNG tanda tangan (latar transparan) begitu asetnya ada;
 * selama masih kosong, yang tercetak cuma garis tanda tangan kosong — bukan
 * gambar rusak, dan panitia masih bisa membubuhkan tanda tangan basah di atas
 * kertas.
 *
 * Nama penanda tangan kedua sengaja ditinggal sebagai penanda [ ... ] yang
 * mencolok: sertifikat ini dicetak puluhan lembar sekaligus, dan nama yang
 * SALAH jauh lebih mahal daripada nama yang jelas-jelas belum diisi.
 */
const PENANDATANGAN: Array<{ nama: string; jabatan: string; ttd?: string }> = [
  {
    nama: 'Yoso Lukito',
    jabatan: 'Founder Sekolah Digital Bisnis Indonesia',
    ttd: undefined,
  },
  {
    nama: '[Nama Penanda Tangan]',
    jabatan: 'LAZ Rabbani Bandung',
    ttd: undefined,
  },
];

export default function BootcampCertificate({
  nama,
  nomor,
  code,
  qrSvg,
}: {
  nama: string;
  nomor: string;
  code: string;
  qrSvg: string;
}) {
  return (
    <>
      <style>{`
        /* Seluruh isi sertifikat diukur dalam cqw — persen dari lebar lembarnya
           sendiri, bukan dari layar. Satu set ukuran ini yang dipakai di layar
           HP, di layar laptop, dan di atas kertas A4: proporsinya identik di
           ketiganya, jadi yang terlihat sebelum menekan "Unduh" memang persis
           yang keluar dari printer. Mengukurnya dalam px berarti memelihara dua
           tata letak yang harus ditebak-tebak kesamaannya. */
        .sert-panggung { container-type: inline-size; width: 100%; }

        .sert-lembar {
          width: 100%;
          aspect-ratio: 297 / 210;
          background: #ffffff;
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          /* Bingkai luar navy, dengan garis emas tipis di dalamnya. */
          border: 0.9cqw solid #01072b;
        }
        .sert-bingkai-dalam {
          position: absolute;
          inset: 0.7cqw;
          border: 0.12cqw solid #feba42;
          pointer-events: none;
        }
        /* Sudut emas: penanda visual murah yang membuat lembaran ini terbaca
           sebagai sertifikat, bukan selebaran. */
        .sert-sudut {
          position: absolute;
          width: 4.2cqw;
          height: 4.2cqw;
          border: 0.35cqw solid #feba42;
        }
        .sert-sudut-kiri-atas { top: 1.6cqw; left: 1.6cqw; border-right: 0; border-bottom: 0; }
        .sert-sudut-kanan-atas { top: 1.6cqw; right: 1.6cqw; border-left: 0; border-bottom: 0; }
        .sert-sudut-kiri-bawah { bottom: 1.6cqw; left: 1.6cqw; border-right: 0; border-top: 0; }
        .sert-sudut-kanan-bawah { bottom: 1.6cqw; right: 1.6cqw; border-left: 0; border-top: 0; }

        .sert-isi {
          position: relative;
          flex-grow: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          padding: 3.4cqw 6cqw 2.6cqw;
        }

        .sert-logo-baris {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 3.4cqw;
          margin-bottom: 2.4cqw;
        }
        .sert-logo { height: 3.1cqw; width: auto; object-fit: contain; }

        .sert-judul {
          font-size: 4.6cqw;
          line-height: 1.1;
          letter-spacing: 0.34cqw;
          color: #01072b;
          font-weight: 700;
        }
        .sert-nomor {
          font-size: 1.15cqw;
          line-height: 1.4;
          letter-spacing: 0.12cqw;
          color: #46464e;
          text-transform: uppercase;
          font-weight: 600;
          margin-top: 0.7cqw;
        }
        .sert-garis-judul {
          width: 14cqw;
          height: 0.22cqw;
          background: #feba42;
          margin: 1.5cqw 0 2cqw;
        }

        .sert-pengantar {
          font-size: 1.35cqw;
          line-height: 1.5;
          color: #46464e;
          letter-spacing: 0.04cqw;
        }
        .sert-nama {
          font-size: 4.2cqw;
          line-height: 1.25;
          color: #01072b;
          font-weight: 700;
          margin: 1cqw 0 0.9cqw;
          padding: 0 2cqw;
          max-width: 100%;
          overflow-wrap: break-word;
        }
        .sert-garis-nama {
          width: 46cqw;
          max-width: 100%;
          height: 0.1cqw;
          background: #cbd5e1;
          margin-bottom: 1.6cqw;
        }

        .sert-uraian {
          font-size: 1.35cqw;
          line-height: 1.75;
          color: #46464e;
          max-width: 66cqw;
        }
        .sert-uraian strong { color: #01072b; font-weight: 600; }

        .sert-kaki {
          position: relative;
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 3cqw;
          width: 100%;
          margin-top: auto;
          padding-top: 2.4cqw;
        }

        .sert-verifikasi { display: flex; align-items: center; gap: 0.9cqw; text-align: left; }
        .sert-qr { width: 6.4cqw; height: 6.4cqw; flex-shrink: 0; }
        .sert-qr > svg { width: 100%; height: 100%; display: block; }
        .sert-verifikasi p {
          font-size: 0.85cqw;
          line-height: 1.5;
          color: #46464e;
          max-width: 15cqw;
        }

        .sert-ttd-grup { display: flex; align-items: flex-end; gap: 4cqw; }
        .sert-ttd { width: 20cqw; text-align: center; }
        .sert-ttd-ruang { height: 4.4cqw; display: flex; align-items: flex-end; justify-content: center; }
        .sert-ttd-ruang img { max-height: 4.4cqw; width: auto; object-fit: contain; }
        .sert-ttd-garis { height: 0.1cqw; background: #01072b; margin: 0.5cqw 0 0.6cqw; }
        .sert-ttd-nama { font-size: 1.2cqw; line-height: 1.35; font-weight: 700; color: #01072b; }
        .sert-ttd-jabatan { font-size: 0.9cqw; line-height: 1.4; color: #46464e; margin-top: 0.2cqw; }

        @media print {
          /* Lembarnya memang selebar kertasnya: karena semua ukuran di atas
             relatif terhadap lebar ini, mengunci 297mm sekaligus mengunci
             seluruh tata letaknya ke ukuran cetak yang benar. */
          @page { size: A4 landscape; margin: 0; }
          body { background: #ffffff; }
          .sert-panggung { width: 297mm; }

          /* Browser membuang warna latar saat mencetak kecuali diminta tegas.
             Tanpa ini bingkai navy dan aksen emasnya hilang sama sekali, dan
             yang tercetak cuma teks di atas kertas kosong. */
          .sert-lembar, .sert-lembar * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .sert-lembar { break-inside: avoid; }
        }
      `}</style>

      <div className="sert-panggung">
        <div className="sert-lembar">
          <div className="sert-bingkai-dalam" />
          <span className="sert-sudut sert-sudut-kiri-atas" />
          <span className="sert-sudut sert-sudut-kanan-atas" />
          <span className="sert-sudut sert-sudut-kiri-bawah" />
          <span className="sert-sudut sert-sudut-kanan-bawah" />

          <div className="sert-isi">
            <div className="sert-logo-baris">
              {BOOTCAMP_EVENT.partners.map((partner) => (
                <Image
                  key={partner.name}
                  src={partner.logo}
                  alt={partner.name}
                  width={220}
                  height={60}
                  priority
                  className="sert-logo"
                />
              ))}
            </div>

            <h1 className={`${playfair.className} sert-judul`}>SERTIFIKAT</h1>
            <p className="sert-nomor">Nomor: {nomor}</p>
            <div className="sert-garis-judul" />

            <p className="sert-pengantar">Diberikan kepada</p>
            <p className={`${playfair.className} sert-nama`}>{nama}</p>
            <div className="sert-garis-nama" />

            <p className="sert-uraian">
              atas partisipasinya sebagai <strong>Peserta</strong> dalam kegiatan{' '}
              <strong>{BOOTCAMP_EVENT.title}</strong> yang diselenggarakan pada{' '}
              <strong>
                {BOOTCAMP_EVENT.dayName}, {BOOTCAMP_EVENT.date}
              </strong>{' '}
              bertempat di <strong>{BOOTCAMP_EVENT.location}</strong>.
              <br />
              {BOOTCAMP_EVENT.collaboration}.
            </p>

            <div className="sert-kaki">
              <div className="sert-verifikasi">
                <div
                  className="sert-qr"
                  /* QR dibuat di server oleh library qrcode dari URL sertifikat
                     sendiri — tidak ada masukan pengguna yang ikut masuk ke markup ini. */
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <p>
                  Pindai untuk memverifikasi keaslian sertifikat ini.
                  <br />
                  {code}
                </p>
              </div>

              <div className="sert-ttd-grup">
                {PENANDATANGAN.map((orang) => (
                  <div key={orang.jabatan} className="sert-ttd">
                    <div className="sert-ttd-ruang">
                      {orang.ttd && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={orang.ttd} alt={`Tanda tangan ${orang.nama}`} />
                      )}
                    </div>
                    <div className="sert-ttd-garis" />
                    <p className="sert-ttd-nama">{orang.nama}</p>
                    <p className="sert-ttd-jabatan">{orang.jabatan}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
