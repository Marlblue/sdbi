/**
 * Pre-generate resized copies of the images in public/ so next/image can hand
 * the browser a file that matches the slot it renders into.
 *
 * Why this exists: images.loaderFile points at sanityImageLoader, which means
 * Next never routes /public files through its own optimizer. Before this
 * script, the loader just appended `?w=384` to the original URL, and the static
 * file server ignores the query string, so a 946 KB source was being sent to a
 * 384px-wide slot. Lighthouse measured 2.5 MB of waste on the homepage alone.
 *
 * Resizing here (build time, once) rather than in the Next optimizer (runtime,
 * per unique size) keeps sharp off the shared host entirely, which is the
 * constraint that made the loader take the shortcut in the first place.
 *
 * Output: public/_img/w<width>/<original path>.webp
 * Manifest: app/lib/localImageVariants.ts, maps each source path to the
 * largest ladder step generated for it, so the loader knows what exists
 * without touching the filesystem (it also runs in the browser).
 *
 * Versions: the same manifest also carries a short hash of each source's
 * bytes, which the loader appends as `?v=`. Every image is served `immutable`
 * for a year (next.config.ts), so replacing a file under the same name used to
 * leave returning visitors on the old picture indefinitely: the browser never
 * asks again. A new hash means a new URL, so it has to.
 *
 * Usage: node scripts/generate-image-variants.mjs [--force]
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

// A source image only gets a variant for steps strictly narrower than itself,
// so nothing is ever upscaled. Kept short on purpose: every step is a real file
// on a shared host with an inode budget, and these cover the widths Next
// actually asks for on this site (checked against every `sizes` prop in app/;
// 256 is what the 140px-wide partner logos resolve to at 2x).
const LADDER = [256, 384, 640, 828, 1080, 1600];

// Below this, a resize saves less than the extra request/inode costs.
const MIN_SOURCE_BYTES = 15 * 1024;

// One quality for every variant. next/image's `quality` prop is ignored for
// local files (see the loader), so pre-generating a second full ladder for the
// single quality={90} call site is not worth doubling the file count.
const QUALITY = 82;

const SOURCE_EXTENSIONS = ['.webp', '.png', '.jpg', '.jpeg'];

const force = process.argv.includes('--force');

/** Every image under public/, excluding the variants we generate ourselves. */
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

/** "/hero-images/hero-slide-1.webp": the src as it appears in the JSX. */
function toPublicPath(fullPath) {
  return '/' + path.relative(PUBLIC_DIR, fullPath).split(path.sep).join('/');
}

/** Variants are always WebP, whatever the source was. */
function toVariantPath(publicPath, width) {
  return `/_img/w${width}${publicPath.replace(/\.(webp|png|jpe?g)$/i, '.webp')}`;
}

/**
 * Deletes every variant with no source left in public/, then any directory
 * that leaves empty. Matched without the extension because a .png source
 * produces a .webp variant.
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

    // Hash of the source, not the variants: every variant is derived from it,
    // and one value per image keeps the manifest small. Taken before the size
    // and width checks below: an image too small to get variants is still
    // served immutable for a year, and it was exactly those (the hero and
    // transformation backgrounds, ~10 KB each) that kept showing the old file
    // to returning visitors after being replaced.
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

      // Regenerate only when the source is newer than the variant, so a
      // rebuild after changing one image doesn't re-encode all 90.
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
          // No variant yet, so fall through and write it.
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

  // Variants whose source was deleted or renamed. Nothing else removes them,
  // so they stay committed and deployed, each one a file on a shared host with
  // an inode budget.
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
    `// GENERATED by scripts/generate-image-variants.mjs. Do not edit by hand.
//
// Maps a /public image to the widest pre-generated variant it has. The loader
// picks the narrowest ladder step that still covers the requested width, and
// falls back to the original file when the request is wider than this value.
export const VARIANT_LADDER = [${LADDER.join(', ')}] as const;

export const localImageVariants: Record<string, number> = {
${entries}
};

// Short hash of each source file, appended by the loader as ?v= so a replaced
// image gets a new URL instead of the year-long cached copy of the old one.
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
