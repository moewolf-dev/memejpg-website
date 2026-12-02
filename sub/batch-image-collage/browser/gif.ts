/**
 * Minimal GIF89a encoder (H-01).
 *
 * Why hand-written instead of a dependency: the collage chunk must stay inside the
 * 80 kB gzip budget, the app promises to work offline, and a dependency that lazily
 * loads is still a supply-chain and bundle cost for a format we can emit in ~150
 * lines. The trade-off is a fixed 256-colour palette (6×6×6 cube plus greys) rather
 * than per-frame median-cut; documented in the plan as D-35.
 *
 * Output is a looping GIF with a per-frame delay. Frames must share one palette,
 * which is why the palette is chosen globally rather than per frame.
 */

/** 6×6×6 colour cube (216) plus 40 evenly spaced greys = 256 entries. */
export const GIF_PALETTE: readonly number[] = (() => {
  const levels = [0, 51, 102, 153, 204, 255]
  const palette: number[] = []
  for (const red of levels) for (const green of levels) for (const blue of levels) palette.push(red, green, blue)
  for (let index = 0; index < 40; index += 1) {
    const grey = Math.round((index * 255) / 39)
    palette.push(grey, grey, grey)
  }
  return palette
})()

/** Maps every possible RGB value to a palette index once, so encoding stays linear. */
let lookup: Uint8Array | null = null

function paletteLookup(): Uint8Array {
  if (lookup) return lookup
  const table = new Uint8Array(256 * 256 * 256)
  const levels = [0, 51, 102, 153, 204, 255]
  for (let red = 0; red < 256; red += 1) {
    const r = Math.round(red / 51)
    void r
    for (let green = 0; green < 256; green += 1) {
      for (let blue = 0; blue < 256; blue += 1) {
        // Nearest cube level per channel, then the closest of the two greys.
        let bestGreen = 51
        let bestBlue = 51
        bestGreen = levels.reduce((best, level) => (Math.abs(level - green) < Math.abs(best - green) ? level : best), levels[0])
        bestBlue = levels.reduce((best, level) => (Math.abs(level - blue) < Math.abs(best - blue) ? level : best), levels[0])
        const cubeIndex =
          (red < 26 ? 0 : red < 77 ? 1 : red < 128 ? 2 : red < 179 ? 3 : red < 230 ? 4 : 5) * 36 +
          levels.indexOf(bestGreen) * 6 +
          levels.indexOf(bestBlue)
        table[(red << 16) | (green << 8) | blue] = cubeIndex
      }
    }
  }
  lookup = table
  return table
}

class ByteWriter {
  private bytes: number[] = []

  byte(value: number): void {
    this.bytes.push(value & 0xff)
  }

  bytesOf(values: readonly number[]): void {
    for (const value of values) this.byte(value)
  }

  u16(value: number): void {
    this.byte(value & 0xff)
    this.byte((value >> 8) & 0xff)
  }

  ascii(text: string): void {
    for (let index = 0; index < text.length; index += 1) this.byte(text.charCodeAt(index))
  }

  /** Sub-blocks of at most 255 bytes, terminated by a zero-length block. */
  subBlocks(data: Uint8Array): void {
    let offset = 0
    while (offset < data.length) {
      const size = Math.min(255, data.length - offset)
      this.byte(size)
      for (let index = 0; index < size; index += 1) this.byte(data[offset + index])
      offset += size
    }
    this.byte(0)
  }

  toUint8Array(): Uint8Array {
    return Uint8Array.from(this.bytes)
  }
}

/** LZW as specified by GIF: LSB-first bit packing, clear code at start. */
function lzwEncode(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clearCode = 1 << minCodeSize
  const endCode = clearCode + 1
  let codeSize = minCodeSize + 1
  let nextCode = endCode + 1
  let dictionary = new Map<string, number>()

  const out: number[] = []
  let accumulator = 0
  let bits = 0

  const emit = (code: number) => {
    accumulator |= code << bits
    bits += codeSize
    while (bits >= 8) {
      out.push(accumulator & 0xff)
      accumulator >>= 8
      bits -= 8
    }
  }

  const reset = () => {
    dictionary = new Map()
    nextCode = endCode + 1
    codeSize = minCodeSize + 1
  }

  emit(clearCode)
  reset()

  let prefix = ''
  for (const value of indices) {
    const character = String.fromCharCode(value)
    const combined = prefix + character
    if (prefix !== '' && dictionary.has(combined)) {
      prefix = combined
      continue
    }
    if (prefix !== '') {
      const code = prefix.length === 1 ? prefix.charCodeAt(0) : dictionary.get(prefix)
      if (code !== undefined) emit(code)
      if (nextCode < 4096) {
        dictionary.set(combined, nextCode)
        nextCode += 1
        // The decoder widens its code size as soon as the table reaches the current
        // capacity, so the encoder must widen at exactly the same point.
        if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
      } else {
        emit(clearCode)
        reset()
      }
    }
    prefix = character
  }

  if (prefix !== '') {
    const code = prefix.length === 1 ? prefix.charCodeAt(0) : dictionary.get(prefix)
    if (code !== undefined) emit(code)
  }
  emit(endCode)
  if (bits > 0) out.push(accumulator & 0xff)

  return Uint8Array.from(out)
}

