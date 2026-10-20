/**
 * Membuat salinan gambar public/ dalam beberapa lebar, supaya browser menerima berkas yang
 * pas dengan slotnya.
 *
 * images.loaderFile menunjuk sanityImageLoader, jadi berkas /public tidak pernah lewat
 * optimizer Next. Diperkecil di sini (saat build, sekali) supaya sharp tidak pernah jalan
 * di hosting bersama.
 *
 * Hasil: public/_img/w<lebar>/<path asli>.webp
 * Manifest: app/lib/localImageVariants.ts, lebar terbesar tiap sumber, supaya loader tahu
 * varian mana yang ada tanpa membaca disk (loader juga jalan di browser). Manifest yang sama
 * menyimpan hash pendek tiap sumber untuk `?v=`: gambar disajikan `immutable` setahun, jadi
 * berkas yang diganti dengan nama sama butuh URL baru.
 *
 * Pemakaian: node scripts/generate-image-variants.mjs [--force]
 */

import sharp from 'sharp';
import { createHash } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUT_DIR = path.join(PUBLIC_DIR, '_img');
const MANIFEST = path.join(ROOT, 'app', 'lib', 'localImageVariants.ts');

// Sumber hanya mendapat varian yang lebih sempit darinya, jadi tidak ada yang diperbesar.
// Sengaja sedikit: tiap anak tangga berkas sungguhan di hosting yang jatah inode-nya terbatas,
// dan ini menutupi lebar yang memang diminta situs ini (dicek terhadap semua prop `sizes`;
// 256 untuk logo partner 140px di layar 2x).
const LADDER = [256, 384, 640, 828, 1080, 1600];

// Di bawah ini, penghematannya lebih kecil dari biaya berkas tambahannya.
const MIN_SOURCE_BYTES = 15 * 1024;

// Satu kualitas untuk semua varian. Prop `quality` diabaikan untuk berkas lokal (lihat
// loader); satu pemakaian quality={90} tidak sepadan dengan menggandakan jumlah berkas.
const QUALITY = 82;

const SOURCE_EXTENSIONS = ['.webp', '.png', '.jpg', '.jpeg'];

const force = process.argv.includes('--force');

/** Semua gambar di public/, kecuali varian buatan skrip ini sendiri. */
async function findSources(dir) {
  const results = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (fullPath === OUT_DIR) continue;
      results.push(...(await findSources(fullPath)));
    } else if (SOURCE_EXTENSIONS.includes(path.extname(entry.name).toLowerCase())) {
      results.push(fullPath);
    }
  }
  return results;
}

/** "/hero-images/hero-slide-1.webp": src seperti tertulis di JSX. */
function toPublicPath(fullPath) {
  return '/' + path.relative(PUBLIC_DIR, fullPath).split(path.sep).join('/');
}

/** Varian selalu WebP, apa pun format sumbernya. */
function toVariantPath(publicPath, width) {
  return `/_img/w${width}${publicPath.replace(/\.(webp|png|jpe?g)$/i, '.webp')}`;
}

/**
 * Menghapus varian yang sumbernya sudah tidak ada di public/, lalu folder yang jadi kosong.
 * Dicocokkan tanpa ekstensi karena sumber .png menghasilkan varian .webp.
 */
async function removeOrphans(publicPaths) {
  const stem = (p) => p.replace(/\.(webp|png|jpe?g)$/i, '');
  const live = new Set([...publicPaths].map(stem));
  let removed = 0;

  async function sweep(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await sweep(fullPath);
        if ((await fs.readdir(fullPath)).length === 0) await fs.rmdir(fullPath);
        continue;
      }
      // "_img/w640/hero-images/x.webp" -> "/hero-images/x"
      const rel = path.relative(OUT_DIR, fullPath).split(path.sep).slice(1).join('/');
      if (!live.has(stem('/' + rel))) {
        await fs.unlink(fullPath);
        removed++;
      }
    }
  }

  await sweep(OUT_DIR).catch((err) => {
    if (err.code !== 'ENOENT') throw err;
  });
  return removed;
}

