import { ISIAN_JEBAKAN } from '../lib/formInput';

/**
 * Isian jebakan untuk formulir publik. Lihat ISIAN_JEBAKAN.
 *
 * Disembunyikan dengan posisi di luar layar, bukan `display: none` atau
 * `type="hidden"`: bot yang lebih teliti melewati input yang jelas-jelas
 * tersembunyi. `tabIndex={-1}` dan `aria-hidden` menjaga pengguna keyboard dan
 * pembaca layar tidak pernah sampai ke sini, dan `autoComplete="off"` menjaga
 * isi otomatis browser tidak mengisinya atas nama manusia.
 */
export default function IsianJebakan() {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
      <label>
        Situs web
        <input type="text" name={ISIAN_JEBAKAN} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}

/** Nilai isian jebakan dari formulir yang sedang dikirim. */
export function bacaIsianJebakan(form: HTMLFormElement): string {
  const nilai = new FormData(form).get(ISIAN_JEBAKAN);
  return typeof nilai === 'string' ? nilai : '';
}
