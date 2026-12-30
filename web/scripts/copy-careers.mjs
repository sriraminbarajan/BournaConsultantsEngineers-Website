import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// GitHub Pages needs a real file at /careers/. It is the home page with its own title and address,
// so search engines list it as a page of its own.
const root = dirname(fileURLToPath(import.meta.url))
const dist = resolve(root, '../dist')
const dir = resolve(dist, 'careers')

const title = 'Careers | Bourna Consultants Engineers'
const description =
  'Open drafting roles at Bourna Consultants Engineers, West Mambalam, Chennai. AutoCAD drafting, B.E. Civil freshers welcome.'
const url = 'https://www.bournace.com/careers/'

let html = readFileSync(resolve(dist, 'index.html'), 'utf8')
const swap = (pattern, value) => {
  if (!pattern.test(html)) throw new Error(`copy-careers: nothing matches ${pattern}`)
  html = html.replace(pattern, (_, before, after) => before + value + after)
}
swap(/(<title>)[^<]*(<\/title>)/, title)
swap(/(<meta\s+name="description"\s+content=")[^"]*(")/, description)
swap(/(<link rel="canonical" href=")[^"]*(")/, url)
swap(/(<meta property="og:url" content=")[^"]*(")/, url)
swap(/(<meta property="og:title" content=")[^"]*(")/, title)
swap(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, description)
swap(/(<meta name="twitter:title" content=")[^"]*(")/, title)
swap(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, description)

mkdirSync(dir, { recursive: true })
writeFileSync(resolve(dir, 'index.html'), html)
