import { createImageUrlBuilder } from '@sanity/image-url'

import { localImageVariants, localImageVersions, VARIANT_LADDER } from '@/app/lib/localImageVariants'
import { dataset, projectId } from '../env'

// `images.loaderFile` Next: gambar Sanity diperkecil oleh CDN Sanity sendiri, bukan oleh
// server kita, jadi gambar artikel tidak membebani hosting.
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
    // Berkas lokal /public. scripts/generate-image-variants.mjs sudah memperkecilnya saat
    // build ke /_img/w<lebar>/, jadi sharp tidak pernah jalan di hosting. `quality`
    // diabaikan: variannya dibuat dengan satu kualitas.
    const widest = localImageVariants[src]
    // Gambar di-cache `immutable` setahun, jadi berkas yang diganti dengan nama sama butuh
    // URL berbeda. Server statis mengabaikan query string, cache browser tidak.
    const version = localImageVersions[src] ? `v=${localImageVersions[src]}` : ''
    if (widest) {
      const step = VARIANT_LADDER.find((candidate) => candidate >= width && candidate <= widest)
      if (step) {
        // encodeURI wajib: ada nama berkas berspasi/berkurung, dan spasi di srcset merusaknya.
        const url = encodeURI(`/_img/w${step}${src.replace(/\.(webp|png|jpe?g)$/i, '.webp')}`)
        return version ? `${url}?${version}` : url
      }
    }

    // Tidak ada varian untuk lebar ini (slotnya lebih lebar dari sumber, atau berkasnya
    // terlalu kecil untuk diperkecil): sajikan aslinya. `w` cuma membuat URL ikut berubah
    // dengan `width`, yang diperiksa Next untuk memastikan loader "memakai width".
    return `${encodeURI(src)}?w=${width}${version ? `&${version}` : ''}`
  }

  return builder.image(src).width(width).quality(quality ?? 75).auto('format').fit('max').url()
}
