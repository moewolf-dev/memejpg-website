import { deflateSync, inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

import { detectIccFormat, inspectIccBytes, normalizeIccConfig, parseIccProfile } from './icc'

function u32(value: number): number[] {
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]
}
function u32le(value: number): number[] {
  return [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255]
}
function u16(value: number): number[] {
  return [(value >>> 8) & 255, value & 255]
}
function ascii(text: string): number[] {
  return Array.from(text).map((char) => char.charCodeAt(0))
}
function fixed(value: number): number[] {
  return u32(Math.round(value * 65536) >>> 0)
}

function textDesc(text: string): number[] {
  const body = [...ascii('desc'), ...u32(0), ...u32(text.length + 1), ...ascii(text), 0]
  return body
}

function textMluc(text: string): number[] {
  const encoded: number[] = [...u16(0x656e), ...u16(0x5553), ...u32(text.length * 2), ...u32(28)]
  for (const char of text) encoded.push(...u16(char.charCodeAt(0)))
  return [...ascii('mluc'), ...u32(0), ...u32(1), ...u32(12), ...encoded]
}

function xyzTag(x: number, y: number, z: number): number[] {
  return [...ascii('XYZ '), ...u32(0), ...fixed(x), ...fixed(y), ...fixed(z)]
}

interface ProfileOptions {
  declaredSize?: number
  description?: string
  copyright?: string
  mluc?: boolean
  omitAcsp?: boolean
}

function buildIcc(options: ProfileOptions = {}): Uint8Array {
  const descData = options.mluc ? textMluc(options.description ?? 'Test Display') : textDesc(options.description ?? 'Test Display')
  const cprtData = textDesc(options.copyright ?? 'Test Copyright')
  const wtptData = xyzTag(0.9505, 1, 1.089)
  const tags: Array<{ sig: string; data: number[] }> = [
    { sig: 'desc', data: descData },
    { sig: 'cprt', data: cprtData },
    { sig: 'wtpt', data: wtptData },
  ]
  const header = new Uint8Array(128)
  const tableSize = 4 + tags.length * 12
  let dataOffset = 128 + tableSize
  const table: number[] = [...u32(tags.length)]
  const payload: number[] = []
  for (const tag of tags) {
    table.push(...ascii(tag.sig), ...u32(dataOffset), ...u32(tag.data.length))
    payload.push(...tag.data)
    dataOffset += tag.data.length
  }
  const total = dataOffset
  header.set(u32(options.declaredSize ?? total), 0)
  header.set(ascii('mntr'), 12)
  header.set(ascii('RGB '), 16)
  header.set(ascii('XYZ '), 20)
  header.set(u16(2026), 24)
  header.set(u16(12), 26)
  header.set(u16(26), 28)
  header.set(u16(10), 30)
  header.set(u16(20), 32)
  header.set(u16(30), 34)
  header.set(ascii(options.omitAcsp ? 'xxxx' : 'acsp'), 36)
  header.set(ascii('APPL'), 40)
  header.set(u32(1), 64)
  header[8] = 4
  header[9] = 3 << 4
  return Uint8Array.from([...header, ...table, ...payload])
}

function jpegWithIcc(profile: Uint8Array, chunkSize = 20): Uint8Array {
  const chunks: number[] = []
  let offset = 0
  let seq = 1
  while (offset < profile.length) {
    const part = profile.subarray(offset, offset + chunkSize)
    const total = Math.ceil(profile.length / chunkSize)
    const payload = [...ascii('ICC_PROFILE\0'), seq, total, ...part]
    chunks.push(0xff, 0xe2, ...u16(payload.length + 2), ...payload)
    offset += chunkSize
    seq += 1
  }
  return Uint8Array.from([0xff, 0xd8, ...chunks, 0xff, 0xd9])
}

function pngChunk(type: string, data: number[]): number[] {
  return [...u32(data.length), ...ascii(type), ...data, 0, 0, 0, 0]
}

function pngWithIcc(profile: Uint8Array): Uint8Array {
  const compressed = Array.from(deflateSync(Buffer.from(profile)))
  return Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...pngChunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]),
    ...pngChunk('iCCP', [...ascii('TestProfile'), 0, 0, ...compressed]),
    ...pngChunk('IDAT', [1]),
    ...pngChunk('IEND', []),
  ])
}

function riffChunk(type: string, data: number[]): number[] {
  const pad = data.length % 2 ? [0] : []
  return [...ascii(type), ...u32le(data.length), ...data, ...pad]
}

