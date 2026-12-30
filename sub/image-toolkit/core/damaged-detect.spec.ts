import { describe, expect, it } from 'vitest'

import {
  MAX_DAMAGE_FILE_BYTES,
  MAX_DAMAGE_FILES,
  damagedCsv,
  damagedJson,
  isActiveMarkup,
  runDamagedDetect,
  type DamageSource,
} from './damaged-detect'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const noYield = { yieldEvery: async () => undefined }

function pngHead(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24)
  bytes.set(PNG_SIGNATURE)
  bytes[8] = 0
  bytes[9] = 0
  bytes[10] = 0
  bytes[11] = 13
  bytes.set([0x49, 0x48, 0x44, 0x52], 12)
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

function tiffHead(): Uint8Array {
  return new Uint8Array([0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0])
}

function ftypHead(brand: string): Uint8Array {
  const bytes = new Uint8Array(24)
  bytes.set([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70], 0)
  for (let i = 0; i < 4; i += 1) bytes[8 + i] = brand.charCodeAt(i)
  return bytes
}

function icoHead(): Uint8Array {
  return new Uint8Array([0, 0, 1, 0, 1, 0, 0, 0])
}

/** JPEG SOI + APP1 segment far longer than the 4096-byte head, so SOF dimensions are not parseable. */
function deepSofJpegHead(): Uint8Array {
  const bytes = new Uint8Array(4096)
  bytes.set([0xff, 0xd8, 0xff, 0xe1, 0x13, 0x88])
  bytes.fill(0x41, 6)
  return bytes
}

function source(
  id: string,
  name: string,
  head: Uint8Array | string,
  options: {
    size?: number
    decode?: (mime: string) => Promise<{ width: number; height: number }>
    readError?: Error
  } = {},
): DamageSource & { decodes: number; reads: number; decodeMimes: string[] } {
  const bytes = typeof head === 'string' ? new TextEncoder().encode(head) : head
  const item = {
    id,
    name,
    size: options.size ?? bytes.length,
    decodes: 0,
    reads: 0,
    decodeMimes: [] as string[],
    readHead: async () => {
      item.reads += 1
      if (options.readError) throw options.readError
      return bytes
    },
    decode: async (mime: string) => {
      item.decodes += 1
      item.decodeMimes.push(mime)
      if (options.decode) return options.decode(mime)
      return { width: 2, height: 2 }
    },
  }
  return item
}

const allSupported = async () => ({ png: true, jpeg: true, gif: true, webp: true, bmp: true })

