import { createImageUrlBuilder } from '@sanity/image-url'

import { dataset, projectId } from '../env'

// Next.js `images.loaderFile` — delegates resizing to Sanity's own CDN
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
    // Not a Sanity asset — a local /public file. These are already
    // hand-converted to .webp (see scripts/convert-to-webp.mjs), so serve
    // them as-is rather than paying sharp's CPU cost per request on the
    // shared host. The `/public` static file server ignores query strings,
    // so this still returns the same file byte-for-byte — the `w` param
    // just makes the URL vary with `width`, which is all Next.js checks for
    // to confirm a loader "implements width" (avoids its console warning).
    // encodeURI is required: some filenames contain spaces/parens, and an
    // un-encoded space in a srcset candidate breaks the srcset parser.
    return `${encodeURI(src)}?w=${width}`
  }

  return builder.image(src).width(width).quality(quality ?? 75).auto('format').fit('max').url()
}
