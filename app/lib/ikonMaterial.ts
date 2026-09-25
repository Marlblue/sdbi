/**
 * Ikon Material Symbols yang dipakai situs ini, dan HANYA itu yang diunduh.
 *
 * Tanpa `icon_names`, Google mengirim seluruh set ikon: sekitar 1,1 MB woff2
 * untuk kurang dari empat puluh ikon, dan karena fontnya `display=block`,
 * semua ikon di halaman tetap kosong sampai unduhan itu selesai. Dengan daftar
 * ini ukurannya sekitar 7 KB.
 *
 * Harganya: ikon yang lupa ditambahkan di sini tampil sebagai kata mentah
 * ("calendar_today"), tanpa error apa pun. Karena itu tests/ikonMaterial.test.ts
 * memindai kode dan gagal kalau ada nama ikon yang tidak tercantum.
 */
export const IKON_MATERIAL = [
  'account_balance',
  'arrow_forward_ios',
  'block',
  'business_center',
  'calendar_today',
  'chat',
  'check_circle',
  'cloud_off',
  'coffee',
  'confirmation_number',
  'description',
  'download',
  'event_available',
  'event_busy',
  'expand_more',
  'groups',
  'help',
  'info',
  'location_on',
  'lock',
  'menu_book',
  'navigate_next',
  'payments',
  'person_check',
  'qr_code_2',
  'qr_code_scanner',
  'record_voice_over',
  'restaurant',
  'schedule',
  'verified',
  'video_library',
  'workspace_premium',
] as const;

/**
 * Google menolak (HTTP 400) `icon_names` yang tidak urut abjad, jadi diurutkan
 * di sini, bukan dipercayakan ke urutan tulisan di atas.
 *
 * wght dikunci 400 karena tidak ada ikon yang memakai ketebalan lain. FILL
 * tetap rentang 0..1 karena sebagian ikon diisi penuh lewat
 * `fontVariationSettings: "'FILL' 1"`.
 */
export const URL_FONT_IKON =
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@400,0..1' +
  `&icon_names=${[...IKON_MATERIAL].sort().join(',')}` +
  '&display=block';
