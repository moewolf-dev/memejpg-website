/**
 * Generates deterministic PNG fixtures for tests.
 *
 * Hand-rolled on purpose: no image dependency, no network, byte-identical on
 * every machine, and the output is a *valid* PNG that real decoders accept.
 *
 * Usage: node scripts/make-test-images.mjs
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'tests', 'fixtures', 'images', 'standard')

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(typeAndData), 0)
  return Buffer.concat([length, typeAndData, crc])
}

/** Solid RGB PNG with a diagonal stripe so orientation bugs are visible. */
function makePng(width, height, rgb) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // colour type: truecolour
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 3 + 1)
    raw[rowStart] = 0 // filter: none
    for (let x = 0; x < width; x += 1) {
      const offset = rowStart + 1 + x * 3
      const stripe = (x + y) % 16 < 4
      raw[offset] = stripe ? 255 : rgb[0]
      raw[offset + 1] = stripe ? 255 : rgb[1]
      raw[offset + 2] = stripe ? 255 : rgb[2]
    }
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync(outDir, { recursive: true })

const fixtures = [
  ['solid-red-64x48.png', 64, 48, [220, 40, 40]],
  ['solid-green-48x64.png', 48, 64, [40, 200, 90]],
  ['solid-blue-64x64.png', 64, 64, [40, 90, 220]],
  ['wide-320x80.png', 320, 80, [200, 200, 40]],
  ['with space in name.png', 32, 32, [120, 120, 220]],
]

for (const [name, width, height, rgb] of fixtures) {
  const file = path.join(outDir, name)
  writeFileSync(file, makePng(width, height, rgb))
  console.log(`wrote ${path.relative(root, file)} (${width}x${height})`)
}

// A file that claims to be a PNG but is not: exercises the decode error path.
writeFileSync(path.join(outDir, 'broken.png'), Buffer.from('not really a png', 'utf8'))
console.log('wrote tests/fixtures/images/standard/broken.png')
