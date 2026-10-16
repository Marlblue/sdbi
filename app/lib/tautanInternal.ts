/**
 * Rapikan tautan di isi artikel yang menunjuk ke situs ini sendiri.
 *
 * Isi artikel ditempel dari mana-mana: WordPress lama (garis miring di ujung, arsip
 * /2026/01/), www dan http, bahkan alamat Studio yang tersalin dari tab editor. Semuanya
 * tetap sampai lewat redirect, tapi tiap klik melewati satu-dua lompatan, Google melihat
 * tautan internal yang mengarah ke redirect, dan tautan Studio membawa pengunjung ke
 * halaman login. Tautan ke situs lain dikembalikan apa adanya.
 */

const HOST = 'sekolahdigitalbisnis.com';

export function rapikanTautanInternal(href: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return href;
  }
  if (url.hostname !== HOST && url.hostname !== `www.${HOST}`) return href;
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return href;

  let path = url.pathname;

  // Alamat dokumen di Studio: /studio/structure/article;article-<slug>. ID dokumen artikel
  // di dataset ini memang "article-" + slug-nya.
  const studio = /^\/studio\/.*;article-([a-z0-9-]+)$/.exec(path);
  if (studio) return `/${studio[1]}`;

  // Arsip bulanan WordPress tidak ada padanannya; yang paling dekat daftar artikel.
  if (/^\/\d{4}\/\d{2}\/?$/.test(path)) return '/blog';

  if (path.length > 1) path = path.replace(/\/+$/, '');
  return `${path}${url.search}${url.hash}`;
}
