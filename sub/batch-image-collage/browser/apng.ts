/**
 * APNG assembler (H-01, APNG half of the animation promise).
 *
 * The browser already has a PNG encoder, so the only work left is the animation
 * container: parse each frame's PNG, keep its IHDR and IDAT, and emit the APNG chunks
 * around them. No dependency, no second encoder, and full 24-bit colour with real
 * alpha — the two things GIF cannot do.
 *
 * Chunk layout written here:
 *   signature · IHDR · acTL · fcTL(0) · IDAT · {fcTL(n) · fdAT(n+1)} · IEND
 */

const SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array, seed = 0xffffffff): number {
  let crc = seed >>> 0
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return crc >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index)
  out.set(data, 8)
  // The CRC covers the type and the data, not the length.
  const crc = crc32(out.subarray(4, 8 + data.length))
  view.setUint32(8 + data.length, crc >>> 0)
  return out
}

interface PngChunks {
  ihdr: Uint8Array
  idat: Uint8Array[]
}

/** Reads the chunks of a regular PNG written by the browser's encoder. */
export function parsePng(bytes: Uint8Array): PngChunks {
  for (let index = 0; index < SIGNATURE.length; index += 1) {
    if (bytes[index] !== SIGNATURE[index]) throw new Error('apng: not a PNG')
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const idat: Uint8Array[] = []
  let ihdr: Uint8Array | null = null
  let offset = 8

  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') ihdr = data
    if (type === 'IDAT') idat.push(data)
    if (type === 'IEND') break
    offset += 12 + length
  }

  if (!ihdr) throw new Error('apng: PNG has no IHDR')
  if (idat.length === 0) throw new Error('apng: PNG has no IDAT')
  return { ihdr, idat }
}

export interface ApngOptions {
  width: number
  height: number
  /** 0 = loop forever, like GIF's NETSCAPE count. */
  loop: number
  /** Delay between frames, in milliseconds. */
  delayMs: number
}

/** fcTL payload; delay is expressed as a fraction of a second. */
function frameControl(sequence: number, options: ApngOptions): Uint8Array {
  const payload = new Uint8Array(26)
  const view = new DataView(payload.buffer)
  view.setUint32(0, sequence)
  view.setUint32(4, options.width)
  view.setUint32(8, options.height)
  view.setUint32(12, 0) // x offset
  view.setUint32(16, 0) // y offset
  const delay = Math.max(1, Math.round(options.delayMs))
  view.setUint16(20, delay) // numerator
  view.setUint16(22, 1000) // denominator: milliseconds
  payload[24] = 1 // dispose: clear to background, so transparent frames do not ghost
  payload[25] = 0 // blend: source
  return payload
}

/**
 * Assembles APNG from per-frame PNG bytes. Every frame must share the canvas size;
 * the first frame's IHDR is the one written to the file.
 */
export function assembleApng(framePngs: Uint8Array[], options: ApngOptions): Uint8Array {
  if (framePngs.length === 0) throw new Error('apng: no frames')
  if (options.width <= 0 || options.height <= 0) throw new Error('apng: empty canvas')

  const first = parsePng(framePngs[0])
  const parts: Uint8Array[] = [SIGNATURE, chunk('IHDR', first.ihdr)]

  // acTL: frame count and play count (0 = infinite).
  const actl = new Uint8Array(8)
  new DataView(actl.buffer).setUint32(0, framePngs.length)
  new DataView(actl.buffer).setUint32(4, Math.max(0, options.loop))
  parts.push(chunk('acTL', actl))

  let sequence = 0
  parts.push(chunk('fcTL', frameControl(sequence, options)))
  sequence += 1
  for (const idat of first.idat) parts.push(chunk('IDAT', idat))

  for (const png of framePngs.slice(1)) {
    const frame = parsePng(png)
    parts.push(chunk('fcTL', frameControl(sequence, options)))
    sequence += 1
    for (const idat of frame.idat) {
      // fdAT is "sequence number + the IDAT payload".
      const payload = new Uint8Array(4 + idat.length)
      new DataView(payload.buffer).setUint32(0, sequence)
      payload.set(idat, 4)
      parts.push(chunk('fdAT', payload))
      sequence += 1
    }
  }

  parts.push(chunk('IEND', new Uint8Array(0)))
  return concat(parts)
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

/** Chunk types in file order — used by tests and by the export pre-check. */
export function apngChunkTypes(bytes: Uint8Array): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const types: string[] = []
  let offset = 8
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
    types.push(type)
    if (type === 'IEND') break
    offset += 12 + length
  }
  return types
}
