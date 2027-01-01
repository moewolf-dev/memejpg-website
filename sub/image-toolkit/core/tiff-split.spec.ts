import { describe, expect, it } from 'vitest'

import { encodeMultipageTiff } from './multipage-tiff'
import {
  decodeTiffPage,
  parseTiffForSplit,
  TIFF_SPLIT_SEMANTICS,
} from './tiff-split'

function writeEntry(view: DataView, offset: number, tag: number, type: number, count: number, value: number, little: boolean): void {
  view.setUint16(offset, tag, little)
  view.setUint16(offset + 2, type, little)
  view.setUint32(offset + 4, count, little)
  if (type === 3 && count === 1) {
    view.setUint16(offset + 8, value, little)
    view.setUint16(offset + 10, 0, little)
  } else {
    view.setUint32(offset + 8, value, little)
  }
}

function buildTiff(options: {
  little?: boolean
  width: number
  height: number
  samples: 3 | 4
  rowsPerStrip: number
  pixels: Uint8Array
  extraSamples?: number
  compression?: number
  photometric?: number
  planar?: number
  bits?: number[]
  duplicateTag?: { tag: number; type: number; count: number; value: number }
}): Uint8Array {
  const little = options.little ?? true
  const samples = options.samples
  const stripCount = Math.ceil(options.height / options.rowsPerStrip)
  const bits = options.bits ?? Array.from({ length: samples }, () => 8)
  const tags: Array<[number, number, number, number | number[]]> = [
    [256, 4, 1, options.width],
    [257, 4, 1, options.height],
    [258, 3, samples, bits],
    [259, 3, 1, options.compression ?? 1],
    [262, 3, 1, options.photometric ?? 2],
    [273, 4, stripCount, Array.from({ length: stripCount }, () => 0)],
    [277, 3, 1, samples],
    [278, 4, 1, options.rowsPerStrip],
    [279, 4, stripCount, Array.from({ length: stripCount }, (_, i) => Math.min(options.rowsPerStrip, options.height - i * options.rowsPerStrip) * options.width * samples)],
    [284, 3, 1, options.planar ?? 1],
  ]
  if (samples === 4 && options.extraSamples !== undefined) tags.push([338, 3, 1, options.extraSamples])
  if (options.duplicateTag) {
    const { tag, type, count, value } = options.duplicateTag
    tags.push([tag, type, count, value])
  }
  tags.sort((a, b) => a[0] - b[0])
  const ifdOffset = 8
  const ifdBytes = 2 + tags.length * 12 + 4
  let cursor = ifdOffset + ifdBytes
  const extraOffsets = new Map<number, number>()
  const valueBytes = (type: number, count: number) => count * (type === 3 ? 2 : 4)
  for (const [tag, type, count, value] of tags) {
    if (tag === 273) continue
    if (type === 3 && count === 1) continue
    if (Array.isArray(value) && valueBytes(type, count) <= 4) continue
    if (Array.isArray(value)) {
      extraOffsets.set(tag, cursor)
      cursor += valueBytes(type, count)
    }
  }
  const stripOffsetsPos = cursor
  cursor += stripCount * 4
  const stripOffsets = Array.from({ length: stripCount }, (_, i) => {
    const rows = Math.min(options.rowsPerStrip, options.height - i * options.rowsPerStrip)
    const offset = cursor
    cursor += rows * options.width * samples
    return offset
  })
  const total = cursor
  const bytes = new Uint8Array(total)
  const view = new DataView(bytes.buffer)
  bytes[0] = little ? 0x49 : 0x4d
  bytes[1] = little ? 0x49 : 0x4d
  view.setUint16(2, 42, little)
  view.setUint32(4, ifdOffset, little)
  view.setUint16(ifdOffset, tags.length, little)
  let extraCursor = ifdOffset + ifdBytes
  for (let i = 0; i < tags.length; i += 1) {
    const [tag, type, count, rawValue] = tags[i]
    const entryOffset = ifdOffset + 2 + i * 12
    if (tag === 273) {
      writeEntry(view, entryOffset, tag, type, count, stripOffsetsPos, little)
      for (let s = 0; s < stripCount; s += 1) view.setUint32(stripOffsetsPos + s * 4, stripOffsets[s], little)
      continue
    }
    if (Array.isArray(rawValue)) {
      const inline = valueBytes(type, count) <= 4
      if (inline) {
        writeEntry(view, entryOffset, tag, type, count, 0, little)
        for (let k = 0; k < count; k += 1) {
          const at = entryOffset + 8 + k * (type === 3 ? 2 : 4)
          if (type === 3) view.setUint16(at, rawValue[k], little)
          else view.setUint32(at, rawValue[k], little)
        }
      } else {
        writeEntry(view, entryOffset, tag, type, count, extraCursor, little)
        for (let k = 0; k < count; k += 1) {
          if (type === 3) view.setUint16(extraCursor + k * 2, rawValue[k], little)
          else view.setUint32(extraCursor + k * 4, rawValue[k], little)
        }
        extraCursor += valueBytes(type, count)
      }
      continue
    }
    writeEntry(view, entryOffset, tag, type, count, rawValue, little)
  }
  view.setUint32(ifdOffset + 2 + tags.length * 12, 0, little)
  const rowBytes = options.width * samples
  let src = 0
  for (let strip = 0; strip < stripCount; strip += 1) {
    const rows = Math.min(options.rowsPerStrip, options.height - strip * options.rowsPerStrip)
    const size = rows * rowBytes
    bytes.set(options.pixels.subarray(src, src + size), stripOffsets[strip])
    src += size
  }
  return bytes
}

