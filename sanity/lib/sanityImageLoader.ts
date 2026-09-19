import { createImageUrlBuilder } from '@sanity/image-url'

import { localImageVariants, localImageVersions, VARIANT_LADDER } from '@/app/lib/localImageVariants'
import { dataset, projectId } from '../env'

// Next.js `images.loaderFile`: delegates resizing to Sanity's own CDN
// instead of optimizing on our own server, so article images cost the
// origin nothing.
const builder = createImageUrlBuilder({ projectId, dataset })

export default function sanityImageLoader({
  src,
  width,
  quality,
}: {
  src: string
  width: number
  quality?: number
}) {
  if (!src.includes('cdn.sanity.io')) {
    // A local /public file. `scripts/generate-image-variants.mjs` pre-resizes
    // these at build time into /_img/w<step>/, so the browser gets a file that
    // fits the slot instead of the full-size original: sharp runs on our
    // machine, never on the shared host. `quality` is deliberately ignored:
    // the variants are baked at one quality (see the script).
    const widest = localImageVariants[src]
    // Every image is cached `immutable` for a year, so a file replaced under
    // the same name needs a different URL or returning visitors keep the old
    // one. The static server ignores the query string; the browser cache does not.
    const version = localImageVersions[src] ? `v=${localImageVersions[src]}` : ''
    if (widest) {
      const step = VARIANT_LADDER.find((candidate) => candidate >= width && candidate <= widest)
      if (step) {
        // encodeURI is required: some filenames contain spaces/parens, and an
        // un-encoded space in a srcset candidate breaks the srcset parser.
        const url = encodeURI(`/_img/w${step}${src.replace(/\.(webp|png|jpe?g)$/i, '.webp')}`)
        return version ? `${url}?${version}` : url
      }
    }

    // No variant covers this width (the slot is wider than the source, or the
    // file was too small to be worth resizing), serve the original. The
    // `/public` static file server ignores query strings, so the `w` param just
    // makes the URL vary with `width`, which is all Next.js checks for to
    // confirm a loader "implements width" (avoids its console warning).
    return `${encodeURI(src)}?w=${width}${version ? `&${version}` : ''}`
  }

  return builder.image(src).width(width).quality(quality ?? 75).auto('format').fit('max').url()
}
