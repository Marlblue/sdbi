import { Barlow } from 'next/font/google';

const barlow = Barlow({ weight: ['700'], subsets: ['latin'] });

/**
 * Lembar sertifikat peserta bootcamp.
 *
 * Lembarannya BUKAN digambar di sini: yang dipakai adalah rancangan resmi dari
 * tim — lengkap dengan kop, watermark, tanda tangan, dan deretan logo lembaga —
 * yang diekspor tanpa nama. Komponen ini hanya menumpangkan satu hal di atasnya,
 * yaitu nama peserta.
 *
 * Alasan template-nya sebuah gambar dan bukan kode: tanda tangan dan lambang
 * lembaga di dalamnya sudah disahkan seperti apa adanya. Menggambar ulang
 * susunan itu dengan CSS berarti setiap penyesuaian kecil di kemudian hari
 * diam-diam mengubah dokumen yang sudah disetujui, dan tidak ada yang meninjau
 * ulang tiap kali.
 *
 * Berdiri sebagai komponen sendiri supaya halaman peserta (/sertifikat/<kode>)
 * dan halaman pratinjau panitia (/admin/pratinjau-sertifikat) menggambar
 * lembaran yang BENAR-BENAR sama — pratinjau yang menyalin desainnya akan mulai
 * berbeda pada penyuntingan pertama.
 */

const TEMPLATE = '/bootcamp-image/sertifikat-bootcamp.webp';

/**
 * Ukuran asli template, dipakai sebagai sistem koordinat seluruh berkas ini.
 * Semua angka penempatan di bawah adalah piksel pada kanvas ini, lalu diubah
 * jadi cqw (persen lebar lembar) supaya proporsinya identik di layar HP, layar
 * laptop, dan di atas kertas A4.
 */
const CANVAS_W = 2000;

/**
 * Penempatan nama, DIUKUR dari lembar contoh yang tim kirim lebih dulu (lembar
 * yang sama, tapi sudah ada satu nama tercetak di dalamnya). Diambil dari sana
 * dan bukan dikira-kira, supaya nama peserta jatuh persis di tempat yang sudah
 * disetujui:
 *
 * - garis alas (baseline) huruf ada di y=597 px
 * - tinggi huruf kapital 106 px dan tinggi ascender 113 px
 * - lebar seluruh baris 1197 px untuk nama 15 huruf
 *
 * Font aslinya tidak ikut dikirim, jadi dicari yang paling mendekati DUA ukuran
 * itu sekaligus. Montserrat — yang dipakai di seluruh situs — cocok tingginya
 * tapi meleset 242 px terlalu lebar; Barlow meleset 2 px. Selisih sebesar itu
 * kelihatan sebagai nama yang "ditempel" dengan font lain, jadi khusus baris ini
 * situsnya memakai Barlow dan bukan huruf bawaannya sendiri.
 * - lebarnya berhenti di 1197 px untuk nama 15 huruf, yaitu ~0,522em per huruf
 */
const NAMA_BASELINE_PX = 597;
const NAMA_FONT_PX = 152.2;
const NAMA_WARNA = '#171f42';

/** Rata-rata lebar satu huruf pada Barlow 700, diukur dari lembar contoh. */
const LEBAR_PER_HURUF_EM = 0.5254;

/**
 * Batas lebar baris nama. Pita kosong pada template membentang penuh, tapi
 * badan teks di bawahnya berhenti di 1679 px — melewatinya membuat nama
 * terlihat lebih lebar daripada sertifikatnya sendiri.
 */
const NAMA_LEBAR_MAKS_PX = 1400;

/** Serendah-rendahnya ukuran nama masih terbaca; di bawah ini lebih baik terpotong. */
const NAMA_FONT_MIN_PX = 64;

const pxToCqw = (px: number) => (px / CANVAS_W) * 100;

