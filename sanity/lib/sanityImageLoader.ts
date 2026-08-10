import { createImageUrlBuilder } from '@sanity/image-url'

import { dataset, projectId } from '../env'

// Next.js `images.loaderFile` — delegates resizing to Sanity's own CDN
// instead of Vercel's Image Optimization API, so article images don't
// count against the Vercel image transformation quota.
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
    // Not a Sanity asset (e.g. local /public assets) — fall back to
    // Next.js's default built-in image optimization route.
    return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality ?? 75}`
  }

  return builder.image(src).width(width).quality(quality ?? 75).auto('format').fit('max').url()
}
