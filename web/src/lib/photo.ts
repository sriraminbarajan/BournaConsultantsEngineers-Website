import sizes from '../data/photoSizes.json'

/** Widths and height of a project photo and its smaller copy, keyed by file name. */
const table = sizes as Record<string, number[]>

export function photo(src: string) {
  const name = src.slice(src.lastIndexOf('/') + 1).replace('.webp', '')
  const size = table[name]
  if (!size) return { ratio: 4 / 3, srcSet: undefined }
  const [smallWidth, width, height] = size
  return {
    ratio: width / height,
    srcSet: `${src.replace('.webp', '-sm.webp')} ${smallWidth}w, ${src} ${width}w`,
  }
}
