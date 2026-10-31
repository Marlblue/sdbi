import localFont from 'next/font/local';

// Disimpan di repo, bukan next/font/google: lihat app/fonts/montserrat.ts.
const barlow = localFont({
  src: [
    { path: '../fonts/barlow-600-latin.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/barlow-700-latin.woff2', weight: '700', style: 'normal' },
  ],
});

/**
 * Lembar sertifikat peserta bootcamp.
 *
 * Lembarannya BUKAN digambar di sini: yang dipakai adalah rancangan resmi dari
 * tim (kop, watermark, tanda tangan, dan deretan logo lembaga) yang diekspor
 * tanpa isian. Komponen ini menumpangkan tiga hal di atasnya: nama peserta,
 * nomor sertifikat, dan QR verifikasi.
 *
 * Alasan template-nya sebuah gambar dan bukan kode: tanda tangan dan lambang
 * lembaga di dalamnya sudah disahkan seperti apa adanya. Menggambar ulang
 * susunan itu dengan CSS berarti setiap penyesuaian kecil di kemudian hari
 * diam-diam mengubah dokumen yang sudah disetujui, dan tidak ada yang meninjau
 * ulang tiap kali.
 *
 * Berdiri sebagai komponen sendiri supaya halaman peserta (/sertifikat/<kode>)
 * dan halaman pratinjau panitia (/admin/pratinjau-sertifikat) menggambar
 * lembaran yang BENAR-BENAR sama: pratinjau yang menyalin desainnya akan mulai
 * berbeda pada penyuntingan pertama.
 */

const TEMPLATE = '/bootcamp-image/sertifikat-bootcamp.webp';

/**
 * Ukuran asli template, dipakai sebagai sistem koordinat seluruh berkas ini.
 * Semua angka penempatan di bawah adalah piksel pada kanvas ini, lalu diubah
 * jadi cqw (persen lebar lembar) supaya proporsinya identik di layar HP, layar
 * laptop, dan di atas kertas A4.
 */
const CANVAS_W = 6250;
const CANVAS_H = 4419;

/**
 * Semua penempatan di bawah DIUKUR dari lembar contoh yang tim kirim: lembar
 * yang sama, tapi sudah terisi satu nama dan satu nomor. Diambil dari sana dan
 * bukan dikira-kira: contoh itu satu-satunya bukti di mana tiap isian memang
 * diniatkan duduk.
 *
 * Hasil akhirnya diperiksa balik dengan merender lembar ini, memotretnya pada
 * 5760 px, lalu mengukur hurufnya lagi. Tinggi huruf kapital meleset paling
 * banyak 1 px; garis alas nama jatuh 3 px di atas contoh dan garis alas nomor
 * 9 px. Pada kertas A4 itu 0,14 mm dan 0,43 mm.
 *
 * Sisa itu sengaja tidak dikejar sampai nol. Percobaan menggeser konstantanya
 * justru memindahkan hasil LEBIH JAUH daripada geseran yang diberikan, dan
 * sisanya berubah-ubah antar build, jadi yang tersisa ini derau alat ukur,
 * bukan tata letak yang salah, dan menyetelnya berarti mencocokkan derau.
 * Tidak ada apa pun di sebelah kedua baris itu yang bisa dipakai mata sebagai
 * pembanding, jadi selisih sepersepuluh milimeter tidak punya penonton.
 */

/** Nama: garis alas huruf, dan tinggi huruf kapital yang menentukan ukuran font. */
const NAMA_BASELINE_PX = 2056;
const NAMA_CAP_PX = 268;
/** Lebar baris nama pada contoh (24 huruf); jadi batas sebelum nama dikecilkan. */
const NAMA_LEBAR_MAKS_PX = 5100;
/** Serendah-rendahnya ukuran nama masih terbaca; di bawah ini lebih baik terpotong. */
const NAMA_FONT_MIN_PX = 180;
/** Rata-rata lebar satu huruf pada Barlow 700, diturunkan dari lembar contoh. */
const NAMA_LEBAR_PER_HURUF_EM = 0.5254;

