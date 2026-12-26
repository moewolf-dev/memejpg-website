import { describe, expect, it } from 'vitest'

import { normalizeSizeConfig, probeImageSize, sizeReportCsv, sizeReportJson } from './size-report'

function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  bytes.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8)
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

function gif(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(10)
  bytes.set(Buffer.from('GIF89a', 'ascii'), 0)
  const view = new DataView(bytes.buffer)
  view.setUint16(6, width, true)
  view.setUint16(8, height, true)
  return bytes
}

function bmp(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(26)
  bytes.set(Buffer.from('BM', 'ascii'), 0)
  const view = new DataView(bytes.buffer)
  view.setUint32(14, 40, true)
  view.setInt32(18, width, true)
  view.setInt32(22, -height, true)
  return bytes
}

function jpeg(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33)
  const view = new DataView(bytes.buffer)
  bytes.set([0xff, 0xd8, 0xff, 0xe0], 0)
  view.setUint16(4, 16)
  bytes.set([0xff, 0xc0, 0, 17, 8], 20)
  view.setUint16(25, height)
  view.setUint16(27, width)
  return bytes
}

function webpVp8x(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(30)
  bytes.set(Buffer.from('RIFF', 'ascii'), 0)
  bytes.set(Buffer.from('WEBP', 'ascii'), 8)
  bytes.set(Buffer.from('VP8X', 'ascii'), 12)
  const view = new DataView(bytes.buffer)
  view.setUint32(4, 22, true)
  view.setUint32(16, 10, true)
  const w = width - 1
  const h = height - 1
  bytes[24] = w & 0xff
  bytes[25] = (w >> 8) & 0xff
  bytes[26] = (w >> 16) & 0xff
  bytes[27] = h & 0xff
  bytes[28] = (h >> 8) & 0xff
  bytes[29] = (h >> 16) & 0xff
  return bytes
}

describe('probeImageSize', () => {
  it('reads dimensions from headers only for the supported formats', () => {
    expect(probeImageSize(png(320, 200))).toMatchObject({ format: 'png', width: 320, height: 200 })
    expect(probeImageSize(gif(64, 48))).toMatchObject({ format: 'gif', width: 64, height: 48 })
    expect(probeImageSize(bmp(120, 80))).toMatchObject({ format: 'bmp', width: 120, height: 80 })
    expect(probeImageSize(jpeg(640, 480))).toMatchObject({ format: 'jpeg', width: 640, height: 480 })
    expect(probeImageSize(webpVp8x(300, 100))).toMatchObject({ format: 'webp', width: 300, height: 100 })
  })

  it('returns null for corrupt or unsupported headers', () => {
    expect(probeImageSize(new Uint8Array(0))).toBeNull()
    expect(probeImageSize(Buffer.from('not an image at all', 'utf8'))).toBeNull()
    expect(probeImageSize(Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 2]))).toBeNull()
  })
})

describe('size report serializers', () => {
  it('normalizes empty config and warns for non-objects', () => {
    expect(normalizeSizeConfig(undefined)).toEqual({ config: {}, warnings: [] })
    expect(normalizeSizeConfig(5).warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })

  it('escapes CSV cell content and writes per-file errors', () => {
    const csv = sizeReportCsv([
      { name: 'a,b"c.png', format: 'png', width: 10, height: 20, bytes: 123 },
      { name: 'bad.jpg', format: '', width: null, height: null, bytes: 5, error: 'SIZE-1003' },
    ])
    expect(csv.split('\n')[0]).toBe('file,format,width,height,bytes,status,error')
    expect(csv).toContain('"a,b""c.png",png,10,20,123,ok,')
    expect(csv).toContain('bad.jpg,,,,5,error,SIZE-1003')
  })

  it('exports JSON rows with dimensions, byte counts and error status', () => {
    const data = JSON.parse(
      sizeReportJson([
        { name: 'ok.png', format: 'png', width: 10, height: 20, bytes: 123 },
        { name: 'bad.jpg', format: '', width: null, height: null, bytes: 5, error: 'SIZE-1003' },
      ]),
    )
    expect(data.generator).toBe('MemeJPG Image Size Report')
    expect(typeof data.exportedAt).toBe('string')
    expect(data.files).toEqual([
      { name: 'ok.png', format: 'png', width: 10, height: 20, bytes: 123, status: 'ok' },
      { name: 'bad.jpg', format: null, width: null, height: null, bytes: 5, status: 'error', error: 'SIZE-1003' },
    ])
  })
})