function webpWithIcc(profile: Uint8Array): Uint8Array {
  const body = [...ascii('WEBP'), ...riffChunk('VP8X', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...riffChunk('ICCP', Array.from(profile))]
  return Uint8Array.from([...ascii('RIFF'), ...u32le(body.length), ...body])
}

const inflate = async (compressed: Uint8Array, maxBytes: number): Promise<Uint8Array> => {
  const output = new Uint8Array(inflateSync(compressed))
  if (output.length > maxBytes) throw new Error('inflate output limit')
  return output
}

describe('ICC profile parsing', () => {
  it('parses header fields, descriptions, tag table and XYZ white point', () => {
    const profile = parseIccProfile(buildIcc({ description: 'Studio Display', copyright: 'Copyright 2026' }))
    expect(profile).toMatchObject({
      truncated: false,
      version: '4.3.0',
      deviceClass: 'mntr',
      colorSpace: 'RGB',
      pcs: 'XYZ',
      created: '2026-12-26T10:20:30',
      platform: 'APPL',
      renderingIntent: 1,
      description: 'Studio Display',
      copyright: 'Copyright 2026',
      warnings: [],
    })
    expect(profile.tags.map((tag) => tag.signature).sort()).toEqual(['cprt', 'desc', 'wtpt'])
    expect(profile.whitePoint?.[0]).toBeCloseTo(0.9505, 3)
  })

  it('parses mluc localized descriptions and tolerates truncated or bad headers', () => {
    expect(parseIccProfile(buildIcc({ description: 'Décran', mluc: true })).description).toBe('Décran')
    const full = buildIcc({ declaredSize: 4096 })
    const truncated = parseIccProfile(full)
    expect(truncated.truncated).toBe(true)
    expect(truncated.declaredBytes).toBe(4096)
    expect(truncated.actualBytes).toBe(full.length)
    expect(truncated.warnings).toContain('truncated-profile')
    expect(truncated.version).toBe('4.3.0')
    const short = parseIccProfile(Uint8Array.from([0, 0, 1, 0, 1, 2]))
    expect(short.truncated).toBe(true)
    expect(short.warnings).toContain('short-header')
    expect(parseIccProfile(buildIcc({ omitAcsp: true })).warnings).toContain('missing-acsp-signature')
    const table = parseIccProfile(buildIcc().subarray(0, 200))
    expect(table.warnings.some((warning) => warning.includes('tag-table') || warning === 'truncated-profile')).toBe(true)
  })

  it('extracts multi-segment JPEG ICC APP2 data in sequence and flags missing chunks', async () => {
    const profile = buildIcc()
    const inspection = await inspectIccBytes(jpegWithIcc(profile, 20))
    expect(inspection).toMatchObject({ inputFormat: 'jpeg', hasProfile: true, warnings: [] })
    expect(inspection.profile?.description).toBe('Test Display')
    const jpeg = jpegWithIcc(profile, 20)
    // Drop bytes from the middle of the file so a declared APP2 segment is truncated.
    const damaged = jpeg.subarray(0, 60)
    const partial = await inspectIccBytes(damaged)
    expect(partial.inputFormat).toBe('jpeg')
    expect(partial.warnings.some((warning) => warning.includes('truncated'))).toBe(true)
  })

  it('extracts zlib-compressed PNG iCCP and WebP ICCP profiles; handles missing profiles', async () => {
    const profile = buildIcc({ description: 'PNG Profile' })
    const png = await inspectIccBytes(pngWithIcc(profile), inflate)
    expect(png).toMatchObject({ inputFormat: 'png', hasProfile: true })
    expect(png.profile?.description).toBe('PNG Profile')
    const webp = await inspectIccBytes(webpWithIcc(profile))
    expect(webp).toMatchObject({ inputFormat: 'webp', hasProfile: true })
    expect(webp.profile?.description).toBe('PNG Profile')
    const none = await inspectIccBytes(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]))
    expect(none).toMatchObject({ inputFormat: 'jpeg', hasProfile: false, profile: null })
    await expect(inspectIccBytes(Uint8Array.from([1, 2, 3]))).rejects.toThrow('unsupported colour profile container')
    expect(detectIccFormat(pngWithIcc(profile))).toBe('png')
    expect(detectIccFormat(Uint8Array.from([0xff, 0xd8, 0xff]))).toBe('jpeg')
    expect(detectIccFormat(Uint8Array.from([1, 2]))).toBeNull()
    expect(normalizeIccConfig(undefined)).toEqual({ config: {}, warnings: [] })
    expect(normalizeIccConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})