/** Nomor sertifikat: satu baris di bawah "OF PARTICIPATION". */
const NOMOR_BASELINE_PX = 1467;
const NOMOR_CAP_PX = 86;
/**
 * Awalan "NO." ikut digambar di sini, bukan ditinggal di template. Template-nya
 * diekspor tanpa isian, jadi barisnya kosong seluruhnya, menyisakan "NO." di
 * gambar berarti jaraknya ke angka harus ditebak dari luar.
 */
const NOMOR_AWALAN = 'NO. ';

/**
 * QR verifikasi, di celah yang tim kosongkan pada deretan logo. Ukurannya
 * disamakan dengan tinggi deretan logo supaya terbaca sebagai satu baris dengan
 * lambang-lambang di kiri-kanannya, bukan sebagai tempelan.
 */
const QR_SISI_PX = 356;
const QR_PUSAT_X_PX = 2057;
const QR_ATAS_PX = 3960;

/** Tinggi huruf kapital Barlow, per 1000 unit em. */
const BARLOW_CAP_EM = 0.703125;
/**
 * Jarak dari puncak kotak baris ke garis alas huruf, pada line-height 1.
 * Barlow: ascender 1000, descender 200, per 1000 unit em, dan peramban memusatkan
 * (1000+200)/1000 em itu di dalam kotak setinggi 1em, sehingga garis alasnya
 * jatuh di 0,9em dari puncak. Angka ini yang mengubah "baseline pada y=2056"
 * menjadi nilai `top` yang bisa dipakai CSS.
 */
const BASELINE_DARI_PUNCAK_EM = 0.9;

const cqw = (px: number) => (px / CANVAS_W) * 100;

/** Ukuran font yang menghasilkan tinggi huruf kapital tertentu. */
const fontUntukCap = (capPx: number) => capPx / BARLOW_CAP_EM;

/** Nilai `top` CSS untuk sebuah garis alas, mengingat line-height 1. */
const topUntukBaseline = (baselinePx: number, fontPx: number) =>
  cqw(baselinePx) - cqw(fontPx) * BASELINE_DARI_PUNCAK_EM;

/**
 * Ukuran font untuk sebuah nama, mengecil hanya kalau memang tidak muat.
 *
 * Dihitung di server dan bukan diserahkan ke skrip di peramban: halaman ini
 * dicetak jadi PDF, dan penyesuaian yang berjalan setelah gambar tampil
 * berisiko belum selesai saat dialog cetak memotret halamannya.
 */
function ukuranNama(nama: string): number {
  const dasar = fontUntukCap(NAMA_CAP_PX);
  const perkiraanLebar = nama.length * NAMA_LEBAR_PER_HURUF_EM * dasar;
  if (perkiraanLebar <= NAMA_LEBAR_MAKS_PX) return dasar;
  return Math.max(NAMA_FONT_MIN_PX, NAMA_LEBAR_MAKS_PX / (nama.length * NAMA_LEBAR_PER_HURUF_EM));
}

