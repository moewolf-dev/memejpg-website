import { describe, expect, it } from 'vitest'

import {
  buildPdfBytes,
  compositeOverWhitePixels,
  DEFAULT_PDF_CONFIG,
  normalizePdfConfig,
  parsePdfConfig,
  PDF_SEMANTICS,
  planPdfPages,
  sanitizeJpegBytes,
} from './images-to-pdf'

function segment(marker: number, payload: number[]): number[] {
  return [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload]
}

function fakeJpeg(extra: number[] = []): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8,
    ...segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0x00]),
    ...extra,
    ...segment(0xdb, [1, 2]),
    ...segment(0xda, [1, 2, 3]),
    0x11, 0x22, 0x33,
    0xff, 0xd9,
  ])
}

function ascii(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return text
}

describe('images-to-pdf core', () => {
  it('plans A4/Letter portrait/landscape margins, centered aspect-fit placement and effective DPI', () => {
    const a4 = planPdfPages([{ width: 800, height: 600 }], { pageSize: 'a4', orientation: 'portrait', marginMm: 10, quality: 0.9 })
    expect(a4.pageWidthPt).toBe(595.2756)
    expect(a4.pageHeightPt).toBe(841.8898)
    const marginPt = (10 * 72) / 25.4
    expect(a4.marginPt).toBeCloseTo(marginPt, 6)
    const contentW = 595.2756 - marginPt * 2
    const contentH = 841.8898 - marginPt * 2
    const scale = Math.min(contentW / 800, contentH / 600)
    expect(a4.pages[0].placedWidthPt).toBeCloseTo(800 * scale, 6)
    expect(a4.pages[0].placedHeightPt).toBeCloseTo(600 * scale, 6)
    expect(a4.pages[0].placedX).toBeCloseTo(marginPt + (contentW - 800 * scale) / 2, 6)
    expect(a4.pages[0].placedY).toBeCloseTo(marginPt + (contentH - 600 * scale) / 2, 6)
    expect(a4.pages[0].effectiveDpi).toBeCloseTo(Math.round((72 / scale) * 100) / 100, 2)
    expect(a4.operations).toBe(800 * 600 * 8)

    const letter = planPdfPages([{ width: 300, height: 900 }], { pageSize: 'letter', orientation: 'landscape', marginMm: 0, quality: 0.8 })
    expect([letter.pageWidthPt, letter.pageHeightPt]).toEqual([792, 612])
    expect(letter.marginPt).toBe(0)
    expect(letter.pages[0].effectiveDpi).toBeCloseTo((72 * 900) / 612, 1)

    const landscape = planPdfPages([{ width: 800, height: 600 }], { pageSize: 'a4', orientation: 'landscape', marginMm: 5, quality: 0.9 })
    expect([landscape.pageWidthPt, landscape.pageHeightPt]).toEqual([841.8898, 595.2756])
    const portrait = planPdfPages([{ width: 800, height: 600 }], { pageSize: 'a4', orientation: 'portrait', marginMm: 5, quality: 0.9 })
    expect(landscape.pages[0].effectiveDpi).toBeLessThan(portrait.pages[0].effectiveDpi)
  })

  it('normalizes/validates config and enforces page/pixel/edge/operation limits', async () => {
    expect(normalizePdfConfig({ pageSize: 'gif', orientation: 'sideways', marginMm: -1, quality: 2 })).toEqual({
      config: { ...DEFAULT_PDF_CONFIG },
      warnings: [
        { field: 'pageSize', reason: 'expected-a4-or-letter' },
        { field: 'orientation', reason: 'expected-portrait-or-landscape' },
        { field: 'marginMm', reason: 'expected-integer-0-50' },
        { field: 'quality', reason: 'expected-number-0.5-1' },
      ],
    })
    expect(() => parsePdfConfig({ marginMm: 51 })).toThrowError('marginMm')
    expect(() => parsePdfConfig('bad')).toThrowError(/config must be an object/)
    expect(() => planPdfPages([])).toThrowError('no pages')
    expect(() => planPdfPages(Array.from({ length: 21 }, () => ({ width: 1, height: 1 })))).toThrowError(/at most 20 pages/)
    expect(() => planPdfPages([{ width: 4097, height: 1 }])).toThrowError('invalid page image dimensions')
    expect(() => planPdfPages([{ width: 4096, height: 1000 }])).toThrowError('page image pixel limit exceeded')
    expect(() => planPdfPages(Array.from({ length: 5 }, () => ({ width: 2000, height: 2000 })))).toThrowError('total pixel/memory limit exceeded')
    expect(PDF_SEMANTICS).toContain('effectiveDpi=72/scale')
  })

  it('composites transparent pixels over opaque white without reading hidden RGB', () => {
    const pixels = new Uint8ClampedArray([
      10, 20, 30, 255,
      200, 100, 50, 128,
      99, 88, 77, 0,
    ])
    const out = compositeOverWhitePixels(pixels, 3, 1)
    expect(Array.from(out.subarray(0, 4))).toEqual([10, 20, 30, 255])
    expect(Array.from(out.subarray(4, 8))).toEqual([
      Math.round((200 * 128 + 255 * 127) / 255),
      Math.round((100 * 128 + 255 * 127) / 255),
      Math.round((50 * 128 + 255 * 127) / 255),
      255,
    ])
    expect(Array.from(out.subarray(8, 12))).toEqual([255, 255, 255, 255])
    expect(() => compositeOverWhitePixels(new Uint8ClampedArray(4), 0, 1)).toThrowError(/invalid dimensions/)
  })

  it('strips JPEG APP1/APP13/APP15/COM metadata segments while preserving image segments and validates magic', () => {
    const withMeta = fakeJpeg([
      ...segment(0xe1, [0x45, 0x78, 0x69, 0x66, 0x00, 0x01]),
      ...segment(0xed, [1, 2, 3]),
      ...segment(0xef, [4, 5]),
      ...segment(0xfe, [0x73, 0x65, 0x63, 0x72, 0x65, 0x74]),
    ])
    const clean = sanitizeJpegBytes(withMeta)
    expect(Array.from(clean.subarray(0, 2))).toEqual([0xff, 0xd8])
    const text = Array.from(clean).map((b) => String.fromCharCode(b)).join('')
    expect(text).not.toContain('Exif')
    expect(text).not.toContain('secret')
    expect(text).toContain(String.fromCharCode(0xff, 0xdb))
    expect(text).toContain(String.fromCharCode(0xff, 0xda))
    expect(text.endsWith(String.fromCharCode(0xff, 0xd9))).toBe(true)
    expect(() => sanitizeJpegBytes(new Uint8Array([1, 2, 3]))).toThrowError(/JPEG/)
  })

  it('writes a readable classic PDF with exact xref offsets, page sizes, image order/placement and no metadata/scripts/links', () => {
    const config = { pageSize: 'letter' as const, orientation: 'landscape' as const, marginMm: 10, quality: 0.9 }
    const plan = planPdfPages([{ width: 400, height: 300 }, { width: 300, height: 600 }], config)
    const pages = [
      { width: 400, height: 300, jpeg: fakeJpeg(), placement: plan.pages[0] },
      { width: 300, height: 600, jpeg: fakeJpeg(), placement: plan.pages[1] },
    ]
    const { bytes, report } = buildPdfBytes(pages, plan)
    const text = ascii(bytes)
    expect(text.startsWith('%PDF-1.4\n')).toBe(true)
    expect(text).toContain('/Type /Catalog')
    expect(text).toContain('/Type /Pages /Kids [3 0 R 6 0 R] /Count 2')
    expect(text).toContain('/MediaBox [0 0 792 612]')
    expect(text).toContain('/Filter /DCTDecode')
    expect(text).toContain(`/Width 400 /Height 300`)
    expect(text).toContain(`/Width 300 /Height 600`)
    expect(text).not.toContain('/Info')
    expect(text).not.toContain('/JavaScript')
    expect(text).not.toContain('/URI')
    expect(text).not.toContain('/Launch')
    expect(text).not.toContain('/OpenAction')
    expect(text).not.toContain('/AA')
    expect(report).toMatchObject({
      pageSize: 'letter',
      orientation: 'landscape',
      marginMm: 10,
      quality: 0.9,
      pageWidthPt: 792,
      pageHeightPt: 612,
      totalPages: 2,
      totalPixels: 400 * 300 + 300 * 600,
    })
    const startxref = /startxref\n(\d+)\n%%EOF\n$/.exec(text)
    expect(startxref).not.toBeNull()
    const xrefOffset = Number(startxref![1])
    expect(text.slice(xrefOffset, xrefOffset + 5)).toBe('xref\n')
    const xrefBlock = text.slice(xrefOffset)
    const lines = xrefBlock.split('\n')
    expect(lines[0]).toBe('xref')
    expect(lines[1]).toBe('0 9')
    expect(lines[2]).toBe('0000000000 65535 f ')
    for (let obj = 1; obj <= 8; obj += 1) {
      const line = lines[2 + obj]
      const offset = Number(line.slice(0, 10))
      expect(text.slice(offset, offset + `${obj} 0 obj`.length)).toBe(`${obj} 0 obj`)
    }
    expect(xrefBlock).toContain('trailer\n<< /Size 9 /Root 1 0 R >>')
    expect(xrefBlock).toContain('startxref\n')
    // Content streams contain centered aspect-fit placements in page order.
    for (const entry of report.pages) {
      const matrix = `${Math.round(entry.placedWidthPt * 10000) / 10000} 0 0 ${Math.round(entry.placedHeightPt * 10000) / 10000} ${Math.round(entry.placedX * 10000) / 10000} ${Math.round(entry.placedY * 10000) / 10000} cm`
      expect(text).toContain(matrix)
    }
    expect(bytes.length).toBe(report.outputBytes)
    expect(report.pages.map((p) => [p.sourceWidth, p.sourceHeight])).toEqual([[400, 300], [300, 600]])
  })
})