describe('batch damaged/unsupported image check', () => {
  it('distinguishes decoded, blocked markup, unrecognized, failed, unsupported-header and unknown-dimension files', async () => {
    const valid = source('s1', 'valid.png', pngHead(2, 2))
    const svg = source('s2', 'active.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
    const html = source('s3', 'page.html', '<!doctype html><html><body>hello</body></html>')
    const unknown = source('s4', 'note.png', 'this is not an image')
    const broken = source('s5', 'broken.png', pngHead(2, 2), {
      decode: async () => {
        throw new Error('InvalidStateError: decode failed')
      },
    })
    const tiff = source('s6', 'scan.tif', tiffHead())
    const avif = source('s7', 'photo.avif', ftypHead('avif'))
    const ico = source('s8', 'icon.ico', icoHead())
    const heif = source('s9', 'photo.heic', ftypHead('heic'))
    const deepJpeg = source('s10', 'deep-sof.jpg', deepSofJpegHead())
    const report = await runDamagedDetect([valid, svg, html, unknown, broken, tiff, avif, ico, heif, deepJpeg], {
      decoderAvailable: true,
      probeSupport: allSupported,
      ...noYield,
    })
    expect(report).toMatchObject({
      tool: 'damaged-detect',
      version: '1.0',
      decoder: 'browser-createImageBitmap',
      probeSupport: { bmp: true, gif: true, jpeg: true, png: true, webp: true },
      summary: {
        totalFiles: 10,
        ok: 1,
        unsupported: 6,
        unrecognized: 1,
        failed: 1,
        uncertain: 1,
        limited: 0,
        decodedPixels: 4,
      },
    })
    expect(report.files.map((file) => [file.index, file.name, file.status, file.reason, file.format, file.width, file.height])).toEqual([
      [1, 'valid.png', 'ok', 'decoded', 'png', 2, 2],
      [2, 'active.svg', 'unsupported', 'active-markup-blocked', null, null, null],
      [3, 'page.html', 'unsupported', 'active-markup-blocked', null, null, null],
      [4, 'note.png', 'unrecognized', 'unknown-signature', null, null, null],
      [5, 'broken.png', 'failed', 'decoder-rejected', 'png', null, null],
      [6, 'scan.tif', 'unsupported', 'unsupported-header-dimensions', 'tiff', null, null],
      [7, 'photo.avif', 'unsupported', 'unsupported-header-dimensions', 'avif', null, null],
      [8, 'icon.ico', 'unsupported', 'unsupported-header-dimensions', 'ico', null, null],
      [9, 'photo.heic', 'unsupported', 'unsupported-header-dimensions', 'heif', null, null],
      [10, 'deep-sof.jpg', 'uncertain', 'dimensions-unavailable', 'jpeg', null, null],
    ])
    expect(valid.decodes).toBe(1)
    expect(valid.decodeMimes).toEqual(['image/png'])
    expect(broken.decodes).toBe(1)
    expect(broken.decodeMimes).toEqual(['image/png'])
    for (const item of [svg, html, unknown, tiff, avif, ico, heif, deepJpeg]) {
      expect(item.decodes, `${item.name} must not reach decode`).toBe(0)
    }
    expect(report.files[4].error).toContain('decode failed')
    expect(report.notice).toContain('first/default frame')
    expect(report.notice).toContain('whole-file integrity')
    expect(report.notice).toContain('not proven corrupt')
    expect(report.notice).toContain('never modified')
  })

  it('never decodes when the decoder API is missing, the baseline probe failed, or support is unverified', async () => {
    const png = source('u1', 'a.png', pngHead(2, 2))
    const noApi = await runDamagedDetect([png], { decoderAvailable: false, probeSupport: allSupported, ...noYield })
    expect(noApi.files[0]).toMatchObject({ status: 'unsupported', reason: 'decoder-api-unavailable', format: 'png' })
    expect(png.decodes).toBe(0)

    const rejected = source('u2', 'b.png', pngHead(2, 2))
    const noProbe = await runDamagedDetect([rejected], {
      decoderAvailable: true,
      probeSupport: async () => ({ png: false }),
      ...noYield,
    })
    expect(noProbe.files[0]).toMatchObject({ status: 'unsupported', reason: 'format-probe-unsupported', format: 'png' })
    expect(rejected.decodes).toBe(0)

    const unverified = source('u3', 'c.png', pngHead(2, 2))
    const noMap = await runDamagedDetect([unverified], { decoderAvailable: true, ...noYield })
    expect(noMap.files[0]).toMatchObject({ status: 'uncertain', reason: 'format-support-unknown', format: 'png' })
    expect(unverified.decodes).toBe(0)

    const probeThrows = source('u4', 'd.png', pngHead(2, 2))
    const failedProbe = await runDamagedDetect([probeThrows], {
      decoderAvailable: true,
      probeSupport: async () => {
        throw new Error('probe failed')
      },
      ...noYield,
    })
    expect(failedProbe.probeSupport).toEqual({})
    expect(failedProbe.files[0]).toMatchObject({ status: 'uncertain', reason: 'format-support-unknown', format: 'png' })
    expect(probeThrows.decodes).toBe(0)
  })

  it('enforces per-file and pixel limits before decode and after decode, and never decodes huge/unknown headers', async () => {
    const oversized = source('l1', 'huge.png', pngHead(2, 2), { size: MAX_DAMAGE_FILE_BYTES + 1 })
    const headerTooLarge = source('l2', 'header.png', pngHead(5000, 5000))
    const edgeTooLarge = source('l2b', 'edge.png', pngHead(8193, 1))
    const decodedTooLarge = source('l3', 'decoded.png', pngHead(2, 2), { decode: async () => ({ width: 5000, height: 5000 }) })
    const invalidDims = source('u1', 'dims.png', pngHead(2, 2), { decode: async () => ({ width: 0, height: 2 }) })
    const readable = source('u2', 'read.png', pngHead(2, 2), { readError: new Error('read failed') })
    const report = await runDamagedDetect(
      [oversized, headerTooLarge, edgeTooLarge, decodedTooLarge, invalidDims, readable],
      { decoderAvailable: true, probeSupport: allSupported, ...noYield },
    )
    expect(report.files.map((file) => [file.status, file.reason, file.format, file.width, file.height])).toEqual([
      ['limited', 'file-size-limit', 'png', null, null],
      ['limited', 'pixel-limit', 'png', 5000, 5000],
      ['limited', 'pixel-limit', 'png', 8193, 1],
      ['limited', 'pixel-limit', 'png', 5000, 5000],
      ['uncertain', 'decode-invalid-dimensions', 'png', null, null],
      ['uncertain', 'read-error', null, null, null],
    ])
    expect(oversized.decodes).toBe(0)
    expect(headerTooLarge.decodes).toBe(0)
    expect(edgeTooLarge.decodes).toBe(0)
    expect(decodedTooLarge.decodes).toBe(1)
    expect(invalidDims.decodes).toBe(1)
    expect(readable.decodes).toBe(0)
    expect(report.files[5].error).toBe('read failed')
  })

  it('validates input budgets/ids, yields sequentially and cancels safely', async () => {
    const one = source('f1', 'a.png', pngHead(2, 2))
    await expect(runDamagedDetect([], noYield)).rejects.toMatchObject({ code: 'DAMAGE-1006' })
    await expect(runDamagedDetect(null as unknown as DamageSource[], noYield)).rejects.toMatchObject({ code: 'DAMAGE-1001' })
    await expect(runDamagedDetect([{ ...one, id: '' }], noYield)).rejects.toMatchObject({ code: 'DAMAGE-1001' })
    await expect(runDamagedDetect([one, { ...one }], noYield)).rejects.toMatchObject({ code: 'DAMAGE-1001' })
    const tooMany = Array.from({ length: MAX_DAMAGE_FILES + 1 }, (_, index) => source(`m${index}`, `m${index}.png`, pngHead(1, 1)))
    await expect(runDamagedDetect(tooMany, noYield)).rejects.toMatchObject({ code: 'DAMAGE-1004' })
    const hugeTotal = Array.from({ length: 5 }, (_, index) => source(`t${index}`, `t${index}.png`, pngHead(1, 1), { size: 64 * 1024 * 1024 }))
    await expect(runDamagedDetect(hugeTotal, noYield)).rejects.toMatchObject({ code: 'DAMAGE-1004' })

    let yields = 0
    const inFlight: number[] = []
    let active = 0
    let maxActive = 0
    const sequential = [1, 2, 3].map((index) => ({
      ...source(`s${index}`, `s${index}.png`, pngHead(2, 2)),
      readHead: async () => {
        active += 1
        maxActive = Math.max(maxActive, active)
        inFlight.push(active)
        await Promise.resolve()
        active -= 1
        return pngHead(2, 2)
      },
    }))
    await runDamagedDetect(sequential, { probeSupport: allSupported, yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(0)
    expect(maxActive).toBe(1)
    expect(inFlight).toEqual([1, 1, 1])

    let cancel = false
    await expect(
      runDamagedDetect([1, 2].map((index) => source(`c${index}`, `c${index}.png`, pngHead(2, 2))), {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          cancel = true
        },
      }),
    ).rejects.toMatchObject({ code: 'DAMAGE-9001' })
  })

  it('emits stable JSON/CSV with formula-injection protection while preserving original JSON names', async () => {
    const names = ['=1+1.png', ' +plus.png', '\n=line.png', '\r@cr.png', '\t-minus.png', '＝wide.png', 'a,b.png', '"quoted".png', ' plain.png']
    const sources = names.map((name, index) => source(`d${index + 1}`, name, pngHead(2, 2)))
    const report = await runDamagedDetect(sources, { probeSupport: allSupported, ...noYield })
    expect(report.probeSupport).toEqual({ bmp: true, gif: true, jpeg: true, png: true, webp: true })
    expect(report.files.map((file) => file.name)).toEqual(names)
    const json = damagedJson(report)
    expect(JSON.parse(json)).toEqual(report)
    expect(json).toBe(damagedJson(report))
    expect(json).not.toContain('exportedAt')
    const csv = damagedCsv(report)
    expect(csv).toBe(damagedCsv(report))
    expect(csv.split('\n')[0]).toBe('index,file_id,name,bytes,status,reason,format,width,height,error')
    expect(csv).toContain(",d1,'=1+1.png,")
    expect(csv).toContain(",d2,' +plus.png,")
    expect(csv).toContain(',d3,"\'\n=line.png",')
    expect(csv).toContain(',d4,"\'\r@cr.png",')
    expect(csv).toContain(",d5,'\t-minus.png,")
    expect(csv).toContain(",d6,'＝wide.png,")
    expect(csv).toContain(',d7,"a,b.png",')
    expect(csv).toContain(',d8,"""quoted"".png",')
    expect(csv).toContain(',d9, plain.png,')
    expect(isActiveMarkup(new TextEncoder().encode('  <?xml version="1.0"?><svg></svg>'))).toBe(true)
    expect(isActiveMarkup(new TextEncoder().encode('plain text'))).toBe(false)
  })
})