function findTagEntry(bytes: Uint8Array, tag: number, ifdOffset = 8): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const little = bytes[0] === 0x49
  const count = view.getUint16(ifdOffset, little)
  for (let i = 0; i < count; i += 1) {
    const entry = ifdOffset + 2 + i * 12
    if (view.getUint16(entry, little) === tag) return entry
  }
  throw new Error(`tag ${tag} not found`)
}

describe('tiff-split core', () => {
  it('roundtrips B31 multipage TIFF pages in order with RGBA pixels and alpha', async () => {
    const page1 = {
      name: 'a', width: 2, height: 2,
      data: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 255, 10, 20, 30, 0]),
    }
    const page2 = {
      name: 'b', width: 3, height: 1,
      data: new Uint8ClampedArray([1, 2, 3, 255, 255, 0, 255, 77, 250, 240, 230, 0]),
    }
    const encoded = await encodeMultipageTiff([page1, page2], { yieldEvery: async () => {} })
    const dir = parseTiffForSplit(encoded.bytes)
    expect(dir.byteOrder).toBe('little-endian')
    expect(dir.pages).toHaveLength(2)
    expect(dir.pages.every((p) => p.ok)).toBe(true)
    expect(dir.totalPixels).toBe(7)
    expect(dir.semantics).toBe(TIFF_SPLIT_SEMANTICS)
    const d1 = await decodeTiffPage(encoded.bytes, dir.pages[0], { yieldEvery: async () => {} })
    const d2 = await decodeTiffPage(encoded.bytes, dir.pages[1], { yieldEvery: async () => {} })
    expect([d1.width, d1.height, d2.width, d2.height]).toEqual([2, 2, 3, 1])
    expect(Array.from(d1.data.subarray(0, 12))).toEqual(Array.from(page1.data.subarray(0, 12)))
    expect(Array.from(d1.data.subarray(12, 16))).toEqual([0, 0, 0, 0])
    expect(Array.from(d2.data.subarray(0, 8))).toEqual(Array.from(page2.data.subarray(0, 8)))
    expect(Array.from(d2.data.subarray(8, 12))).toEqual([0, 0, 0, 0])
  })

  it('supports standard 8-bit RGB/RGBA, big-endian MM, multi-strip and associated alpha', async () => {
    const rgb = new Uint8Array([
      10, 20, 30, 40, 50, 60,
      70, 80, 90, 100, 110, 120,
      130, 140, 150, 160, 170, 180,
    ])
    const rgbTiff = buildTiff({ little: false, width: 2, height: 3, samples: 3, rowsPerStrip: 2, pixels: rgb })
    const rgbDir = parseTiffForSplit(rgbTiff)
    expect(rgbDir.byteOrder).toBe('big-endian')
    expect(rgbDir.pages[0]).toMatchObject({ ok: true, samples: 3, rowsPerStrip: 2 })
    expect(rgbDir.pages[0].stripOffsets).toHaveLength(2)
    const rgbOut = await decodeTiffPage(rgbTiff, rgbDir.pages[0], { yieldEvery: async () => {} })
    expect(Array.from(rgbOut.data.subarray(0, 4))).toEqual([10, 20, 30, 255])
    expect(Array.from(rgbOut.data.subarray((2 * 2 + 1) * 4, (2 * 2 + 1) * 4 + 4))).toEqual([160, 170, 180, 255])

    const rgba = new Uint8Array([
      64, 32, 16, 128, 9, 9, 9, 0,
      200, 100, 50, 255, 255, 0, 255, 255,
    ])
    const assocTiff = buildTiff({ little: true, width: 2, height: 2, samples: 4, rowsPerStrip: 1, pixels: rgba, extraSamples: 1 })
    const assocDir = parseTiffForSplit(assocTiff)
    expect(assocDir.pages[0]).toMatchObject({ ok: true, associatedAlpha: true })
    const assocOut = await decodeTiffPage(assocTiff, assocDir.pages[0], { yieldEvery: async () => {} })
    expect(Array.from(assocOut.data.subarray(0, 4))).toEqual([128, 64, 32, 128])
    expect(Array.from(assocOut.data.subarray(4, 8))).toEqual([0, 0, 0, 0])
    expect(Array.from(assocOut.data.subarray(8, 12))).toEqual([200, 100, 50, 255])
  })

  it('records per-page errors without fake success and rejects unsupported/cyclic/malformed structures', async () => {
    const page1 = { name: 'a', width: 1, height: 1, data: new Uint8ClampedArray([1, 2, 3, 255]) }
    const page2 = { name: 'b', width: 1, height: 1, data: new Uint8ClampedArray([4, 5, 6, 255]) }
    const encoded = await encodeMultipageTiff([page1, page2], { yieldEvery: async () => {} })
    const badCompression = encoded.bytes.slice()
    new DataView(badCompression.buffer).setUint16(8 + 2 + 3 * 12 + 8, 5, true)
    const dir = parseTiffForSplit(badCompression)
    expect(dir.pages).toHaveLength(2)
    expect(dir.pages[0]).toMatchObject({ ok: false, error: { code: 'TIFFSPLIT-1003' } })
    expect(dir.pages[1].ok).toBe(true)
    await expect(decodeTiffPage(badCompression, dir.pages[0])).rejects.toMatchObject({ code: 'TIFFSPLIT-1003' })

    const badLength = encoded.bytes.slice()
    new DataView(badLength.buffer).setUint32(8 + 2 + 8 * 12 + 8, 5, true)
    expect(parseTiffForSplit(badLength).pages[0]).toMatchObject({ ok: false, error: { code: 'TIFFSPLIT-1005' } })

    const badOffset = encoded.bytes.slice()
    new DataView(badOffset.buffer).setUint32(8 + 2 + 5 * 12 + 8, encoded.bytes.length + 100, true)
    expect(parseTiffForSplit(badOffset).pages[0]).toMatchObject({ ok: false, error: { code: 'TIFFSPLIT-1005' } })

    const loop = encoded.bytes.slice()
    new DataView(loop.buffer).setUint32(8 + 2 + 11 * 12, 8, true)
    expect(() => parseTiffForSplit(loop)).toThrowError(/cycle/)

    const bigTiff = encoded.bytes.slice()
    new DataView(bigTiff.buffer).setUint16(2, 43, true)
    expect(() => parseTiffForSplit(bigTiff)).toThrowError(/BigTIFF|classic TIFF/)

    const badMagic = encoded.bytes.slice()
    badMagic[0] = 0
    expect(() => parseTiffForSplit(badMagic)).toThrowError(/byte order/)

    const truncated = encoded.bytes.slice(0, 20)
    expect(() => parseTiffForSplit(truncated)).toThrowError(/IFD|truncated/)
  })

  it('rejects semantic tag count overflows and duplicate required tags per page before reading arrays without overwriting', async () => {
    const base = buildTiff({ width: 2, height: 1, samples: 3, rowsPerStrip: 1, pixels: new Uint8Array(6) })
    const scalarBad = base.slice()
    new DataView(scalarBad.buffer).setUint32(findTagEntry(scalarBad, 256) + 4, 2, true)
    expect(parseTiffForSplit(scalarBad).pages[0]).toMatchObject({
      ok: false,
      error: { code: 'TIFFSPLIT-1005', message: expect.stringContaining('must have count 1') },
    })

    const bitsBad = base.slice()
    new DataView(bitsBad.buffer).setUint32(findTagEntry(bitsBad, 258) + 4, 5, true)
    expect(parseTiffForSplit(bitsBad).pages[0]).toMatchObject({
      ok: false,
      error: { code: 'TIFFSPLIT-1005', message: expect.stringContaining('BitsPerSample count must be 1..4') },
    })

    for (const tag of [273, 279]) {
      const stripBad = base.slice()
      new DataView(stripBad.buffer).setUint32(findTagEntry(stripBad, tag) + 4, 4097, true)
      expect(parseTiffForSplit(stripBad).pages[0], `strip tag ${tag}`).toMatchObject({
        ok: false,
        error: { code: 'TIFFSPLIT-1005', message: expect.stringContaining('count must be 1..4096') },
      })
    }

    const duplicate = buildTiff({
      width: 2, height: 1, samples: 3, rowsPerStrip: 1, pixels: new Uint8Array(6),
      duplicateTag: { tag: 256, type: 4, count: 1, value: 99 },
    })
    expect(parseTiffForSplit(duplicate).pages[0]).toMatchObject({
      ok: false,
      error: { code: 'TIFFSPLIT-1005', message: expect.stringContaining('duplicate TIFF tag 256') },
    })

    // Per-page errors stay isolated: page 1 scalar count violation fails, page 2 still decodes.
    const p1 = { name: 'a', width: 1, height: 1, data: new Uint8ClampedArray([1, 2, 3, 255]) }
    const p2 = { name: 'b', width: 1, height: 1, data: new Uint8ClampedArray([4, 5, 6, 255]) }
    const encoded = await encodeMultipageTiff([p1, p2], { yieldEvery: async () => {} })
    const twoPage = encoded.bytes.slice()
    new DataView(twoPage.buffer).setUint32(findTagEntry(twoPage, 259) + 4, 2, true)
    const dir = parseTiffForSplit(twoPage)
    expect(dir.pages).toHaveLength(2)
    expect(dir.pages[0]).toMatchObject({ ok: false, error: { code: 'TIFFSPLIT-1005', message: expect.stringContaining('must have count 1') } })
    expect(dir.pages[1].ok).toBe(true)
  })

  it('enforces page/edge/pixel/input limits and supports cancellation/yields', async () => {
    const many = new Uint8Array(8 + 17 * 6)
    const manyView = new DataView(many.buffer)
    many[0] = 0x49
    many[1] = 0x49
    manyView.setUint16(2, 42, true)
    manyView.setUint32(4, 8, true)
    for (let i = 0; i < 17; i += 1) {
      const at = 8 + i * 6
      manyView.setUint16(at, 0, true)
      manyView.setUint32(at + 2, i === 16 ? 0 : at + 6, true)
    }
    expect(() => parseTiffForSplit(many)).toThrowError(/at most 16 pages/)
    const oversized = buildTiff({ width: 4097, height: 1, samples: 3, rowsPerStrip: 1, pixels: new Uint8Array(4097 * 3) })
    expect(() => parseTiffForSplit(oversized)).toThrowError(/edge limit/)
    const huge = buildTiff({ width: 2048, height: 2048, samples: 3, rowsPerStrip: 2048, pixels: new Uint8Array(2048 * 2048 * 3) })
    expect(() => parseTiffForSplit(huge)).toThrowError(/page pixel limit|input TIFF size/)
    expect(() => parseTiffForSplit(new Uint8Array(MAX_FAKE))).toThrowError()
    const two = buildTiff({ width: 2, height: 40, samples: 4, rowsPerStrip: 1, pixels: new Uint8Array(2 * 40 * 4), extraSamples: 2 })
    const dir = parseTiffForSplit(two)
    await expect(decodeTiffPage(two, dir.pages[0], { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'TIFFSPLIT-9001' })
    let yields = 0
    const decoded = await decodeTiffPage(two, dir.pages[0], { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(decoded.data.length).toBe(2 * 40 * 4)
  })
})

const MAX_FAKE = 64 * 1024 * 1024 + 1
