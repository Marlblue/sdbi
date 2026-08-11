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
    // shared host.
    return src
  }

  return builder.image(src).width(width).quality(quality ?? 75).auto('format').fit('max').url()
}
