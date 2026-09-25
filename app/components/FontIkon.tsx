import { URL_FONT_IKON } from '../lib/ikonMaterial';

/**
 * Font ikon Material Symbols, dipasang per halaman yang memakainya.
 *
 * Sengaja tidak di root layout: ikon ini hanya dipakai halaman bootcamp,
 * tiket, sertifikat, check-in, dan kontak, jadi memasangnya di layout menambah
 * satu permintaan stylesheet ke semua rute lain. React sendiri mengangkat
 * `<link>` ini ke `<head>`.
 *
 * display=block, bukan swap: ini ikon ligatur, jadi font cadangan akan
 * menampilkan kata mentahnya ("calendar_today") sebelum glyph-nya tiba.
 */
export default function FontIkon() {
  return (
    <>
      <link href={URL_FONT_IKON} rel="stylesheet" />
      <style>{`.material-symbols-outlined { font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; }`}</style>
    </>
  );
}
