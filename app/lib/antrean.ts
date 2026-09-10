/**
 * Antrean per kunci: dua pekerjaan dengan kunci yang sama tidak pernah jalan
 * bersamaan, dua pekerjaan dengan kunci berbeda tidak pernah saling menunggu.
 *
 * Dipakai dua kali di jalur bootcamp, dan keduanya karena alasan yang sama.
 * Check-in: dua panitia memindai tiket yang sama nyaris bersamaan, dan keduanya
 * lolos pemeriksaan "masih kosong" di awal. Klaim hadiah: dua permintaan dengan
 * nomor sertifikat yang sama sama-sama membaca kolom email klaim yang masih
 * kosong, lalu keduanya mengaku berhak. Keduanya baca-lalu-tulis di atas
 * spreadsheet yang tidak punya transaksi, jadi urutanlah satu-satunya
 * penjaganya.
 *
 * Ini menutup kasus nyatanya karena Passenger menjalankan satu proses Node dan
 * seluruh HP panitia bicara ke proses yang sama. Penulis di luar proses ini
 * (instance kedua, atau panitia yang mengetik langsung di sheet) tetap harus
 * ditangani pemanggilnya sendiri, dengan membaca ulang setelah menulis.
 *
 * Murni dan tanpa impor apa pun supaya bisa diuji langsung.
 */

/**
 * Membuat satu antrean baru. Tiap pemakaian punya petanya sendiri, jadi
 * check-in dan klaim hadiah tidak pernah saling menahan walau kebetulan
 * kuncinya bertabrakan.
 */
export function buatAntrean<T>(): (kunci: string, tugas: () => Promise<T>) => Promise<T> {
  const berjalan = new Map<string, Promise<T>>();

  return function jalankan(kunci: string, tugas: () => Promise<T>): Promise<T> {
    const sedangJalan = berjalan.get(kunci);
    // Kegagalan pekerjaan sebelumnya tidak boleh ikut menjatuhkan yang
    // mengantre di belakangnya: yang diwarisi cuma urutannya, bukan hasilnya.
    const berikutnya = (sedangJalan ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => tugas());

    berjalan.set(kunci, berikutnya);
    // Dihapus hanya kalau tidak ada yang sudah mengantre di belakang, supaya
    // peta ini tidak menyimpan satu entri per kunci sepanjang acara.
    berikutnya
      .finally(() => {
        if (berjalan.get(kunci) === berikutnya) berjalan.delete(kunci);
      })
      .catch(() => {
        // Alasannya sudah diteruskan lewat `berikutnya` ke pemanggil aslinya.
      });

    return berikutnya;
  };
}