/** Palette slot reserved for transparency; the last grey is never missed. */
export const TRANSPARENT_INDEX = 255

/** Converts RGBA pixels to palette indices using the fixed cube palette. */
export function toPaletteIndices(data: Uint8ClampedArray, alphaThreshold = 0): Uint8Array {
  const table = paletteLookup()
  const pixels = Math.floor(data.length / 4)
  const indices = new Uint8Array(pixels)
  for (let index = 0; index < pixels; index += 1) {
    const offset = index * 4
    // Threshold 0 keeps every pixel opaque; a positive threshold maps translucent
    // pixels to the reserved transparent slot instead of a dark colour.
    if (alphaThreshold > 0 && data[offset + 3] < alphaThreshold) {
      indices[index] = TRANSPARENT_INDEX
      continue
    }
    indices[index] = table[(data[offset] << 16) | (data[offset + 1] << 8) | data[offset + 2]]
  }
  return indices
}

export interface GifFrame {
  /** RGBA pixels, width × height × 4. */
  data: Uint8ClampedArray
  /** Display duration in milliseconds. */
  delayMs: number
}

/**
 * Encodes frames into a looping GIF89a. `loop` is the NETSCAPE repetition count,
 * where 0 means "loop forever".
 */
export interface GifOptions {
  /**
   * When true, pixels below the alpha threshold become the reserved transparent
   * index and the frame declares transparency. Without this a transparent collage
   * background would be encoded as black.
   */
  transparent?: boolean
}

export function encodeGif(
  frames: readonly GifFrame[],
  width: number,
  height: number,
  loop = 0,
  options: GifOptions = {},
): Uint8Array {
  if (frames.length === 0) throw new Error('gif: no frames')
  if (width <= 0 || height <= 0) throw new Error('gif: empty canvas')

  const writer = new ByteWriter()
  writer.ascii('GIF89a')
  writer.u16(width)
  writer.u16(height)
  // Global colour table: 256 entries, 8 bits per channel, table present.
  writer.byte(0xf7)
  writer.byte(0)
  writer.byte(0)
  const palette = [...GIF_PALETTE]
  if (options.transparent) {
    // The transparent entry still needs a colour; nothing renders it.
    palette[TRANSPARENT_INDEX * 3] = 0
    palette[TRANSPARENT_INDEX * 3 + 1] = 0
    palette[TRANSPARENT_INDEX * 3 + 2] = 0
  }
  writer.bytesOf(palette)

  if (loop >= 0) {
    writer.byte(0x21)
    writer.byte(0xff)
    writer.byte(11)
    writer.ascii('NETSCAPE2.0')
    writer.byte(3)
    writer.byte(1)
    writer.u16(loop)
    writer.byte(0)
  }

  for (const frame of frames) {
    const delay = Math.max(1, Math.round(frame.delayMs / 10))
    writer.byte(0x21)
    writer.byte(0xf9)
    writer.byte(4)
    // Disposal method 1 (do not dispose); bit 0 declares a transparent index.
    writer.byte(options.transparent ? 0x05 : 0x04)
    writer.u16(delay)
    writer.byte(options.transparent ? TRANSPARENT_INDEX : 0)
    writer.byte(0)

    writer.byte(0x2c)
    writer.u16(0)
    writer.u16(0)
    writer.u16(width)
    writer.u16(height)
    writer.byte(0)

    const indices = toPaletteIndices(frame.data, options.transparent ? 128 : 0)

    writer.byte(8)
    writer.subBlocks(lzwEncode(indices, 8))
  }

  writer.byte(0x3b)
  return writer.toUint8Array()
}