export default function BootcampCertificate({
  nama,
  nomor,
  qrSvg,
}: {
  nama: string;
  nomor: string;
  qrSvg: string;
}) {
  const namaFont = ukuranNama(nama);
  const nomorFont = fontUntukCap(NOMOR_CAP_PX);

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
          aspect-ratio: ${CANVAS_W} / ${CANVAS_H};
          background: #ffffff;
          overflow: hidden;
        }

        .sert-lembar > img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
          /* Gambar ini template KOSONG: nama, nomor, dan QR ditumpuk di atasnya
             sebagai teks dan SVG, bukan bagian dari berkasnya. Tanpa baris ini,
             "Simpan gambar" dan seret-lepas menyimpan template polos itu, dan
             yang menyimpannya mengira sudah memegang sertifikatnya sendiri,
             tanpa namanya di sana.
             pointer-events:none membuat klik kanan tembus ke induknya, jadi
             menu yang muncul adalah menu halaman biasa tanpa pilihan gambar.
             Ini menutup jalur yang tidak sengaja, bukan mencegah orang yang
             memang berniat mengambilnya; yang mau menyimpan sertifikatnya
             punya tombol PDF, dan PDF itu memuat ketiga isian tadi. */
          pointer-events: none;
          -webkit-user-drag: none;
          user-select: none;
        }

        /* Menahan menu "Simpan Gambar" dari tekan-tahan di iOS, yang tidak ikut
           tertutup oleh pointer-events di atas. */
        .sert-lembar {
          -webkit-touch-callout: none;
        }

        .sert-baris {
          position: absolute;
          left: 0;
          right: 0;
          text-align: center;
          line-height: 1;
          color: #171f42;
          /* Isian yang membungkus ke baris kedua akan menabrak teks di bawahnya;
             nama panjang dikecilkan oleh ukuranNama(), bukan dilipat. */
          white-space: nowrap;
        }
        .sert-nama { font-weight: 700; }
        .sert-nomor { font-weight: 600; }

        .sert-qr {
          position: absolute;
          width: ${cqw(QR_SISI_PX).toFixed(3)}cqw;
          height: ${cqw(QR_SISI_PX).toFixed(3)}cqw;
          left: ${cqw(QR_PUSAT_X_PX - QR_SISI_PX / 2).toFixed(3)}cqw;
          top: ${cqw(QR_ATAS_PX).toFixed(3)}cqw;
        }
        .sert-qr > svg { width: 100%; height: 100%; display: block; }

        @media print {
          /* Lembarnya memang selebar kertasnya: karena semua ukuran di atas
             relatif terhadap lebar ini, mengunci 297mm sekaligus mengunci
             seluruh tata letaknya ke ukuran cetak yang benar. */
          @page { size: A4 landscape; margin: 0; }
          .sert-panggung { width: 297mm; }

          /* Lebar html/body ikut dipaksa ke lebar kertas, dan ini yang membuat
             sertifikat tercetak satu halaman di ponsel.
             297mm itu 1123px, sementara body di ponsel cuma selebar layarnya
             (393px di Pixel, 390px di iPhone). Tanpa aturan ini lembarnya
             meluber 730px ke kanan, dan pencetak ponsel memindahkan luapan itu
             ke halaman KEDUA, berisi potongan kanan sertifikat. Chrome desktop
             kebetulan menormalkan sendiri, jadi bugnya cuma muncul di ponsel
             dan gampang dikira beres setelah dites di laptop.
             min-width ikut disetel karena width saja masih bisa disusutkan
             oleh induk yang lebih sempit. */
          html,
          body {
            width: 297mm;
            min-width: 297mm;
            margin: 0;
            padding: 0;
            background: #ffffff;
          }

          /* Layout global memberi body "min-h-full flex". min-height:100% itu
             terbaca sebagai tinggi layar, jadi body berakhir lebih tinggi
             daripada lembarannya (di ponsel 851px lawan 794px), dan sisa 57px
             yang kosong itu tetap dihitung sebagai halaman kedua. Flex-nya juga
             dilepas supaya tinggi anaknya tidak diregangkan. */
          body {
            min-height: 0;
            height: auto;
            display: block;
          }

          /* Safari dan Chrome di ponsel membesarkan teks sendiri saat mencetak.
             Ukuran di lembar ini semuanya cqw, jadi pembesaran itu merusak
             perbandingan yang sudah diukur dari lembar contoh. */
          .sert-lembar {
            -webkit-text-size-adjust: none;
            text-size-adjust: none;
          }

          /* Tanpa ini peramban membuang latar dan gambar saat mencetak, dan yang
             keluar cuma teks di atas kertas kosong. */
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
            className={`${barlow.className} sert-baris sert-nomor`}
            style={{
              top: `${topUntukBaseline(NOMOR_BASELINE_PX, nomorFont).toFixed(3)}cqw`,
              fontSize: `${cqw(nomorFont).toFixed(3)}cqw`,
            }}
          >
            {NOMOR_AWALAN}
            {nomor}
          </p>

          <p
            className={`${barlow.className} sert-baris sert-nama`}
            style={{
              top: `${topUntukBaseline(NAMA_BASELINE_PX, namaFont).toFixed(3)}cqw`,
              fontSize: `${cqw(namaFont).toFixed(3)}cqw`,
            }}
          >
            {nama}
          </p>

          <div
            className="sert-qr"
            /* QR dibuat di server oleh library qrcode dari URL sertifikat
               sendiri: tidak ada masukan pengguna yang ikut masuk ke markup ini. */
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
        </div>
      </div>
    </>
  );
}