async function main() {
  const sources = await findSources(PUBLIC_DIR);
  const manifest = {};
  const versions = {};
  let written = 0;
  let skipped = 0;
  let bytesBefore = 0;
  let bytesAfter = 0;

  for (const source of sources) {
    const publicPath = toPublicPath(source);
    const { size } = await fs.stat(source);

    // Hash sumber, bukan varian: satu nilai per gambar. Diambil sebelum pemeriksaan ukuran
    // dan lebar di bawah, karena gambar yang terlalu kecil untuk diberi varian tetap
    // disajikan immutable setahun.
    versions[publicPath] = createHash('sha1')
      .update(await fs.readFile(source))
      .digest('hex')
      .slice(0, 8);

    if (size < MIN_SOURCE_BYTES) continue;

    let metadata;
    try {
      metadata = await sharp(source).metadata();
    } catch (err) {
      console.warn(`  ! skipped ${publicPath}: ${err.message}`);
      continue;
    }

    const steps = LADDER.filter((step) => step < metadata.width);
    if (steps.length === 0) continue;

    for (const step of steps) {
      const outPath = path.join(PUBLIC_DIR, toVariantPath(publicPath, step).slice(1));

      // Dibuat ulang hanya kalau sumbernya lebih baru, supaya mengganti satu gambar tidak
      // meng-encode ulang semuanya.
      if (!force) {
        try {
          const [src, out] = await Promise.all([fs.stat(source), fs.stat(outPath)]);
          if (out.mtimeMs >= src.mtimeMs) {
            skipped++;
            bytesBefore += size;
            bytesAfter += out.size;
            continue;
          }
        } catch {
          // Belum ada varian; lanjut menulisnya.
        }
      }

      await fs.mkdir(path.dirname(outPath), { recursive: true });
      await sharp(source)
        .resize(step, null, { withoutEnlargement: true })
        .webp({ quality: QUALITY })
        .toFile(outPath);

      const { size: outSize } = await fs.stat(outPath);
      bytesBefore += size;
      bytesAfter += outSize;
      written++;
    }

    manifest[publicPath] = steps[steps.length - 1];
  }

  // Varian yang sumbernya dihapus atau diganti nama. Tidak ada yang lain yang membuangnya,
  // padahal tiap berkas memakan jatah inode hosting.
  const removed = await removeOrphans(new Set(sources.map(toPublicPath)));

  const entries = Object.keys(manifest)
    .sort()
    .map((key) => `  ${JSON.stringify(key)}: ${manifest[key]},`)
    .join('\n');
  const versionEntries = Object.keys(versions)
    .sort()
    .map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(versions[key])},`)
    .join('\n');

  await fs.writeFile(
    MANIFEST,
    `// DIBUAT OTOMATIS oleh scripts/generate-image-variants.mjs. Jangan diedit tangan.
//
// Lebar varian terbesar tiap gambar /public. Loader memilih anak tangga terkecil yang
// masih menutupi lebar yang diminta, dan memakai berkas asli kalau permintaannya lebih lebar.
export const VARIANT_LADDER = [${LADDER.join(', ')}] as const;

export const localImageVariants: Record<string, number> = {
${entries}
};

// Hash pendek tiap berkas sumber, ditambahkan loader sebagai ?v= supaya gambar yang
// diganti mendapat URL baru, bukan salinan lama yang di-cache setahun.
export const localImageVersions: Record<string, string> = {
${versionEntries}
};
`,
    'utf8',
  );

  const mb = (n) => (n / 1024 / 1024).toFixed(1) + ' MB';
  console.log(
    `OK ${Object.keys(manifest).length} images, ${written} variants written, ${skipped} up to date`,
  );
  console.log(`  ${mb(bytesBefore)} of originals -> ${mb(bytesAfter)} of variants`);
  if (removed) console.log(`  ${removed} orphaned variants removed`);
  console.log(`  manifest: ${path.relative(ROOT, MANIFEST)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