/**
 * Jarak dari puncak kotak baris ke garis alas huruf, pada line-height 1.
 * Barlow: ascender 1000, descender 200, per 1000 unit em — peramban memusatkan
 * (1000+200)/1000 em itu di dalam kotak setinggi 1em, sehingga garis alasnya
 * jatuh di 0,9em dari puncak. Angka ini yang mengubah "baseline pada y=597"
 * menjadi nilai `top` yang bisa dipakai CSS.
 */
const BASELINE_DARI_PUNCAK_EM = 0.9;

/**
 * Ukuran font untuk sebuah nama, mengecil hanya kalau memang tidak muat.
 *
 * Dihitung di server dan bukan diserahkan ke skrip di peramban: halaman ini
 * dicetak jadi PDF, dan penyesuaian yang berjalan setelah gambar tampil
 * berisiko belum selesai saat dialog cetak memotret halamannya.
 */
function ukuranFont(nama: string): number {
  const perkiraanLebar = nama.length * LEBAR_PER_HURUF_EM * NAMA_FONT_PX;
  if (perkiraanLebar <= NAMA_LEBAR_MAKS_PX) return NAMA_FONT_PX;
  const dikecilkan = NAMA_LEBAR_MAKS_PX / (nama.length * LEBAR_PER_HURUF_EM);
  return Math.max(NAMA_FONT_MIN_PX, dikecilkan);
}

export default function BootcampCertificate({ nama }: { nama: string }) {
  const fontPx = ukuranFont(nama);
  const fontCqw = pxToCqw(fontPx);
  const topCqw = pxToCqw(NAMA_BASELINE_PX) - fontCqw * BASELINE_DARI_PUNCAK_EM;

  return (
    <>
      <style>{`
        /* Semua ukuran di bawah relatif terhadap lebar lembar itu sendiri
           (cqw), bukan terhadap layar. Satu set angka ini yang dipakai di layar
           dan di atas kertas, jadi yang terlihat sebelum menekan "Simpan"
           memang persis yang keluar dari printer. */
        .sert-panggung { container-type: inline-size; width: 100%; }

        .sert-lembar {
          position: relative;
          width: 100%;
          aspect-ratio: ${CANVAS_W} / 1414;
          background: #ffffff;
          overflow: hidden;
        }

        .sert-lembar img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .sert-nama {
          position: absolute;
          left: 0;
          right: 0;
          text-align: center;
          line-height: 1;
          color: ${NAMA_WARNA};
          font-weight: 700;
          /* Nama yang membungkus ke baris kedua akan menabrak badan teks di
             bawahnya; yang panjang dikecilkan oleh ukuranFont(), bukan dilipat. */
          white-space: nowrap;
        }

        @media print {
          /* Lembarnya memang selebar kertasnya: karena semua ukuran di atas
             relatif terhadap lebar ini, mengunci 297mm sekaligus mengunci
             seluruh tata letaknya ke ukuran cetak yang benar. */
          @page { size: A4 landscape; margin: 0; }
          body { background: #ffffff; }
          .sert-panggung { width: 297mm; }

          /* Tanpa ini peramban membuang latar dan gambar saat mencetak, dan
             yang keluar cuma nama peserta di atas kertas kosong. */
          .sert-lembar, .sert-lembar * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .sert-lembar { break-inside: avoid; }
        }
      `}</style>

      <div className="sert-panggung">
        <div className="sert-lembar">
          {/* Sengaja <img> polos, bukan next/image: berkas ini harus tampil utuh
              saat dicetak, dan pemuatan bertahap next/image pernah menghasilkan
              PDF dengan lembar yang masih kosong. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={TEMPLATE} alt="" aria-hidden="true" />
          <p
            className={`${barlow.className} sert-nama`}
            style={{ top: `${topCqw.toFixed(3)}cqw`, fontSize: `${fontCqw.toFixed(3)}cqw` }}
          >
            {nama}
          </p>
        </div>
      </div>
    </>
  );
}
