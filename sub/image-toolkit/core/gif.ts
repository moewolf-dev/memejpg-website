import { ANIMATION_LIMITS, assertAnimationLimits, type AnimationLimits } from './animation'
import { ToolkitError } from './errors'

export interface GifFrame {
  data: Uint8ClampedArray
  delayMs: number
  disposal: number
  transparent: boolean
  left: number
  top: number
  width: number
  height: number
}

export interface GifAnimation {
  width: number
  height: number
  loop: number | null
  frames: GifFrame[]
}

function u16le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8)
}

function readSubBlocks(bytes: Uint8Array, start: number): { data: Uint8Array; next: number } {
  const parts: Uint8Array[] = []
  let offset = start
  let size = 0
  while (offset < bytes.length) {
    const length = bytes[offset]
    offset += 1
    if (length === 0) break
    if (offset + length > bytes.length) throw new ToolkitError('FRAMES-1003', 'truncated GIF data block')
    parts.push(bytes.subarray(offset, offset + length))
    size += length
    offset += length
  }
  const data = new Uint8Array(size)
  let cursor = 0
  for (const part of parts) {
    data.set(part, cursor)
    cursor += part.length
  }
  return { data, next: offset }
}

function lzwDecode(minCodeSize: number, data: Uint8Array, expected: number): Uint8Array {
  const clear = 1 << minCodeSize
  const end = clear + 1
  const output = new Uint8Array(expected)
  const prefix = new Int16Array(4096)
  const suffix = new Uint8Array(4096)
  const stack = new Uint8Array(4096)
  let codeSize = minCodeSize + 1
  let nextCode = end + 1
  let oldCode = -1
  let firstChar = 0
  let accumulator = 0
  let bits = 0
  let bytePos = 0
  let outPos = 0
  while (outPos < expected) {
    while (bits < codeSize) {
      if (bytePos >= data.length) return output
      accumulator |= data[bytePos] << bits
      bits += 8
      bytePos += 1
    }
    const code = accumulator & ((1 << codeSize) - 1)
    accumulator >>>= codeSize
    bits -= codeSize
    if (code === clear) {
      codeSize = minCodeSize + 1
      nextCode = end + 1
      oldCode = -1
      continue
    }
    if (code === end) break
    if (code > nextCode || (code === nextCode && oldCode === -1)) {
      throw new ToolkitError('FRAMES-1003', 'invalid GIF LZW stream')
    }
    let inCode = code
    let sp = 0
    if (code === nextCode) {
      if (oldCode < 0) throw new ToolkitError('FRAMES-1003', 'invalid GIF LZW stream')
      stack[sp++] = firstChar
      inCode = oldCode
    }
    while (inCode >= clear) {
      if (sp >= 4096 || inCode >= 4096) throw new ToolkitError('FRAMES-1003', 'invalid GIF LZW dictionary')
      stack[sp++] = suffix[inCode]
      inCode = prefix[inCode]
    }
    stack[sp++] = inCode & 0xff
    firstChar = inCode & 0xff
    while (sp > 0 && outPos < expected) output[outPos++] = stack[--sp]
    if (oldCode >= 0 && nextCode < 4096) {
      prefix[nextCode] = oldCode
      suffix[nextCode] = firstChar
      nextCode += 1
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
    }
    oldCode = code
  }
  return output
}

function deinterlace(indices: Uint8Array, width: number, height: number): Uint8Array {
  const output = new Uint8Array(width * height)
  const passes: Array<[number, number]> = [
    [0, 8],
    [4, 8],
    [2, 4],
    [1, 2],
  ]
  let sourceRow = 0
  for (const [start, step] of passes) {
    for (let y = start; y < height; y += step) {
      output.set(indices.subarray(sourceRow * width, (sourceRow + 1) * width), y * width)
      sourceRow += 1
    }
  }
  return output
}

