import { describe, expect, it } from 'vitest'

import { MAX_EDGE, MAX_FILES, MAX_INPUT_BYTES, MAX_PIXELS } from './limits'
import { classifyCandidate, classifyMeasurement, detectL2Format, fromRejected, l2Notice, notice } from './input-notices'

describe('notice', () => {
  it('maps a code to its i18n key', () => {
    const entry = notice('empty', 'a.png')
    expect(entry.code).toBe('empty')
    expect(entry.messageKey).toBe('collage.notice.empty')
  })

  it('carries detail numbers when provided', () => {
    expect(notice('over-pixels', 'a.png', { width: 9000 }).detail).toEqual({ width: 9000 })
  })
})

describe('classifyCandidate', () => {
  it('accepts a normal file', () => {
    expect(classifyCandidate({ name: 'a.png', size: 1024 })).toEqual({ ok: true })
  })

  it('rejects an empty file before decoding', () => {
    const result = classifyCandidate({ name: 'empty.png', size: 0 })
    expect(result.ok).toBe(false)
    expect(result.notice?.code).toBe('empty')
  })

  it('rejects files beyond the collection caps', () => {
    const tooMany = classifyCandidate({ name: 'a.png', size: 10 }, { acceptedCount: MAX_FILES })
    expect(tooMany.notice?.code).toBe('over-file-limit')

    const tooBig = classifyCandidate({ name: 'a.png', size: 10 }, { acceptedBytes: MAX_INPUT_BYTES })
    expect(tooBig.notice?.code).toBe('over-byte-limit')
  })

  it('accepts the exact byte limit boundary minus one', () => {
    expect(classifyCandidate({ name: 'a.png', size: 10 }, { acceptedBytes: MAX_INPUT_BYTES - 10 }).ok).toBe(true)
    expect(classifyCandidate({ name: 'a.png', size: 11 }, { acceptedBytes: MAX_INPUT_BYTES - 10 }).ok).toBe(false)
  })
})

describe('classifyMeasurement', () => {
  it('returns null for a usable image', () => {
    expect(classifyMeasurement('a.png', { width: 1080, height: 1080 })).toBeNull()
  })

  it('flags zero or unreadable dimensions', () => {
    expect(classifyMeasurement('a.png', { width: 0, height: 100 })?.code).toBe('zero-size')
    expect(classifyMeasurement('a.png', { width: Number.NaN, height: 100 })?.code).toBe('zero-size')
  })

  it('flags images above the pixel ceiling but keeps them usable', () => {
    const result = classifyMeasurement('big.png', { width: 6000, height: 4000 })
    expect(result?.code).toBe('over-pixels')
    expect(result?.detail).toMatchObject({ maxPixels: MAX_PIXELS, maxEdge: MAX_EDGE })
  })

  it('flags a single edge above the ceiling', () => {
    expect(classifyMeasurement('wide.png', { width: MAX_EDGE + 1, height: 10 })?.code).toBe('over-pixels')
  })
})

describe('fromRejected', () => {
  it('maps inspect reasons to the shared vocabulary', () => {
    expect(fromRejected({ name: 'x', reason: 'noise' }).code).toBe('noise')
    expect(fromRejected({ name: 'x', reason: 'unsupported' }).code).toBe('unsupported')
    expect(fromRejected({ name: 'x', reason: 'unreadable' }).code).toBe('unreadable')
    expect(fromRejected({ name: 'x', reason: 'empty' }).code).toBe('empty')
    expect(fromRejected({ name: 'x', reason: 'over-file-limit' }).code).toBe('over-file-limit')
    expect(fromRejected({ name: 'x', reason: 'over-byte-limit' }).code).toBe('over-byte-limit')
  })
})

describe('L2 formats (C-18)', () => {
  it('detects iPhone and professional formats by extension', () => {
    expect(detectL2Format('IMG_1234.HEIC')).toBe('heic')
    expect(detectL2Format('scan.heif')).toBe('heic')
    expect(detectL2Format('poster.tiff')).toBe('tiff')
    expect(detectL2Format('design.psd')).toBe('psd')
    expect(detectL2Format('shot.nef')).toBe('nef')
    expect(detectL2Format('photo.jpg')).toBeNull()
    expect(detectL2Format('no-extension')).toBeNull()
  })

  it('asks the user to export first, naming the format', () => {
    const heic = l2Notice('IMG_1234.HEIC')
    expect(heic.code).toBe('heic')
    expect(heic.format).toBe('HEIC')
    expect(heic.messageKey).toBe('collage.notice.needExport')

    expect(l2Notice('design.psd').format).toBe('PSD')
    expect(l2Notice('shot.nef').code).toBe('need-export')
  })

  it('takes precedence over the generic unsupported reason', () => {
    const entry = fromRejected({ name: 'IMG_1234.HEIC', reason: 'unsupported' })
    expect(entry.code).toBe('heic')
    expect(entry.format).toBe('HEIC')
  })

  it('leaves ordinary unsupported files generic', () => {
    expect(fromRejected({ name: 'weird.xyz', reason: 'unsupported' }).code).toBe('unsupported')
  })
})
