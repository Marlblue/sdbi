/**
 * Mengunci gulir halaman di belakang overlay (menu mobile, dialog), dan
 * mengembalikan fungsi untuk melepasnya.
 *
 * Kuncinya harus dipasang di <html>, bukan cuma <body>. globals.css memberi
 * html `overflow-x: hidden`, dan begitu html punya overflow selain visible,
 * overflow body tidak lagi diteruskan ke viewport: yang menggulir halaman jadi
 * html, sehingga `body { overflow: hidden }` saja tidak menahan apa pun.
 * Body tetap ikut dikunci untuk berjaga kalau aturan globals.css itu suatu saat
 * dicabut.
 *
 * Nilai sebelumnya disimpan dan dikembalikan apa adanya, bukan dikosongkan,
 * supaya dua overlay yang terbuka bersamaan tidak saling membuka kunci.
 */
export function lockPageScroll(): () => void {
  const root = document.documentElement;
  const body = document.body;
  const previousRoot = root.style.overflow;
  const previousBody = body.style.overflow;
  root.style.overflow = 'hidden';
  body.style.overflow = 'hidden';
  return () => {
    root.style.overflow = previousRoot;
    body.style.overflow = previousBody;
  };
}