/** Parses GIF87a/89a frames, applying LZW, palettes, transparency and disposal compositing. */
export function parseGif(bytes: Uint8Array, limits: AnimationLimits = ANIMATION_LIMITS): GifAnimation {
  const header = String.fromCharCode(...bytes.subarray(0, 6))
  if (bytes.length < 13 || (header !== 'GIF87a' && header !== 'GIF89a')) {
    throw new ToolkitError('FRAMES-1003', 'not a GIF file')
  }
  const width = u16le(bytes, 6)
  const height = u16le(bytes, 8)
  assertAnimationLimits({ width, height, frameCount: 1 }, limits)
  const packed = bytes[10] ?? 0
  const backgroundIndex = bytes[11] ?? 0
  let offset = 13
  let globalPalette: Uint8Array | null = null
  if (packed & 0x80) {
    const size = 3 * (1 << ((packed & 0x07) + 1))
    if (offset + size > bytes.length) throw new ToolkitError('FRAMES-1003', 'truncated GIF colour table')
    globalPalette = bytes.subarray(offset, offset + size)
    offset += size
  }
  const canvas = new Uint8ClampedArray(width * height * 4)
  let snapshotBefore: Uint8ClampedArray | null = null
  let previous: { disposal: number; left: number; top: number; width: number; height: number } | null = null
  interface PendingGce {
    disposal: number
    transparent: boolean
    delayCs: number
    transparentIndex: number
  }
  let gce: PendingGce | null = null
  let loop: number | null = null
  const frames: GifFrame[] = []
  let terminated = false

  while (offset < bytes.length) {
    const block = bytes[offset]
    offset += 1
    if (block === 0x3b) {
      terminated = true
      break
    }
    if (block === 0x00) continue
    if (block === 0x21) {
      if (offset >= bytes.length) break
      const label = bytes[offset]
      offset += 1
      if (label === 0xf9) {
        if (offset + 6 > bytes.length) throw new ToolkitError('FRAMES-1003', 'truncated GIF control block')
        const size = bytes[offset]
        const flags = bytes[offset + 1]
        const delayCs = u16le(bytes, offset + 2)
        const transparentIndex = bytes[offset + 4]
        offset += 1 + size
        if (offset < bytes.length && bytes[offset] === 0) offset += 1
        else {
          const skipped = readSubBlocks(bytes, offset)
          offset = skipped.next
        }
        gce = {
          disposal: (flags >> 2) & 0x07,
          transparent: (flags & 0x01) === 1,
          delayCs,
          transparentIndex,
        }
      } else if (label === 0xff) {
        const size = bytes[offset] ?? 0
        const id = String.fromCharCode(...bytes.subarray(offset + 1, offset + 1 + size))
        offset += 1 + size
        if (id === 'NETSCAPE2.0' || id === 'ANIMEXTS1.0') {
          const loopData = readSubBlocks(bytes, offset)
          offset = loopData.next
          if (loopData.data.length >= 3 && loopData.data[0] === 1) loop = u16le(loopData.data, 1)
        } else {
          const skipped = readSubBlocks(bytes, offset)
          offset = skipped.next
        }
      } else {
        const skipped = readSubBlocks(bytes, offset)
        offset = skipped.next
      }
      continue
    }
    if (block !== 0x2c) throw new ToolkitError('FRAMES-1003', 'unexpected GIF block')
    if (offset + 9 > bytes.length) throw new ToolkitError('FRAMES-1003', 'truncated GIF image descriptor')
    const left = u16le(bytes, offset)
    const top = u16le(bytes, offset + 2)
    const frameWidth = u16le(bytes, offset + 4)
    const frameHeight = u16le(bytes, offset + 6)
    const imageFlags = bytes[offset + 8]
    offset += 9
    if (frameWidth < 1 || frameHeight < 1 || left + frameWidth > width || top + frameHeight > height) {
      throw new ToolkitError('FRAMES-1003', 'GIF frame outside logical screen')
    }
    let palette = globalPalette
    if (imageFlags & 0x80) {
      const size = 3 * (1 << ((imageFlags & 0x07) + 1))
      if (offset + size > bytes.length) throw new ToolkitError('FRAMES-1003', 'truncated GIF local colour table')
      palette = bytes.subarray(offset, offset + size)
      offset += size
    }
    if (!palette) throw new ToolkitError('FRAMES-1003', 'GIF frame has no colour palette')
    if (offset >= bytes.length) throw new ToolkitError('FRAMES-1003', 'truncated GIF image data')
    const minCodeSize = bytes[offset]
    offset += 1
    if (minCodeSize < 2 || minCodeSize > 8) throw new ToolkitError('FRAMES-1003', 'invalid GIF LZW code size')
    const imageData = readSubBlocks(bytes, offset)
    offset = imageData.next
    assertAnimationLimits({ width, height, frameCount: frames.length + 1 }, limits)

    if (previous) {
      if (previous.disposal === 2) {
        for (let y = 0; y < previous.height; y += 1) {
          for (let x = 0; x < previous.width; x += 1) {
            const at = ((previous.top + y) * width + previous.left + x) * 4
            canvas[at] = 0
            canvas[at + 1] = 0
            canvas[at + 2] = 0
            canvas[at + 3] = 0
          }
        }
      } else if (previous.disposal === 3 && snapshotBefore) {
        canvas.set(snapshotBefore)
      }
    }
    const currentSnapshot = gce?.disposal === 3 ? new Uint8ClampedArray(canvas) : null
    let indices = lzwDecode(minCodeSize, imageData.data, frameWidth * frameHeight)
    if (imageFlags & 0x40) indices = deinterlace(indices, frameWidth, frameHeight)
    const transparentIndex = gce?.transparent ? gce.transparentIndex : -1
    for (let y = 0; y < frameHeight; y += 1) {
      for (let x = 0; x < frameWidth; x += 1) {
        const paletteIndex = indices[y * frameWidth + x]
        if (paletteIndex === transparentIndex) continue
        if (paletteIndex * 3 + 2 >= palette.length) throw new ToolkitError('FRAMES-1003', 'GIF palette index out of range')
        const at = ((top + y) * width + left + x) * 4
        canvas[at] = palette[paletteIndex * 3]
        canvas[at + 1] = palette[paletteIndex * 3 + 1]
        canvas[at + 2] = palette[paletteIndex * 3 + 2]
        canvas[at + 3] = 255
      }
    }
    const delayCs = gce?.delayCs ?? 0
    frames.push({
      data: new Uint8ClampedArray(canvas),
      delayMs: delayCs * 10,
      disposal: gce?.disposal ?? 0,
      transparent: gce?.transparent ?? false,
      left,
      top,
      width: frameWidth,
      height: frameHeight,
    })
    previous = {
      disposal: gce?.disposal ?? 0,
      left,
      top,
      width: frameWidth,
      height: frameHeight,
    }
    snapshotBefore = currentSnapshot
    gce = null
  }
  if (frames.length === 0 || !terminated) {
    throw new ToolkitError('FRAMES-1003', frames.length === 0 ? 'GIF contains no frames' : 'truncated GIF file')
  }
  // Background index is parsed for completeness; disposal 2 intentionally clears to transparent.
  void backgroundIndex
  return { width, height, loop, frames }
}
