import { describe, expect, it } from 'vitest'

import { encodeMultipageTiff, TIFF_SEMANTICS, type TiffPageInput } from './multipage-tiff'

interface ParsedPage {
  ifdOffset: number
  nextIfdOffset: number
  width: number
  height: number
  bits: number[]
  compression: number
  photometric: number
  stripOffset: number
  samplesPerPixel: number
  rowsPerStrip: number
  stripBytes: number
  planar: number
  extraSamples: number
  pixels: Uint8Array
}

function parseTiff(bytes: Uint8Array): ParsedPage[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  expect(String.fromCharCode(bytes[0], bytes[1])).toBe('II')
  expect(view.getUint16(2, true)).toBe(42)
  const pages: ParsedPage[] = []
  const seen = new Set<number>()
  let ifd = view.getUint32(4, true)
  while (ifd !== 0) {
    expect(seen.has(ifd)).toBe(false)
    seen.add(ifd)
    expect(ifd % 2).toBe(0)
    const count = view.getUint16(ifd, true)
    const tags = new Map<number, { type: number; count: number; value: number }>()
    for (let i = 0; i < count; i += 1) {
      const at = ifd + 2 + i * 12
      const tag = view.getUint16(at, true)
      const type = view.getUint16(at + 2, true)
      const n = view.getUint32(at + 4, true)
      const value = type === 3 && n === 1 ? view.getUint16(at + 8, true) : view.getUint32(at + 8, true)
      tags.set(tag, { type, count: n, value })
    }
    const next = view.getUint32(ifd + 2 + count * 12, true)
    const bitsTag = tags.get(258)!
    const bits: number[] = []
    for (let i = 0; i < bitsTag.count; i += 1) bits.push(view.getUint16(bitsTag.value + i * 2, true))
    const stripOffset = tags.get(273)!.value
    const stripBytes = tags.get(279)!.value
    pages.push({
      ifdOffset: ifd,
      nextIfdOffset: next,
      width: tags.get(256)!.value,
      height: tags.get(257)!.value,
      bits,
      compression: tags.get(259)!.value,
      photometric: tags.get(262)!.value,
      stripOffset,
      samplesPerPixel: tags.get(277)!.value,
      rowsPerStrip: tags.get(278)!.value,
      stripBytes,
      planar: tags.get(284)!.value,
      extraSamples: tags.get(338)?.value ?? -1,
      pixels: bytes.slice(stripOffset, stripOffset + stripBytes),
    })
    ifd = next
  }
  return pages
}

describe('multipage TIFF core', () => {
  it('writes independent baseline IFD chain, page order, sizes, RGBA pixels and unassociated alpha', async () => {
    const pages: TiffPageInput[] = [
      { name: 'first.png', width: 2, height: 2, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 255, 10, 20, 30, 0]) },
      { name: 'second.png', width: 3, height: 1, data: new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 77, 250, 240, 230, 0]) },
    ]
    const encoded = await encodeMultipageTiff(pages, { yieldEvery: async () => {} })
    expect(encoded.report).toMatchObject({
      totalPages: 2,
      totalPixels: 7,
      firstIfdOffset: 8,
      byteOrder: 'little-endian',
      compression: 'none',
      photometricInterpretation: 2,
      samplesPerPixel: 4,
      bitsPerSample: [8, 8, 8, 8],
      extraSamples: 2,
      operations: 56,
      semantics: TIFF_SEMANTICS,
    })
    expect(encoded.report.outputBytes).toBe(encoded.bytes.length)
    expect(encoded.bytes.length).toBe(8 + 2 * 146 + 7 * 4)
    const parsed = parseTiff(encoded.bytes)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].width).toBe(2)
    expect(parsed[0].height).toBe(2)
    expect(parsed[1].width).toBe(3)
    expect(parsed[1].height).toBe(1)
    expect(parsed[0].ifdOffset).toBe(8)
    expect(parsed[0].nextIfdOffset).toBe(parsed[1].ifdOffset)
    expect(parsed[1].nextIfdOffset).toBe(0)
    for (const page of parsed) {
      expect(page.bits).toEqual([8, 8, 8, 8])
      expect(page.compression).toBe(1)
      expect(page.photometric).toBe(2)
      expect(page.samplesPerPixel).toBe(4)
      expect(page.rowsPerStrip).toBe(page.height)
      expect(page.planar).toBe(1)
      expect(page.extraSamples).toBe(2)
      expect(page.stripBytes).toBe(page.width * page.height * 4)
    }
    expect(Array.from(parsed[0].pixels)).toEqual(Array.from(pages[0].data))
    expect(Array.from(parsed[1].pixels)).toEqual(Array.from(pages[1].data))
    // Independent alpha bytes survive: 128, 0, 77, 0 in the two strips.
    expect([parsed[0].pixels[7], parsed[0].pixels[15], parsed[1].pixels[7], parsed[1].pixels[11]]).toEqual([128, 0, 77, 0])
  })

  it('rejects missing pages, invalid dimensions/buffers, count/memory limits and cancellation', async () => {
    const pixel = new Uint8ClampedArray([1, 2, 3, 255])
    await expect(encodeMultipageTiff([])).rejects.toMatchObject({ code: 'TIFF-1006' })
    await expect(encodeMultipageTiff([{ name: 'bad', width: 0, height: 1, data: pixel }])).rejects.toMatchObject({ code: 'TIFF-1001' })
    await expect(encodeMultipageTiff([{ name: 'bad', width: 1, height: 1, data: new Uint8ClampedArray(3) }])).rejects.toMatchObject({ code: 'TIFF-1001' })
    const tiny = Array.from({ length: 13 }, (_, i) => ({ name: `p${i}`, width: 1, height: 1, data: pixel }))
    await expect(encodeMultipageTiff(tiny)).rejects.toMatchObject({ code: 'TIFF-1004' })
    const hugeA = { name: 'a', width: 4096, height: 977, data: new Uint8ClampedArray(4096 * 977 * 4) }
    await expect(encodeMultipageTiff([hugeA, hugeA, { name: 'c', width: 1, height: 1, data: pixel }])).rejects.toMatchObject({ code: 'TIFF-1004' })
    await expect(encodeMultipageTiff([{ name: 'ok', width: 1, height: 1, data: pixel }], { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'TIFF-9001' })
    let yields = 0
    const tall = { name: 'tall', width: 2, height: 130, data: new Uint8ClampedArray(2 * 130 * 4).fill(200) }
    const result = await encodeMultipageTiff([tall, { name: 'one', width: 1, height: 1, data: pixel }], { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(result.report.pages.map((p) => p.index)).toEqual([1, 2])
  })
})
