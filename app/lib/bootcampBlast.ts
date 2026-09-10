/**
 * Aturan siapa saja yang masuk antrean blast, dipakai bersama panel tiket dan
 * panel sertifikat.
 *
 * Kedua panel menyalin aturan ini baris per baris, dan itu bukan cuma soal
 * kerapian: yang dikirim adalah pesan WhatsApp ke puluhan orang sekaligus, dan
 * tidak ada tombol untuk menariknya kembali. Satu perbaikan yang cuma mendarat
 * di satu sisi berarti satu panel membanjiri peserta sementara panel sebelahnya
 * berperilaku benar, dan bedanya baru ketahuan dari keluhan.
 *
 * Generik atas bentuk barisnya, bukan atas Registrant, supaya berkas ini bebas
 * dari googleapis dan bisa diuji langsung dengan objek biasa.
 */

/** Satu-satunya hal yang perlu diketahui berkas ini tentang sebuah baris. */
export interface BarisBlast {
  rowNumber: number;
}

export interface AturanAntrean<T extends BarisBlast> {
  /**
   * Daftar baris yang ditunjuk panel satu per satu, atau null kalau panel
   * meminta "kirim ke semua yang berhak".
   */
  rows: number[] | null;
  /**
   * Dinyalakan panel saat blast massal, yang datang ke sini sebagai beberapa
   * permintaan berisi sepotong antrean. Panel yang menentukan siapa saja yang
   * diantre, tapi sheet dibaca ulang di tiap potongan, jadi bendera ini yang
   * memastikan peserta yang keburu tercatat menerima kiriman dari tab panitia
   * lain tetap dilewati. Tanpanya, memecah blast berarti melepas satu-satunya
   * penjaga kiriman ganda yang masih hidup saat dua panitia menekan tombolnya
   * bersamaan.
   */
  hanyaBelumTerkirim: boolean;
  /** Syarat mutlak: tidak ada yang bisa dikirim tanpa kodenya sudah terbit. */
  punyaKode: (entry: T) => boolean;
  /** Sudah pernah menerima kiriman ini menurut stempel di sheet. */
  sudahTerkirim: (entry: T) => boolean;
  /**
   * Kelayakan yang hanya berlaku pada blast massal. Baris yang ditunjuk satu
   * per satu TIDAK diuji ulang di sini: kodenya sendiri sudah bukti panitia
   * pernah memutuskan orang itu berhak, dan dasar pilihan di panel bisa saja
   * sudah digeser sejak kode itu terbit.
   */
  layakMassal: (entry: T) => boolean;
}

export function pilihAntreanBlast<T extends BarisBlast>(
  registrants: readonly T[],
  aturan: AturanAntrean<T>
): T[] {
  const { rows, hanyaBelumTerkirim, punyaKode, sudahTerkirim, layakMassal } = aturan;

  return registrants.filter((entry) => {
    if (!punyaKode(entry)) return false;

    if (rows) {
      if (!rows.includes(entry.rowNumber)) return false;
      // Baris yang ditunjuk lewat "Kirim ulang" memang dimaksudkan menembus
      // penjagaan kiriman ganda, jadi penyaringnya ikut bendera.
      return hanyaBelumTerkirim ? !sudahTerkirim(entry) : true;
    }

    // Tanpa daftar baris eksplisit, yang dikirim hanya yang masih berhak DAN
    // belum pernah menerimanya, sehingga menekan tombol dua kali tidak
    // membanjiri peserta.
    return layakMassal(entry) && !sudahTerkirim(entry);
  });
}

/** Nomor baris yang dikirim panel, dibersihkan dari isi yang bukan angka. */
export function bacaBaris(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((item): item is number => typeof item === 'number');
}
