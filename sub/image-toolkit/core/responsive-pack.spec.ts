import { describe, expect, it } from 'vitest'

import {
  buildResponsiveHtml,
  planResponsivePack,
  resampleResponsivePixels,
  RESPONSIVE_SEMANTICS,
  sanitizeResponsiveStem,
  sniffResponsiveMime,
} from './responsive-pack'

describe('responsive-pack core', () => {
  it('plans sorted widths, proportional heights, skipped no-upscale widths and limits', () => {
    const plan = planResponsivePack(800, 600, { widths: [640, 320], format: 'png', quality: 0.85 })
    expect(plan.config.widths).toEqual([320, 640])
    expect(plan.entries).toEqual([
      { requestedWidth: 320, width: 320, height: 240, pixels: 76800 },
      { requestedWidth: 640, width: 640, height: 480, pixels: 307200 },
    ])
    expect(plan.skippedWidths).toEqual([])
    const skipped = planResponsivePack(300, 200, { widths: [100, 320, 640], format: 'jpeg', quality: 0.8 })
    expect(skipped.entries).toEqual([{ requestedWidth: 100, width: 100, height: 67, pixels: 6700 }])
    expect(skipped.skippedWidths).toEqual([320, 640])
    expect(() => planResponsivePack(300, 200, { widths: [640], format: 'png', quality: 0.85 })).toThrowError(expect.objectContaining({ code: 'RESP-1005' }))
    expect(() => planResponsivePack(300, 200, { widths: [100, 100], format: 'png', quality: 0.85 })).toThrowError(expect.objectContaining({ code: 'RESP-1001' }))
    expect(() => planResponsivePack(300, 200, { widths: [100, 200, 300, 301, 400, 500, 600, 700, 800], format: 'png', quality: 0.85 })).toThrowError(expect.objectContaining({ code: 'RESP-1001' }))
    expect(() => planResponsivePack(2048, 1953, { widths: [2048, 2047, 2046, 2045, 2044, 2043, 2042, 2041], format: 'png', quality: 0.85 })).toThrowError(expect.objectContaining({ code: 'RESP-1004' }))
    expect(RESPONSIVE_SEMANTICS).toContain('never upscaled')
  })

  it('area-averages with premultiplied alpha and ignores hidden RGB at alpha=0', async () => {
    // 2x2: opaque red, transparent white (hidden), opaque blue, semi green alpha 153 (3/5).
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255,
      255, 255, 255, 0,
      0, 0, 255, 255,
      0, 255, 0, 153,
    ])
    const result = await resampleResponsivePixels(pixels, 2, 2, 1, 1, { yieldEvery: async () => {} })
    // alpha average=(255+0+255+153)/4=165.75->166; weighted rgb: red 255*255/4, blue 255*255/4 + green 255*153/4
    const a = 255 + 255 + 153
    expect(Array.from(result.data)).toEqual([
      Math.round((255 * 255) / a),
      Math.round((255 * 153) / a),
      Math.round((255 * 255) / a),
      Math.round((255 + 255 + 153) / 4),
    ])
    const noHidden = await resampleResponsivePixels(new Uint8ClampedArray([250, 0, 250, 0, 250, 0, 250, 0, 250, 0, 250, 0, 250, 0, 250, 0]), 2, 2, 1, 1, { yieldEvery: async () => {} })
    expect(Array.from(noHidden.data)).toEqual([0, 0, 0, 0])
    await expect(resampleResponsivePixels(pixels, 2, 2, 3, 2)).rejects.toMatchObject({ code: 'RESP-1001' })
    await expect(resampleResponsivePixels(pixels, 2, 2, 1, 1, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'RESP-9001' })
  })

  it('sanitizes injection-prone file names to safe relative stems', () => {
    expect(sanitizeResponsiveStem('../../evil\" onerror=\"x.png')).toBe('evil-onerror-x')
    expect(sanitizeResponsiveStem('照片 (1).PNG')).toBe('1')
    expect(sanitizeResponsiveStem('...')).toBe('image')
    expect(sanitizeResponsiveStem('C:\\Users\\a\\b.jpg')).toBe('C-Users-a-b')
    const long = sanitizeResponsiveStem('a'.repeat(200) + '.png')
    expect(long.length).toBeLessThanOrEqual(48)
    expect(long).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('detects actual encoded MIME from magic bytes and builds safe matching picture HTML', () => {
    expect(sniffResponsiveMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png')
    expect(sniffResponsiveMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    const webp = new Uint8Array(12)
    webp.set([0x52, 0x49, 0x46, 0x46], 0)
    webp.set([0x57, 0x45, 0x42, 0x50], 8)
    expect(sniffResponsiveMime(webp)).toBe('image/webp')
    expect(sniffResponsiveMime(new Uint8Array([1, 2, 3]))).toBeNull()
    const html = buildResponsiveHtml([
      { width: 640, height: 480, file: 'photo-640w.png', mime: 'image/png' },
      { width: 320, height: 240, file: 'photo-320w.png', mime: 'image/png' },
    ])
    expect(html).toContain('<picture>')
    expect(html).toContain('srcset="photo-320w.png 320w, photo-640w.png 640w"')
    expect(html).toContain('<source type="image/png"')
    expect(html).toContain('src="photo-640w.png"')
    expect(html).toContain('width="640" height="480"')
    expect(html).not.toContain('../')
    expect(() => buildResponsiveHtml([{ width: 320, height: 240, file: '../evil.png', mime: 'image/png' }])).toThrowError(expect.objectContaining({ code: 'RESP-1001' }))
    expect(() => buildResponsiveHtml([{ width: 320, height: 240, file: 'a-320w.png', mime: 'text/html' }])).toThrowError(expect.objectContaining({ code: 'RESP-1001' }))
  })
})
